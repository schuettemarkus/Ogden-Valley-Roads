<script lang="ts">
	import { alertsBy, forecastBy, forecastShort, forecastTime, forecastVerb } from '#lib/wx-source.ts';
	import { snow, deg } from '#lib/app/units.svelte.ts';
	import { tz, localDate } from '#lib/tz.ts';
	// Resort facts shown when a ski area is expanded in "Heading to".
	import type { Resort } from '#lib/resorts.ts';
	import type { Snapshot } from '#lib/shared/types.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { clock, timeAgo } from '#lib/app/format.ts';
	import CameraTile from './CameraTile.svelte';
	import WxIcon from './WxIcon.svelte';
	import { frac, reportFor, statusWord } from '#lib/resort-report.ts';

	let { r, snap }: { r: Resort; snap: Snapshot } = $props();
	const DAY = 86_400_000;
	const w = $derived(snap.weather[r.nws]);
	const rep = $derived(reportFor(snap, r.id));
	const park = $derived(
		snap.parking.find((p) => p.resort === r.parking && clockStore.now - p.updatedAt <= 7 * DAY)
	);
	const cams = $derived(snap.cameras.filter((c) => r.cameraKeys.includes(c.key)));
	// One tile per day: the daytime period, with its high.
	const days = $derived.by(() => {
		const ps = (w?.forecast?.periods ?? []).filter((p) => p.isDaytime).slice(0, 7);
		const today = new Date().toLocaleDateString('en-US', { weekday: 'short', timeZone: tz() });
		return ps.map((p) => {
			const wd = new Date(p.startTime).toLocaleDateString('en-US', {
				weekday: 'short',
				timeZone: tz()
			});
			const iso = localDate(new Date(p.startTime).getTime());
			return { ...p, label: wd === today ? 'Today' : wd, snow: nwsSnow.get(iso) ?? null };
		});
	});
	// 15-day snow: NWS quantitative forecast for days 1–7, Open-Meteo model outlook for 8–15.
	const todayIso = $derived(localDate(clockStore.now));
	const nwsSnow = $derived(new Map((w?.snow7d?.days ?? []).map((d) => [d.date, d.inches])));
	const outlook = $derived(snap.outlook?.find((o) => o.resort === r.id) ?? null);
	const snow15 = $derived.by(() => {
		const base = Date.parse(`${todayIso}T12:00:00Z`);
		return Array.from({ length: 15 }, (_, i) => {
			const date = new Date(base + i * DAY).toISOString().slice(0, 10);
			const model = i >= 7;
			const inches = model
				? (outlook?.days.find((d) => d.date === date)?.snowIn ?? null)
				: (nwsSnow.get(date) ?? null);
			const wd = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', {
				weekday: 'short',
				timeZone: 'UTC'
			});
			return { date, i, model, inches, wd };
		});
	});
	const snowMax = $derived(Math.max(4, ...snow15.map((d) => d.inches ?? 0)));
	const snowTotal = $derived(snow15.reduce((a, d) => a + (d.inches ?? 0), 0));
	const has15 = $derived(snow15.some((d) => d.inches !== null));
	const fmtIn = (n: number) => (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
</script>

<div class="space-y-4">
	<!-- Resort-reported (Ski Utah, or the resort's own website) -->
	{#if rep}
		<div>
			<p class="text-[15px] font-bold">
				{statusWord(rep)}{rep.hours ? ` · ${rep.hours}` : ''}
			</p>
			<dl class="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
				{#each [['Lifts', frac(rep.lifts)], ['Runs', frac(rep.runs)], ['Base', rep.baseIn != null ? `${snow(rep.baseIn)}` : null], ['24 h', rep.new24In != null ? `${snow(rep.new24In)}` : null], ['48 h', rep.new48In != null ? `${snow(rep.new48In)}` : null], ['Season', rep.seasonIn != null ? `${snow(rep.seasonIn)}` : null]].filter(([, v]) => v !== null || !rep.via) as [k, v] (k)}
					<div class="rounded-2xl bg-white/10 px-3 py-2 ring-1 ring-white/15">
						<dt class="text-[11px] font-semibold text-white/60">{k}</dt>
						<dd class="nums text-[17px] font-extrabold">{v ?? '—'}</dd>
					</div>
				{/each}
			</dl>
			<p class="mt-1.5 text-[11px] text-white/50">
				Reported by the resort {rep.via ? 'on' : 'via'}
				<a href={rep.link} target="_blank" rel="noopener" class="underline">
					{rep.via ?? 'Ski Utah'}
				</a>{rep.reportedAt ? ` · updated ${timeAgo(rep.reportedAt, clockStore.now)}` : ''}
			</p>
		</div>
	{/if}
	{#if days.length}
		<div>
			<ul class="grid grid-cols-7 gap-1" aria-label="7-day forecast">
				{#each days as d (d.startTime)}
					<li
						class="flex flex-col items-center gap-1 rounded-2xl bg-white/10 px-0.5 py-2 ring-1 ring-white/15"
						title="{d.name}: {d.shortForecast}"
					>
						<span class="text-[11px] font-semibold text-white/65">{d.label}</span>
						<WxIcon text={d.shortForecast} night={!d.isDaytime} size={26} decorative />
						<span class="nums text-[15px] font-extrabold">{deg(d.temperature)}</span>
						<span class="nums h-4 text-[11px] font-bold text-[#9cc4ff]">
							{d.snow !== null && d.snow >= 0.5 ? `${snow(fmtIn(d.snow))}` : ''}
						</span>
						<span class="sr-only">{d.shortForecast}</span>
					</li>
				{/each}
			</ul>
			<p class="mt-1.5 text-[11px] text-white/50">
				Daytime highs and snow · {forecastBy(w)} · {forecastVerb(w)}
				{clock(forecastTime(w))}
			</p>
		</div>
	{/if}

	{#if has15}
		<div>
			<div class="flex items-baseline justify-between gap-3">
				<p class="text-[14px] font-bold">Snow, next 15 days</p>
				<p class="nums text-[13px] font-semibold text-white/75">{snow(fmtIn(snowTotal))} total</p>
			</div>
			<div class="mt-2 flex h-24 items-end" aria-hidden="true">
				{#each snow15 as d (d.date)}
					<div
						class="flex h-full min-w-0 flex-1 flex-col items-center justify-end px-[1px]"
						title="{d.wd} {d.date}: {d.inches === null ? 'no data' : `${snow(fmtIn(d.inches))}`} · {d.model
							? 'Open-Meteo model outlook (low confidence)'
							: forecastShort(w)}"
					>
						{#if d.inches !== null && d.inches >= 1}<span
								class="nums mb-0.5 text-[10px] font-bold text-white/85"
							>
								{fmtIn(d.inches)}
							</span>{/if}
						<div
							class="w-full rounded-t-[4px] {d.model ? 'hatch' : ''}"
							style="height:{d.inches ? Math.max(3, (d.inches / snowMax) * 78) : 2}px;background:{d.inches
								? d.model
									? ''
									: '#9cc4ff'
								: 'rgb(255 255 255 / 0.18)'}"
						></div>
					</div>
					{#if d.i === 6}<div class="mx-[1px] h-full w-px shrink-0 bg-white/30"></div>{/if}
				{/each}
			</div>
			<div class="mt-1 flex" aria-hidden="true">
				{#each snow15 as d (d.date)}
					<span class="min-w-0 flex-1 text-center text-[10px] text-white/55">{d.wd[0]}</span>
					{#if d.i === 6}<span class="mx-[1px] w-px shrink-0"></span>{/if}
				{/each}
			</div>
			<ul class="sr-only">
				{#each snow15 as d (d.date)}<li>
						{d.wd}
						{d.date}: {d.inches === null ? 'no data' : `${fmtIn(d.inches)} inches`}{d.model
							? ' (model outlook)'
							: ''}
					</li>{/each}
			</ul>
			<p class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/60">
				<span class="flex items-center gap-1.5">
					<span class="size-2.5 rounded-[3px] bg-[#9cc4ff]"></span>Days 1–7 · {forecastShort(w)}
				</span>
				<span class="flex items-center gap-1.5">
					<span class="hatch size-2.5 rounded-[3px]"></span>Days 8–15 · Open-Meteo model outlook, low
					confidence
				</span>
			</p>
		</div>
	{/if}

	{#if park}
		<div>
			<p class="flex items-center gap-2 text-[14px] font-bold">
				Parking
				{#if clockStore.now - park.updatedAt > DAY}<span
						class="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold"
					>
						Stale · {timeAgo(park.updatedAt, clockStore.now)}
					</span>{/if}
			</p>
			{#if park.lots.length}
				<ul class="mt-2 grid grid-cols-3 gap-2">
					{#each park.lots as l (l.name)}
						<li class="rounded-2xl bg-white/10 px-3 py-2 ring-1 ring-white/15">
							<p class="truncate text-[11px] text-white/65">{l.name}</p>
							<p class="text-[14px] font-bold">{l.status}</p>
						</li>
					{/each}
				</ul>
			{/if}
			{#if park.fillPercent !== null}
				<div
					class="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/15"
					role="img"
					aria-label="Parking {park.fillPercent}% full"
				>
					<div class="h-full rounded-full bg-white" style="width:{park.fillPercent}%"></div>
				</div>
				<p class="mt-1 text-[14px] font-semibold">{park.fillLabel ?? `${park.fillPercent}%`}</p>
			{/if}
			<p class="mt-1 text-[11px] text-white/50">UDOT Ogden Valley · "Updated {park.updatedText}"</p>
		</div>
	{/if}

	{#if cams.length}
		<div class="grid grid-cols-2 gap-2.5 [&_figcaption]:text-white/80">
			{#each cams as cam (cam.id)}<CameraTile {cam} />{/each}
		</div>
	{/if}

	<a
		href={r.site}
		rel="noopener"
		target="_blank"
		class="inline-flex h-10 items-center rounded-full bg-white/12 px-4 text-[13px] font-semibold ring-1 ring-white/20"
	>
		Lifts, terrain & uphill policy ↗
	</a>
</div>

<style>
	.hatch {
		background: repeating-linear-gradient(135deg, #9cc4ff 0 2px, rgb(156 196 255 / 0.35) 2px 5px) !important;
	}
</style>
