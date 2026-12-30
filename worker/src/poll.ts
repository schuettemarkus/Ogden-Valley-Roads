// One cron run: decide which sources are due, fetch them (≤ 9 UDOT calls),
// normalize, merge with the previous snapshot's last good data, compute
// corridor statuses and write one snapshot to KV.

import { ALL_CORRIDORS, NWS_POINTS } from '../../src/lib/corridors';
import type { NwsPoint, Snapshot, SourceHealth, SourceName } from '../../src/lib/shared/types';
import { buildSnapshot, emptyParts, type Parts } from './build';
import * as N from './normalize';
import { alertsForZones, normalizeForecast, resolvePoint, snowfall7d } from './nws';
import { parseParking } from './parking';
import { normalizeSnotel, snotelUrls } from './snotel';
import { normalizeSeason, SEASON_KEY, seasonUrls } from './season';
import { AVCAN_NORTH_SHORE, NAC_MAP_LAYER, normalizeAvalanche, normalizeAvcan } from './avalanche';
import { normalizeOutlook, outlookUrl } from './outlook';
import {
	BC_WX_POINTS,
	bcForecastUrl,
	EC_DIR,
	ecWarnings,
	latestCitypageFile,
	normalizeBCForecast
} from './bcweather';
import { parseBoreal, parseCypress, parseSeymour, parseVail, RESORT_SITES } from './resort-sites';
import {
	DRIVEBC_EVENTS,
	DRIVEBC_WEBCAMS,
	isDriveBC,
	normalizeDriveBCCameras,
	normalizeDriveBCEvents
} from './drivebc';
import { SKI_UTAH, SKI_UTAH_MAIN, parseSkiUtahDetail, parseSkiUtahMain, skiUtahDetailUrl } from './skiutah';
import {
	caltransUrls,
	isCaltrans,
	normalizeCaltransCameras,
	normalizeChainControls,
	normalizeLaneClosures
} from './caltrans';
import { RESORTS } from '../../src/lib/resorts';

export const USER_AGENT = 'UTRoads/1.0 (+https://github.com/schuettemarkus/Ogden-Valley-Roads)';
export const UDOT_BASE = 'https://www.udottraffic.utah.gov/api/';
export const SNAPSHOT_KEY = 'snapshot:v1';
/** UDOT allows 10 calls / 60 s per key; the cron runs every 2 minutes. */
export const UDOT_BUDGET_PER_RUN = 9;
/** Pause between consecutive UDOT calls within a run. */
const UDOT_GAP_MS = 750;

const MIN = 60_000;

interface Job {
	source: SourceName;
	/** Target refresh interval. */
	every: number;
	udot?: string;
	apply: (raw: unknown, parts: Parts, now: number) => number;
}

/** UDOT endpoints, confirmed against the live API 2026-12-07. */
const UDOT_JOBS: Job[] = [
	{
		source: 'udot-events',
		every: 2 * MIN,
		udot: 'v2/get/event',
		apply: (r, p, n) => keepOthers(p, 'events', N.normalizeEvents(r, n))
	},
	{
		source: 'udot-roadconditions',
		every: 2 * MIN,
		udot: 'v3/get/roadconditions',
		apply: (r, p, n) => keepOthers(p, 'roadConditions', N.normalizeRoadConditions(r, n))
	},
	{
		source: 'udot-messagesigns',
		every: 2 * MIN,
		udot: 'v2/get/messagesigns',
		apply: (r, p, n) => (p.signs = N.normalizeSigns(r, n)).length
	},
	{
		source: 'udot-alerts',
		every: 2 * MIN,
		udot: 'v2/get/alerts',
		apply: (r, p, n) => (p.udotAlerts = N.normalizeUdotAlerts(r, n)).length
	},
	{
		source: 'udot-servicevehicles',
		every: 2 * MIN,
		udot: 'v2/get/servicevehicles',
		apply: (r, p, n) => (p.plows = N.normalizePlows(r, n)).length
	},
	{
		source: 'udot-weatherstations',
		every: 10 * MIN,
		udot: 'v2/get/weatherstations',
		apply: (r, p, n) => (p.stations = N.normalizeStations(r, n)).length
	},
	{
		source: 'udot-mountainpasses',
		every: 10 * MIN,
		udot: 'v2/get/mountainpasses',
		apply: (r, p) => (p.passes = N.normalizePasses(r)).length
	},
	// Large statewide payloads that change slowly: every 30 min keeps CPU per run low.
	{
		source: 'udot-cameras',
		every: 30 * MIN,
		udot: 'v2/get/cameras',
		apply: (r, p) => keepOthers(p, 'cameras', N.normalizeCameras(r))
	},
	{
		source: 'udot-futuredrivingconditions',
		every: 30 * MIN,
		udot: 'v2/get/futuredrivingconditions',
		apply: (r, p, n) => (p.drivingForecasts = N.normalizeDrivingForecasts(r, n)).length
	}
];

