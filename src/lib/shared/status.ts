// Corridor status precedence. Pure function: same inputs → same output.
//
//   CLOSED → RESTRICTED → DELAYS → CAUTION → OPEN, else UNKNOWN.
//
// OPEN requires a positive report: a fetched road-condition segment that says
// Dry with no restriction, a working events feed, and nothing worse.
// Missing data is UNKNOWN ("No UDOT report"), never OPEN.

import { agencyName } from './agency';
import type { CorridorConfig } from '../corridors';
import type { CorridorStatus, Notice, RoadCondition, RoadEvent, SourceRef, Status } from './types';

const STATUS_ORDER: Status[] = ['CLOSED', 'RESTRICTED', 'DELAYS', 'CAUTION', 'OPEN', 'UNKNOWN'];

/** A road-condition report older than this cannot make a corridor OPEN. */
const CONDITION_MAX_AGE_MS = 24 * 60 * 60 * 1000;
/** A non-seasonal closure notice only counts for this long after it was posted. */
const NOTICE_MAX_AGE_MS = 12 * 60 * 60 * 1000;

const DELAY_RE =
	/\b(lane closures?|lanes? (?:closed|blocked)|alternating|flagg(?:ing|er)|one[- ]way|delays?|blocked|pilot car|stopped traffic|lane restrictions?)\b/i;
const ADVERSE_WEATHER_RE = /snow|rain|sleet|freez|fog|ice|icy|blowing|wind|hail|storm|visib/i;
const RESTRICT_RE = /\b(traction law|traction device|chains?|chain law|4wd|awd|four[- ]wheel)\b/i;

export interface StatusInputs {
	corridor: CorridorConfig;
	now: number;
	/** Events already matched to this corridor. */
	events: RoadEvent[];
	/** False if the events feed has never been fetched successfully. */
	eventsAvailable: boolean;
	/** Road-condition segments matched to this corridor. */
	conditions: RoadCondition[];
	/** Notices matched to this corridor. */
	notices: Notice[];
	/**
	 * False if the closure-notice feed has never been fetched. Seasonal
	 * corridors are closed by notice, so without it they cannot be OPEN.
	 */
	noticesAvailable: boolean;
}

export function isActive(e: RoadEvent, now: number): boolean {
	if (e.startDate !== null && e.startDate > now) return false;
	if (e.plannedEndDate !== null && e.plannedEndDate < now) return false;
	return true;
}

/** Pavement reports that still mean a normal, open road. "Wet" is routine in the canyons. */
function isPassable(road: string): boolean {
	return /^\s*(dry|wet|no chain controls)\s*$/i.test(road);
}

function isDry(road: string): boolean {
	return /^\s*dry\s*$/i.test(road);
}

function isNoRestriction(r: string): boolean {
	return /^\s*(none)?\s*$/i.test(r);
}

function hasConditionReport(road: string): boolean {
	return !/^\s*(|unknown|n\/a|no report|none)\s*$/i.test(road);
}

function cap(s: string): string {
	const t = s.trim();
	return t ? t[0].toUpperCase() + t.slice(1) : t;
}

const ABBREV =
	/\b(?:jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|st|rd|dr|ave|blvd|hwy|jct|mt|mp|no|approx|a\.m|p\.m|e\.g|i\.e)$/i;

/** First sentence of a description, ignoring periods in abbreviations ("Nov.", "Jct.", "a.m."). */
export function firstSentence(text: string, max = 140): string {
	const t = text.replace(/\s+/g, ' ').trim();
	let end = t.length;
	for (const m of t.matchAll(/[.!?](?=\s|$)/g)) {
		const before = t.slice(0, m.index);
		// "11 a.m. The closure…" ends a sentence; "Nov. 30" and "Jct. SR-167" don't.
		const timeEnd = /\b[ap]\.m$/i.test(before) && /^\.\s+[A-Z]/.test(t.slice(m.index));
		if (m[0] === '.' && ABBREV.test(before) && !timeEnd) continue;
		end = m.index + 1;
		break;
	}
	const s = t.slice(0, end);
	return s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s;
}

