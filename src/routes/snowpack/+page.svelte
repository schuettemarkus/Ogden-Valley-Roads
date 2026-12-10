<script lang="ts">
	// Snowpack at Utah ski areas: each resort's nearest NRCS SNOTEL station,
	// deepest first, against the NRCS median for the date and this day last year.
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { timeAgo } from '#lib/app/format.ts';
	import { region } from '#lib/app/region.svelte.ts';
	import { REGIONS } from '#lib/regions.ts';
	import { OTHER_REGION, monthDay, pctOfMedian, resortSnow, summary } from '#lib/snowpack.ts';
	import type { SnowStation } from '#lib/shared/types.ts';

	const snap = $derived(snapshot.data);
	const entries = $derived(
		resortSnow(snap?.snow ?? []).sort(
			(a, b) => (b.st.depthIn ?? 0) - (a.st.depthIn ?? 0) || a.resort.localeCompare(b.resort)
		)
	);
	const stations = $derived(entries.map((e) => e.st));
	const regionNames = [...REGIONS.map((r) => r.name), OTHER_REGION];
	let filter = $state<string>('all');
	const chips = $derived(
		[
			{ id: 'all', label: 'All', n: entries.length },
			...regionNames.map((n) => ({
				id: n,
				label: n,
				n: entries.filter((e) => e.region === n).length
			}))
		].filter((c) => c.n > 0)
	);
	const shown = $derived(filter === 'all' ? entries : entries.filter((e) => e.region === filter));
	// Stations shared by two resorts (Brighton / Solitude) count once in the summary.
	const sum = $derived(summary([...new Map(shown.map((e) => [e.st.triplet, e.st])).values()]));
	const deepest = $derived(shown[0] ?? null);
	const latestDate = $derived(
		stations
			.map((s) => s.depthDaily?.at(-1)?.date)
			.filter(Boolean)
			.sort()
			.at(-1) ?? null
	);
	const fmtDate = (iso: string) => monthDay(iso.slice(5));
	const signed = (n: number) => (n > 0 ? `+${n}″` : n < 0 ? `−${Math.abs(n)}″` : '±0″');
	const gain = (n: number | null | undefined) => (n == null ? '—' : `${Math.max(0, n)}″`);

	/** Sparkline points for the last ~10 days of depth. */
	function spark(s: SnowStation, w = 96, h = 32) {
		const d = s.depthDaily ?? [];
		if (d.length < 2) return null;
		const vs = d.map((x) => x.in);
		const lo = Math.min(...vs);
		const hi = Math.max(...vs, lo + 4);
		const x = (i: number) => (i / (d.length - 1)) * (w - 4) + 2;
		const y = (v: number) => h - 3 - ((v - lo) / (hi - lo)) * (h - 6);
		const line = d.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.in).toFixed(1)}`).join('');
		return {
			line,
			area: `${line}L${x(d.length - 1).toFixed(1)},${h}L${x(0).toFixed(1)},${h}Z`,
			end: { x: x(d.length - 1), y: y(vs.at(-1)!) },
			from: d[0],
			to: d.at(-1)!
		};
	}

	let touched = $state(false);
	$effect(() => {
		// Open on your region the first time, if it has stations.
		if (filter === 'all' && region.known && !touched) {
			const n = region.current.name;
			if (entries.some((e) => e.region === n)) filter = n;
		}
	});
</script>

<svelte:head>
	<title>Utah ski area snowpack — UT Roads</title>
</svelte:head>

<h1 class="tight mt-4 text-[32px] leading-[36px] font-bold">Snowpack</h1>
<p class="mt-1 text-[15px] text-ink-2">
	Utah ski areas, deepest snowpack first, from each one's nearest NRCS SNOTEL station.
</p>

{#if !snap}
	<div class="mt-6 space-y-2" aria-busy="true" aria-label="Loading snowpack">
		{#each [0, 1, 2, 3] as i (i)}<div class="skeleton h-28 w-full rounded-3xl"></div>{/each}
	</div>
{:else if !stations.length}
	<p class="card mt-6 rounded-3xl p-6 text-ink-2">No SNOTEL readings yet. Try again in a few minutes.</p>
{:else}
	<div
		class="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4"
		role="group"
		aria-label="Filter by region"
	>
		{#each chips as ch (ch.id)}
			<button
				class="h-9 shrink-0 rounded-full px-4 text-[14px] font-semibold transition-colors {filter === ch.id
					? 'bg-ink text-bg'
					: 'chip text-ink-2'}"
				aria-pressed={filter === ch.id}
				onclick={() => {
					touched = true;
					filter = ch.id;
				}}
			>
				{ch.label}<span class="nums ml-1.5 opacity-60">{ch.n}</span>
			</button>
		{/each}
	</div>

	<!-- At a glance -->
	<div class="mt-4 grid grid-cols-3 gap-2.5">
		<div class="card rounded-3xl p-4">
			<p class="text-[12px] font-semibold text-ink-3">Deepest</p>
			<p class="nums tight mt-1 text-[26px] leading-none font-extrabold">{deepest?.st.depthIn}″</p>
			<p class="mt-1.5 truncate text-[12px] text-ink-2">{deepest?.resort}</p>
		</div>
		<div class="card rounded-3xl p-4">
			<p class="text-[12px] font-semibold text-ink-3">vs. median</p>
			<p
				class="nums tight mt-1 text-[26px] leading-none font-extrabold"
				style={sum.pctMedian !== null && sum.pctMedian >= 100 ? 'color:var(--brand)' : ''}
			>
				{sum.pctMedian === null ? '—' : `${sum.pctMedian}%`}
			</p>
			<p class="mt-1.5 text-[12px] text-ink-2">
				{sum.withMedian
					? `snow water, ${sum.withMedian} station${sum.withMedian === 1 ? '' : 's'}`
					: 'no NRCS median'}
			</p>
		</div>
		<div class="card rounded-3xl p-4">
			<p class="text-[12px] font-semibold text-ink-3">vs. last year</p>
			<p class="nums tight mt-1 text-[26px] leading-none font-extrabold">
				{sum.avgDiffLastYear === null ? '—' : signed(sum.avgDiffLastYear)}
			</p>
			<p class="mt-1.5 text-[12px] text-ink-2">
				{sum.comparedLastYear ? `${sum.deeperThanLastYear} of ${sum.comparedLastYear} deeper` : 'no data'}
			</p>
		</div>
	</div>

	<ol class="mt-4 space-y-2.5" aria-label="Ski areas by snow depth">
		{#each shown as e, i (e.resortId)}
			{@const s = e.st}
			{@const pct = pctOfMedian(s)}
			{@const sp = spark(s)}
			{@const ly = s.lastYear?.depthIn}
			<li class="card rounded-3xl p-4">
				<div class="flex items-start gap-3">
					<span class="nums mt-0.5 w-5 shrink-0 text-[13px] font-bold text-ink-3">{i + 1}</span>
					<div class="min-w-0 flex-1">
						<p class="truncate text-[17px] leading-[22px] font-bold">{e.resort}</p>
						<p class="truncate text-[12px] text-ink-3">
							{s.name} SNOTEL · <span class="nums">{s.elevationFt.toLocaleString()} ft · {e.km} km away</span>
						</p>
					</div>
					<div class="shrink-0 text-right">
						<p class="nums tight text-[28px] leading-[28px] font-extrabold">{s.depthIn}″</p>
						<p class="text-[11px] text-ink-3">depth</p>
						{#if sp}
							<svg
								viewBox="0 0 96 32"
								class="mt-1 ml-auto block h-[27px] w-20 overflow-visible"
								role="img"
								aria-label="Snow depth {sp.from.in}″ on {fmtDate(sp.from.date)}, {sp.to.in}″ on {fmtDate(
									sp.to.date
								)}"
							>
								<title>
									Depth, {fmtDate(sp.from.date)} – {fmtDate(sp.to.date)}: {sp.from.in}″ → {sp.to.in}″
								</title>
								<path d={sp.area} fill="var(--brand)" opacity="0.12" />
								<path
									d={sp.line}
									fill="none"
									stroke="var(--brand)"
									stroke-width="2"
									stroke-linejoin="round"
									stroke-linecap="round"
								/>
								<circle
									cx={sp.end.x}
									cy={sp.end.y}
									r="3"
									fill="var(--brand)"
									stroke="var(--surface)"
									stroke-width="1.5"
								/>
							</svg>
						{/if}
					</div>
				</div>

				<dl class="mt-3 grid grid-cols-4 gap-2 pl-8 text-[12px]">
					<div>
						<dt class="text-ink-3">24 h</dt>
						<dd class="nums text-[15px] font-bold" style={s.depthChange24h ? 'color:var(--brand)' : ''}>
							{gain(s.depthChange24h)}
						</dd>
					</div>
					<div>
						<dt class="text-ink-3">7 days</dt>
						<dd class="nums text-[15px] font-bold" style={s.depthChange7d ? 'color:var(--brand)' : ''}>
							{gain(s.depthChange7d)}
						</dd>
					</div>
					<div>
						<dt class="text-ink-3">Snow water</dt>
						<dd class="nums text-[15px] font-bold">{s.sweIn == null ? '—' : `${s.sweIn}″`}</dd>
					</div>
					<div>
						<dt class="text-ink-3">Last year</dt>
						<dd class="nums text-[15px] font-bold">
							{ly == null ? '—' : `${ly}″`}{#if ly != null && s.depthIn != null}<span
									class="ml-1 text-[11px] font-semibold text-ink-3"
								>
									{signed(s.depthIn - ly)}
								</span>{/if}
						</dd>
					</div>
				</dl>

				<div class="mt-3 pl-8">
					{#if pct !== null}
						<div class="flex items-center justify-between text-[12px]">
							<span class="text-ink-2">
								<b class="nums text-ink">{pct}%</b> of median snow water for the date
							</span>
							{#if s.medianPeak}<span class="text-ink-3">
									typical peak <span class="nums">{s.medianPeak.sweIn}″</span> ~{monthDay(s.medianPeak.date)}
								</span>{/if}
						</div>
						<!-- 0–200 % with a tick at the median -->
						<div class="relative mt-1.5 h-2 rounded-full bg-[var(--unknown-bg)]" aria-hidden="true">
							<div
								class="h-2 rounded-full"
								style="width:{Math.min(100, pct / 2)}%;background:var(--brand)"
							></div>
							<span class="absolute top-[-3px] left-1/2 h-[14px] w-0.5 -translate-x-1/2 rounded bg-ink/60"
							></span>
						</div>
					{:else if s.sweMedianIn === null}
						<p class="text-[12px] text-ink-3">No NRCS median for this station (record too short).</p>
					{/if}
				</div>
				<p class="mt-2 pl-8 text-[11px] text-ink-3">
					Read {timeAgo(s.readingAt, clockStore.now)}
				</p>
			</li>
		{/each}
	</ol>

	<p class="mt-6 text-[12px] leading-[17px] text-ink-3">
		NRCS SNOTEL (USDA AWDB), polled every 30 minutes{latestDate
			? `; daily values through ${fmtDate(latestDate)}`
			: ''}. Depth gain isn't snowfall: new snow settles, so 24 h and 7 days show 0″ when the pack shrank.
		"Median" is NRCS's median snow water equivalent for the same date at that station; the bar's tick marks
		100%. "Last year" is the same calendar date one year earlier. Each ski area uses its nearest SNOTEL
		station (distance shown), not the resort's own report — see Snow report on Resorts for that. Snowbasin has
		no station within 15 km.
	</p>
{/if}