/**
 * UDOT, Caltrans and DriveBC share the events / road-condition / camera lists: each
 * feed replaces only its own entries (cameras "CT:…" / "BC:…", roads by agency).
 */
type Shared = 'events' | 'roadConditions' | 'cameras';
type Owner = 'udot' | 'caltrans' | 'drivebc';
const ownerOf = (x: { corridorId: string | null; key?: string }): Owner =>
	x.key
		? x.key.startsWith('CT:')
			? 'caltrans'
			: x.key.startsWith('BC:')
				? 'drivebc'
				: 'udot'
		: isCaltrans(x.corridorId ?? '')
			? 'caltrans'
			: isDriveBC(x.corridorId ?? '')
				? 'drivebc'
				: 'udot';
function keepOthers<K extends Shared>(p: Parts, k: K, fresh: Parts[K], owner: Owner = 'udot'): number {
	const others = (p[k] as Parts[K][number][]).filter((x) => ownerOf(x) !== owner);
	(p[k] as Parts[K][number][]) = [...fresh, ...others];
	return fresh.length;
}

/** Due if never fetched, or the interval has elapsed. */
function isDue(h: SourceHealth | undefined, every: number, now: number): boolean {
	if (!h?.attemptedAt) return true;
	// After a failure, retry sooner for slow feeds (≤ 6 min) — never faster than the cron.
	const wait = h.ok ? every : Math.min(every, 6 * MIN);
	return now - h.attemptedAt >= wait - 20_000; // slack for cron jitter
}

export interface PollEnv {
	UDOT_API_KEY: string;
	/** For data kept outside the snapshot (season snow depth). Optional in tests. */
	SNAPSHOT?: KVNamespace;
}

export type HttpGet = (url: string, init?: { text?: boolean }) => Promise<unknown>;

export function makeGet(fetchImpl: typeof fetch = fetch): HttpGet {
	return async (url, init) => {
		const res = await fetchImpl(url, {
			headers: { 'User-Agent': USER_AGENT, Accept: init?.text ? 'text/html' : 'application/json' },
			signal: AbortSignal.timeout(20_000)
		});
		if (!res.ok) {
			// Include who answered (e.g. a CDN firewall) to make blocks diagnosable.
			const via = res.headers.get('x-cache') ?? res.headers.get('server') ?? '';
			const body = (await res.text().catch(() => ''))
				.replace(/<[^>]+>/g, ' ')
				.replace(/\s+/g, ' ')
				.trim()
				.slice(0, 120);
			throw new Error(`HTTP ${res.status}${via ? ` (${via})` : ''}${body ? `: ${body}` : ''}`);
		}
		return init?.text ? res.text() : res.json();
	};
}

function partsFrom(prev: Snapshot | null): Parts {
	if (!prev) return emptyParts();
	const { version: _v, generatedAt: _g, corridors: _c, sources: _s, ...parts } = prev;
	return { ...emptyParts(), ...parts };
}

/** Strip anything that could carry the key from an error message. */
function cleanError(e: unknown, key: string): string {
	const msg = e instanceof Error ? e.message : String(e);
	return (key ? msg.split(key).join('***') : msg).slice(0, 200);
}