const eventRef = (e: RoadEvent): SourceRef => ({
	source: 'udot-events',
	id: String(e.id),
	label: `${e.roadway} ${e.type}${e.location ? ` — ${e.location}` : ''}`,
	timestamp: e.lastUpdated
});
const conditionRef = (c: RoadCondition): SourceRef => ({
	source: 'udot-roadconditions',
	id: String(c.id),
	label: c.name,
	timestamp: c.lastUpdated
});
const noticeRef = (n: Notice): SourceRef => ({
	source: 'ov-notices',
	id: String(n.id),
	label: n.title,
	timestamp: n.modified ?? n.published,
	url: n.link
});

function eventText(e: RoadEvent): string {
	return [e.description, e.comment ?? '', ...e.trafficRestrictions].join(' ');
}

function newest(ts: (number | null)[]): number | null {
	const v = ts.filter((t): t is number => t !== null);
	return v.length ? Math.max(...v) : null;
}

function fmtNoticeDate(ms: number | null): string {
	if (ms === null) return '';
	return new Date(ms).toLocaleDateString('en-US', {
		month: 'short',
		day: 'numeric',
		timeZone: 'America/Denver'
	});
}

/**
 * Quote a delay estimate only when UDOT's text states one, e.g.
 * "Expect delays up to 15 minutes" → "delays up to 15 minutes". Never invented.
 */
export function extractDelay(text: string): string | null {
	const t = text.replace(/\s+/g, ' ');
	const m =
		/\b((?:expect\s+)?(?:delays?|waits?)\s+(?:of\s+)?(?:up\s+to\s+|about\s+|approximately\s+)?\d+(?:\s*(?:-|–|to)\s*\d+)?\s*(?:min(?:ute)?s?|hours?|hrs?))\b/i.exec(
			t
		) ?? /\b(\d+(?:\s*(?:-|–|to)\s*\d+)?[- ]minute\s+(?:delays?|waits?|closures?))\b/i.exec(t);
	return m ? m[1].replace(/^expect\s+/i, '') : null;
}