export async function poll(
	env: PollEnv,
	prev: Snapshot | null,
	now: number,
	get: HttpGet
): Promise<{ snapshot: Snapshot; udotCalls: number }> {
	const parts = partsFrom(prev);
	const sources: Partial<Record<SourceName, SourceHealth>> = { ...(prev?.sources ?? {}) };
	let udotCalls = 0;

	const record = async (source: SourceName, fn: () => Promise<number>) => {
		const before = sources[source];
		try {
			const count = await fn();
			sources[source] = { ok: true, fetchedAt: now, attemptedAt: now, count };
		} catch (e) {
			// Keep the last good data and its fetchedAt; mark the failure.
			sources[source] = {
				ok: false,
				fetchedAt: before?.fetchedAt ?? null,
				attemptedAt: now,
				error: cleanError(e, env.UDOT_API_KEY),
				count: before?.count
			};
		}
	};

	const tasks: Promise<void>[] = [];

	// UDOT — budgeted, one call at a time with a short gap so a run never
	// bursts. Cloudflare→UDOT requests are intermittently refused with 403, so:
	// core feeds go first, the rest rotate by staleness, a refused call is
	// retried once, and a second refusal ends UDOT calls for this run.
	const CORE: SourceName[] = ['udot-events', 'udot-roadconditions'];
	const due = UDOT_JOBS.filter((j) => isDue(sources[j.source], j.every, now));
	const dueUdot = [
		...due.filter((j) => CORE.includes(j.source)),
		...due
			.filter((j) => !CORE.includes(j.source))
			.sort((x, y) => (sources[x.source]?.fetchedAt ?? 0) - (sources[y.source]?.fetchedAt ?? 0))
	];
	const refused = (src: SourceName) => !sources[src]?.ok && /HTTP 4(03|29)/.test(sources[src]?.error ?? '');
	tasks.push(
		(async () => {
			let retried = false;
			for (const job of dueUdot) {
				if (udotCalls >= UDOT_BUDGET_PER_RUN) break;
				if (udotCalls > 0) await new Promise((r) => setTimeout(r, UDOT_GAP_MS));
				udotCalls++;
				const url = `${UDOT_BASE}${job.udot}?key=${encodeURIComponent(env.UDOT_API_KEY)}&format=json`;
				await record(job.source, async () => job.apply(await get(url), parts, now));
				if (refused(job.source) && !retried && udotCalls < UDOT_BUDGET_PER_RUN) {
					retried = true;
					await new Promise((r) => setTimeout(r, 2500));
					udotCalls++;
					await record(job.source, async () => job.apply(await get(url), parts, now));
				}
				if (refused(job.source)) break;
			}
		})()
	);

	// Ogden Valley WordPress closure notices (category 6), one request.
	if (isDue(sources['ov-notices'], 2 * MIN, now)) {
		tasks.push(
			record('ov-notices', async () => {
				const raw = await get(
					'https://ogdenvalley.udot.utah.gov/wp-json/wp/v2/posts?categories=6&per_page=100&_fields=id,date_gmt,modified_gmt,link,title,content'
				);
				return (parts.notices = N.normalizeNotices(raw)).length;
			})
		);
	}

	// Resort parking from the road-information page, one request. A parse
	// failure is not a fetch failure: it simply yields no parking cards.
	if (isDue(sources['ov-parking'], 2 * MIN, now)) {
		tasks.push(
			record('ov-parking', async () => {
				const html = (await get('https://ogdenvalley.udot.utah.gov/road-information/', {
					text: true
				})) as string;
				return (parts.parking = parseParking(html, now)).length;
			})
		);
	}

	// Caltrans (Lake Tahoe): chain controls every 4 min (they change through a storm),
	// lane closures every 10, cameras every 60 (large files; images update on their own).
	if (isDue(sources['caltrans-cc'], 4 * MIN, now)) {
		tasks.push(
			record('caltrans-cc', async () => {
				const { conditions, closures } = normalizeChainControls(
					await Promise.all(caltransUrls('cc').map((u) => get(u)))
				);
				keepOthers(parts, 'roadConditions', conditions, 'caltrans');
				// Chain-control closures sit with the lane-closure events (both Caltrans).
				parts.events = [
					...parts.events.filter((e) => !(isCaltrans(e.corridorId) && e.subType === 'chain control')),
					...closures
				];
				return conditions.length + closures.length;
			})
		);
	}
	if (isDue(sources['caltrans-lcs'], 10 * MIN, now)) {
		tasks.push(
			record('caltrans-lcs', async () => {
				const fresh = normalizeLaneClosures(await Promise.all(caltransUrls('lcs').map((u) => get(u))), now);
				parts.events = [
					...parts.events.filter((e) => !(isCaltrans(e.corridorId) && e.subType !== 'chain control')),
					...fresh
				];
				return fresh.length;
			})
		);
	}
	if (isDue(sources['caltrans-cctv'], 60 * MIN, now) && !isDue(sources['udot-cameras'], 30 * MIN, now)) {
		tasks.push(
			record('caltrans-cctv', async () => {
				const wanted = new Set([
					...ALL_CORRIDORS.flatMap((c) => c.cameraKeys),
					...RESORTS.flatMap((r) => r.cameraKeys)
				]);
				const cams = normalizeCaltransCameras(
					await Promise.all(caltransUrls('cctv').map((u) => get(u))),
					wanted
				);
				return keepOthers(parts, 'cameras', cams, 'caltrans');
			})
		);
	}

	// Season snow depth per ski area (this season + last), every 6 h, into its own KV key.
	if (env.SNAPSHOT && isDue(sources['nrcs-season'], 360 * MIN, now)) {
		tasks.push(
			record('nrcs-season', async () => {
				const u = seasonUrls(now);
				const [a, b] = await Promise.all([get(u.now), get(u.last).catch(() => [])]);
				const data = normalizeSeason(a, b, now);
				await env.SNAPSHOT!.put(SEASON_KEY, JSON.stringify(data));
				return Object.keys(data.stations).length;
			})
		);
	}

	// NRCS SNOTEL snow stations, every 30 min (2 requests).
	if (isDue(sources['nrcs-snotel'], 30 * MIN, now)) {
		tasks.push(
			record('nrcs-snotel', async () => {
				const u = snotelUrls(now);
				const [d, h] = await Promise.all([get(u.daily), get(u.hourly)]);
				return (parts.snow = normalizeSnotel(d, h, now)).length;
			})
		);
	}

	// Avalanche danger: every 10 min from 5 to 9 AM Mountain time (UAC posts the day's
	// forecast around 6–7:30 AM), otherwise every 30 min.
	const mtHour = (new Date(now).getUTCHours() + 24 - 7) % 24;
	if (isDue(sources['nac-avalanche'], mtHour >= 5 && mtHour < 9 ? 10 * MIN : 30 * MIN, now)) {
		tasks.push(
			record('nac-avalanche', async () => {
				const fresh = normalizeAvalanche(await get(NAC_MAP_LAYER));
				parts.avalanche = [...fresh, ...(parts.avalanche ?? []).filter((z) => z.center === 'AVCAN')];
				return fresh.length;
			})
		);
	}
	// Avalanche Canada (BC North Shore), same cadence: one point forecast.
	if (isDue(sources['avcan'], 30 * MIN, now)) {
		tasks.push(
			record('avcan', async () => {
				const z = normalizeAvcan(await get(AVCAN_NORTH_SHORE));
				parts.avalanche = [...(parts.avalanche ?? []).filter((x) => x.center !== 'AVCAN'), z];
				return 1;
			})
		);
	}

	// DriveBC (BC North Shore): events every 4 min, webcams list hourly.
	if (isDue(sources['drivebc-events'], 4 * MIN, now)) {
		tasks.push(
			record('drivebc-events', async () =>
				keepOthers(parts, 'events', normalizeDriveBCEvents(await get(DRIVEBC_EVENTS)), 'drivebc')
			)
		);
	}
	if (isDue(sources['drivebc-webcams'], 60 * MIN, now) && !isDue(sources['udot-cameras'], 30 * MIN, now)) {
		tasks.push(
			record('drivebc-webcams', async () => {
				const wanted = new Set([
					...ALL_CORRIDORS.flatMap((c) => c.cameraKeys),
					...RESORTS.flatMap((r) => r.cameraKeys)
				]);
				return keepOthers(
					parts,
					'cameras',
					normalizeDriveBCCameras(await get(DRIVEBC_WEBCAMS), wanted),
					'drivebc'
				);
			})
		);
	}

	// 16-day model outlook (Open-Meteo), every 3 h: one request for all ski areas.
	if (isDue(sources['open-meteo'], 180 * MIN, now)) {
		tasks.push(
			record(
				'open-meteo',
				async () => (parts.outlook = normalizeOutlook(await get(outlookUrl()), now)).length
			)
		);
	}

	// Ski Utah resort snow report: the main page every 30 min (status, hours, 24 h,
	// base); then each resort's own page (lifts, runs, 48 h, season) two per run,
	// oldest first, at most every 30 min each — light on their site and on our
	// per-run subrequest budget.
	if (isDue(sources['ski-utah'], 30 * MIN, now)) {
		tasks.push(
			record('ski-utah', async () => {
				const fresh = parseSkiUtahMain((await get(SKI_UTAH_MAIN, { text: true })) as string);
				const old = new Map((parts.resortReports ?? []).map((r) => [r.resort, r]));
				// Keep the last lifts / runs read until that resort's page is re-read.
				const others = (parts.resortReports ?? []).filter((r) => !SKI_UTAH[r.resort]);
				parts.resortReports = fresh.map((r) => {
					const o = old.get(r.resort);
					return o
						? {
								...r,
								lifts: o.lifts,
								runs: o.runs,
								new48In: o.new48In,
								seasonIn: o.seasonIn,
								detailAt: o.detailAt
							}
						: r;
				});
				parts.resortReports.push(...others);
				return fresh.length;
			})
		);
	}
	const detailDue = (parts.resortReports ?? [])
		.filter((r) => SKI_UTAH[r.resort])
		.filter((r) => !r.detailAt || now - r.detailAt >= 30 * MIN - 20_000)
		.sort((a, b) => (a.detailAt ?? 0) - (b.detailAt ?? 0))
		.slice(0, 2);
	for (const r of detailDue) {
		tasks.push(
			(async () => {
				try {
					const d = parseSkiUtahDetail(
						(await get(skiUtahDetailUrl(SKI_UTAH[r.resort].slug), { text: true })) as string
					);
					const cur = parts.resortReports?.find((x) => x.resort === r.resort);
					if (cur) Object.assign(cur, d, { detailAt: now });
				} catch {
					/* keep the previous lifts / runs; retried next run */
				}
			})()
		);
	}

	// Resorts' own websites, Tahoe and BC (lifts / runs): the two stalest per run, each
	// at most every 30 min — a few requests a run, gentle on their sites. Two,
	// so one resort whose site keeps failing can't hold up the rest.
	const siteDue = Object.keys(RESORT_SITES)
		.map((id) => ({ id, at: parts.resortReports?.find((r) => r.resort === id)?.detailAt ?? 0 }))
		.filter((x) => now - x.at >= 30 * MIN - 20_000)
		.sort((a, b) => a.at - b.at)
		.slice(0, 2);
	if (siteDue.length) {
		tasks.push(
			record('resort-sites', async () => {
				const failed: string[] = [];
				for (const { id } of siteDue) {
					const site = RESORT_SITES[id];
					try {
						const rep =
							site.kind === 'vail'
								? parseVail(id, (await get(site.url, { text: true })) as string)
								: site.kind === 'cypress'
									? parseCypress(id, await get(site.api))
									: site.kind === 'seymour'
										? parseSeymour(id, (await get(site.url, { text: true })) as string)
										: parseBoreal(id, await get(site.lifts), await get(site.trails));
						rep.detailAt = now;
						parts.resortReports = [...(parts.resortReports ?? []).filter((r) => r.resort !== id), rep];
					} catch (e) {
						// Keep its last report; wait 30 min before trying that resort again.
						const cur = parts.resortReports?.find((r) => r.resort === id);
						if (cur) cur.detailAt = now;
						failed.push(`${id}: ${e instanceof Error ? e.message : String(e)}`);
					}
				}
				if (failed.length) throw new Error(failed.join('; '));
				return (parts.resortReports ?? []).filter((r) => RESORT_SITES[r.resort]).length;
			})
		);
	}

	// NWS: resolve points once, forecasts every 30 min, alerts every run.
	const weather: Record<string, NwsPoint> = { ...parts.weather };
	for (const p of NWS_POINTS) {
		weather[p.key] ??= {
			...p,
			forecastUrl: null,
			zones: [],
			forecast: null,
			alerts: [],
			alertsFetchedAt: null
		};
	}
	// BC (no NWS): Open-Meteo point forecasts every 30 min, Environment Canada warnings every 10.
	for (const p of BC_WX_POINTS) {
		weather[p.key] ??= {
			key: p.key,
			name: p.name,
			lat: p.lat,
			lon: p.lon,
			forecastUrl: null,
			zones: [],
			forecast: null,
			alerts: [],
			alertsFetchedAt: null
		};
		weather[p.key].provider = { forecast: 'Open-Meteo model', alerts: 'Environment Canada' };
	}
	if (isDue(sources['bc-forecast'], 30 * MIN, now)) {
		tasks.push(
			record('bc-forecast', async () => {
				const r = normalizeBCForecast(await get(bcForecastUrl()), now);
				for (const [k, v] of Object.entries(r)) Object.assign(weather[k], v);
				return Object.keys(r).length;
			})
		);
	}
	if (isDue(sources['ec-warnings'], 10 * MIN, now)) {
		tasks.push(
			record('ec-warnings', async () => {
				// Newest West Vancouver city-page file: this UTC hour's folder, else the previous hour's.
				const h = new Date(now).getUTCHours();
				let file: string | null = null;
				let dir = '';
				for (const hh of [h, h - 1].filter((x) => x >= 0)) {
					dir = `${EC_DIR}${String(hh).padStart(2, '0')}/`;
					file = latestCitypageFile(String(await get(dir, { text: true })));
					if (file) break;
				}
				if (!file) throw new Error('Environment Canada: no recent North Shore city page');
				const { alerts } = ecWarnings(String(await get(dir + file, { text: true })));
				for (const p of BC_WX_POINTS) {
					weather[p.key].alerts = alerts;
					weather[p.key].alertsFetchedAt = now;
				}
				return alerts.length;
			})
		);
	}
	if (isDue(sources['nws-forecast'], 2 * MIN, now)) {
		tasks.push(
			record('nws-forecast', async () => {
				let ok = 0;
				const errors: string[] = [];
				// At most 10 points a run, stalest first: keeps each run under the
				// Workers subrequest limit now that there are 30+ points.
				const due = NWS_POINTS.filter((p) => p.periods !== false)
					.filter(
						(p) => !weather[p.key].forecast || now - weather[p.key].forecast!.fetchedAt >= 30 * MIN - 20_000
					)
					.sort(
						(a, b) => (weather[a.key].forecast?.fetchedAt ?? 0) - (weather[b.key].forecast?.fetchedAt ?? 0)
					)
					.slice(0, 10);
				await Promise.all(
					due.map(async (p) => {
						try {
							const w = weather[p.key];
							if (!w.forecastUrl || w.zones.length === 0) Object.assign(w, await resolvePoint(get, p));
							w.forecast = normalizeForecast(await get(w.forecastUrl!), now);
							ok++;
						} catch (e) {
							errors.push(`${p.key}: ${cleanError(e, '')}`);
						}
					})
				);
				const have = Object.values(weather).filter((w) => w.forecast).length;
				if (due.length === 0) return have;
				if (ok === 0) throw new Error(errors.join('; ') || 'no forecasts');
				return have;
			})
		);
	}
	// NWS quantitative snowfall (storm watch): each resort point every 2 h, at most 6 requests per run.
	if (isDue(sources['nws-snowfall'], 10 * MIN, now)) {
		tasks.push(
			record('nws-snowfall', async () => {
				let budget = 6;
				let done = 0;
				const stale = NWS_POINTS.filter((p) => p.grid)
					.map((p) => weather[p.key])
					.filter((w) => !w.snow7d || now - w.snow7d.fetchedAt > 2 * 60 * MIN)
					.sort((a, b) => (a.snow7d?.fetchedAt ?? 0) - (b.snow7d?.fetchedAt ?? 0));
				for (const w of stale) {
					if (budget <= 0) break;
					const p = NWS_POINTS.find((x) => x.key === w.key)!;
					try {
						if (!w.gridUrl) {
							budget--;
							Object.assign(w, await resolvePoint(get, p));
						}
						if (!w.gridUrl || budget <= 0) continue;
						budget--;
						w.snow7d = { ...snowfall7d(await get(w.gridUrl), now), fetchedAt: now };
						done++;
					} catch {
						/* keep the previous value; retried next run */
					}
				}
				const have = Object.values(weather).filter((w) => w.snow7d).length;
				if (have === 0 && done === 0) throw new Error('no snowfall forecasts yet');
				return have;
			})
		);
	}

	tasks.push(
		record('nws-alerts', async () => {
			const raw = await get('https://api.weather.gov/alerts/active?area=UT,CA,NV');
			let n = 0;
			for (const w of Object.values(weather)) {
				if (w.zones.length === 0) continue; // zones resolve with the first forecast fetch
				w.alerts = alertsForZones(raw, w.zones);
				w.alertsFetchedAt = now;
				n += w.alerts.length;
			}
			return n;
		})
	);

	await Promise.all(tasks);
	parts.weather = weather;
	return { snapshot: buildSnapshot(parts, sources, now), udotCalls };
}