export function computeCorridorStatus(i: StatusInputs): CorridorStatus {
	const { corridor, now } = i;
	const active = i.events.filter((e) => isActive(e, now));
	// Show the worst segment (roads now report each direction separately).
	const seg = i.conditions.find((c) => !isDry(c.roadCondition)) ?? i.conditions[0] ?? null;
	const condition = seg
		? {
				road: cap(seg.roadCondition),
				weather: cap(seg.weatherCondition),
				restriction: cap(seg.restriction),
				segment: seg.name,
				lastUpdated: seg.lastUpdated
			}
		: null;
	const base = {
		id: corridor.id,
		condition,
		eventIds: active.map((e) => e.id),
		noticeIds: i.notices.map((n) => n.id),
		delayNote: active.map((e) => extractDelay(eventText(e))).find((d) => d !== null) ?? null
	};
	const result = (status: Status, reason: string, sources: SourceRef[]): CorridorStatus => ({
		...base,
		status,
		reason,
		sources,
		lastUpdated: newest(sources.map((s) => s.timestamp))
	});

	// 1. CLOSED — full-closure event.
	const closures = active.filter((e) => e.isFullClosure);
	if (closures.length) {
		const e = closures[0];
		return result('CLOSED', `Closed: ${firstSentence(e.description)}`, closures.map(eventRef));
	}

	// 1b. CLOSED — closure notice (seasonal: until a reopening notice; otherwise 12 h).
	const latestNotice = [...i.notices]
		.filter((n) => n.kind !== 'info')
		.sort((a, b) => (b.modified ?? b.published ?? 0) - (a.modified ?? a.published ?? 0))[0];
	if (latestNotice?.kind === 'closure') {
		const posted = latestNotice.published ?? latestNotice.modified;
		const fresh = posted !== null && now - posted <= NOTICE_MAX_AGE_MS;
		if (corridor.seasonal || fresh) {
			return result(
				'CLOSED',
				`${firstSentence(latestNotice.text, 160)} (UDOT notice, ${fmtNoticeDate(posted)})`,
				[noticeRef(latestNotice)]
			);
		}
	}

	// 2. RESTRICTED — traction law / chains from road conditions or events.
	const restrictedSegs = i.conditions.filter((c) => !isNoRestriction(c.restriction));
	const restrictedEvents = active.filter((e) => RESTRICT_RE.test(eventText(e)));
	if (restrictedSegs.length || restrictedEvents.length) {
		const reason = restrictedSegs.length
			? `Restriction in effect: ${cap(restrictedSegs[0].restriction)}`
			: firstSentence(restrictedEvents[0].description);
		return result('RESTRICTED', reason, [
			...restrictedSegs.map(conditionRef),
			...restrictedEvents.map(eventRef)
		]);
	}

	// 3. DELAYS — incidents, or roadwork that explicitly closes lanes / alternates traffic.
	const delays = active.filter((e) => e.type === 'accidentsAndIncidents' || DELAY_RE.test(eventText(e)));
	if (delays.length) {
		const e = delays[0];
		const more = delays.length > 1 ? ` (+${delays.length - 1} more)` : '';
		return result('DELAYS', firstSentence(e.description) + more, delays.map(eventRef));
	}

	// 4./5. CAUTION or OPEN — only from a fetched road-condition report.
	const reported = i.conditions.filter((c) => hasConditionReport(c.roadCondition));
	if (reported.length) {
		const adverse = reported.filter(
			(c) => !isPassable(c.roadCondition) || ADVERSE_WEATHER_RE.test(c.weatherCondition)
		);
		if (adverse.length) {
			const c = adverse[0];
			const what = isPassable(c.roadCondition)
				? `${cap(c.weatherCondition)} reported (road dry)`
				: `${cap(c.roadCondition)} reported`;
			return result('CAUTION', what, adverse.map(conditionRef));
		}
		const fresh = reported.filter(
			(c) => c.lastUpdated !== null && now - c.lastUpdated <= CONDITION_MAX_AGE_MS
		);
		if (corridor.seasonal && !i.noticesAvailable) {
			return result('UNKNOWN', 'Seasonal closure notices unavailable — cannot confirm the road is open', []);
		}
		if (fresh.length === reported.length && i.eventsAvailable) {
			const chains = reported.every((c) => /no chain controls/i.test(c.roadCondition));
			const wet = reported.some((c) => !isDry(c.roadCondition));
			return result(
				'OPEN',
				chains
					? 'No chain controls or closures reported'
					: wet
						? 'Open — wet pavement reported, no restrictions or closures'
						: 'Dry, no restrictions or closures reported',
				reported.map(conditionRef)
			);
		}
		if (!i.eventsAvailable) {
			return result('UNKNOWN', 'Closure feed unavailable — cannot confirm the road is open', []);
		}
		return result(
			'UNKNOWN',
			`${agencyName(corridor)} road-condition report is more than 24 h old`,
			reported.map(conditionRef)
		);
	}

	// DriveBC publishes events, not a per-road condition report: with none on this road,
	// say exactly that — it doesn't prove the road is clear, so it isn't OPEN.
	if (corridor.agency === 'drivebc' && i.eventsAvailable)
		return result('UNKNOWN', 'No DriveBC incidents or closures reported', []);
	return result('UNKNOWN', corridor.noReport ?? `No ${agencyName(corridor)} report for this road`, []);
}

/** Corridors that are closed for the season are reported separately, not in the headline. */
export function isSeasonallyClosed(c: { status: Status }, cfg: { seasonal: boolean }): boolean {
	return cfg.seasonal && c.status === 'CLOSED';
}

/** Banner text, computed only from statuses. */
export function summarize(statuses: Status[]): string {
	if (statuses.length === 0) return 'No UDOT report';
	const n = (s: Status) => statuses.filter((x) => x === s).length;
	const known = statuses.filter((s) => s !== 'UNKNOWN').length;
	if (n('OPEN') === statuses.length) return 'All reported roads open';
	const parts: string[] = [];
	const plural = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
	if (n('CLOSED')) parts.push(plural(n('CLOSED'), 'closure', 'closures'));
	if (n('RESTRICTED')) parts.push(plural(n('RESTRICTED'), 'restriction', 'restrictions'));
	if (n('DELAYS')) parts.push(plural(n('DELAYS'), 'with delays', 'with delays'));
	if (n('CAUTION')) parts.push(`${n('CAUTION')} caution`);
	if (n('OPEN')) parts.push(`${n('OPEN')} open`);
	if (n('UNKNOWN')) parts.push(`${n('UNKNOWN')} no report`);
	if (known === 0) return 'No UDOT reports available';
	return parts.join(' · ');
}
