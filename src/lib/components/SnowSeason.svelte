<script lang="ts">
	import { snow } from '#lib/app/units.svelte.ts';
	// The season so far, per ski area. Two honest sources, labelled as such:
	//  • season snowfall and base as each resort reports them (Ski Utah);
	//  • snow depth measured at the resort's nearest NRCS SNOTEL station, this
	//    season vs. the same date last season, and the whole season as a chart.
	// SNOTEL measures depth on the ground (it settles), not snowfall.
	import { onMount } from 'svelte';
	import { AREAS, areaResortIds } from '#lib/regions.ts';
	import { region } from '#lib/app/region.svelte.ts';
	import { RESORTS } from '#lib/resorts.ts';
	import { reportFor, snow7For } from '#lib/resort-report.ts';
	import type { Snapshot } from '#lib/shared/types.ts';

	let { snap }: { snap: Snapshot } = $props();

	interface Season {
		seasonStart: string;
		lastSeasonStart: string;
		updatedAt: number;
		stations: Record<
			string,
			{ name: string; elevationFt: number; now: [number, number][]; last: [number, number][] }
		>;
	}
	let season = $state<Season | null>(null);
	let failed = $state(false);
	onMount(() => {
		fetch('/api/season')
			.then((r) => (r.ok ? r.json() : Promise.reject()))
			.then((d) => (season = d))
			.catch(() => (failed = true));
	});

	// Sortable columns: tap a header to sort by it (most first), tap again to flip.
	type SortKey = 'seasonIn' | 'baseIn' | 'depth' | 'expected';
	let sortBy = $state<SortKey>('seasonIn');
	let desc = $state(true);
	// The storm banner's "See where it's dumping" lands here, sorted by forecast snow.
	$effect(() => {
		const on = () => {
			sortBy = 'expected';
			desc = true;
		};
		window.addEventListener('ovroads:expected', on);
		return () => window.removeEventListener('ovroads:expected', on);
	});
	function sortOn(k: SortKey) {
		if (sortBy === k) desc = !desc;
		else {
			sortBy = k;
			desc = true;
		}
	}
	const COLS: { k: SortKey; label: string; cls: string }[] = [
		{ k: 'seasonIn', label: 'Season', cls: 'w-[58px] px-1' },
		{ k: 'baseIn', label: 'Base', cls: 'w-[60px] px-1.5 max-sm:hidden' },
		{ k: 'depth', label: 'Depth', cls: 'w-[52px] px-1' },
		{ k: 'expected', label: 'Next 7 days', cls: 'w-[80px] pr-3 pl-1' }
	];

	const at = (xs: [number, number][], day: number) => xs.find(([d]) => d === day)?.[1] ?? null;
	const inArea = $derived(areaResortIds(region.current.area));
	const rows = $derived(
		RESORTS.filter((r) => inArea.has(r.id))
			.map((r) => {
				const rep = reportFor(snap, r.id);
				const st = r.snotel ? season?.stations[r.snotel] : undefined;
				const latest = st?.now.at(-1) ?? null;
				const depth = latest?.[1] ?? null;
				const lastYear = latest && st ? at(st.last, latest[0]) : null;
				return {
					r,
					st,
					seasonIn: rep?.seasonIn ?? null,
					baseIn: rep?.baseIn ?? null,
					depth,
					expected: snow7For(snap, r.id)?.inches ?? null,
					diff: depth !== null && lastYear !== null ? depth - lastYear : null
				};
			})
			.sort((a, b) => {
				// Blank cells always sink to the bottom, whichever way the column is sorted.
				const av = a[sortBy];
				const bv = b[sortBy];
				if (av === null || bv === null)
					return av === bv ? a.r.name.localeCompare(b.r.name) : av === null ? 1 : -1;
				return (desc ? bv - av : av - bv) || a.r.name.localeCompare(b.r.name);
			})
	);
	const signed = (n: number) => (n > 0 ? `+${snow(n)}` : n < 0 ? `−${snow(Math.abs(n))}` : `±${snow(0)}`);

	// ---- Chart ----
	const withData = $derived(rows.filter((x) => x.st?.now.length));
	let pick = $state<string | null>(null);
	const sel = $derived(withData.find((x) => x.r.id === pick) ?? withData[0] ?? null);
	// The chart is drawn at its real on-screen width, so labels stay at their true pixel size.
	let cw = $state(600);
	const W = $derived(Math.max(280, cw));
	const H = 230;
	const PAD = { l: 36, r: 16, t: 14, b: 26 };
	const DAYS = 273; // Oct 1 → Jun 30
	const yMax = $derived.by(() => {
		const vs = [...(sel?.st?.now ?? []), ...(sel?.st?.last ?? [])].map(([, v]) => v);
		const m = Math.max(24, ...vs);
		return Math.ceil(m / 24) * 24;
	});
	const x = (d: number) => PAD.l + (d / DAYS) * (W - PAD.l - PAD.r);
	const y = (v: number) => H - PAD.b - (v / yMax) * (H - PAD.t - PAD.b);
	const path = (xs: [number, number][]) =>
		xs.map(([d, v], i) => `${i ? 'L' : 'M'}${x(d).toFixed(1)},${y(v).toFixed(1)}`).join('');
	const MONTHS = $derived.by(() => {
		const out: { d: number; label: string }[] = [];
		if (!season) return out;
		const s = Date.parse(`${season.seasonStart}T00:00:00Z`);
		for (let m = 0; m < 9; m++) {
			const t = Date.UTC(new Date(s).getUTCFullYear(), 9 + m, 1);
			out.push({
				d: Math.round((t - s) / 86_400_000),
				label: new Date(t).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })
			});
		}
		return out;
	});
	const dateOf = (start: string, d: number) =>
		new Date(Date.parse(`${start}T00:00:00Z`) + d * 86_400_000).toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric',
			timeZone: 'UTC'
		});

	let hover = $state<number | null>(null);
	let svg = $state<SVGSVGElement | null>(null);
	function move(e: PointerEvent) {
		if (!svg) return;
		const b = svg.getBoundingClientRect();
		const px = ((e.clientX - b.left) / b.width) * W;
		hover = Math.max(0, Math.min(DAYS, Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * DAYS)));
	}
	const hv = $derived(
		hover !== null && sel?.st ? { now: at(sel.st.now, hover), last: at(sel.st.last, hover) } : null
	);
	const end = $derived(sel?.st?.now.at(-1) ?? null);
</script>

<section id="snow-season" class="mt-8 scroll-mt-20" aria-labelledby="snow-title">
	<h2 id="snow-title" class="tight text-[22px] font-bold">Snow this season</h2>

	<div class="card mt-3 overflow-hidden rounded-3xl">
		<!-- Fixed layout: number columns keep their width and long names truncate. -->
		<table class="w-full table-fixed text-[14px]">
			<caption class="sr-only">
				{AREAS[region.current.area].name} ski areas with season snowfall, base, snow depth and forecast snow for
				the next 7 days. Column headers sort the table.
			</caption>
			<thead class="text-left text-[11px] tracking-wide text-ink-3 uppercase">
				<tr class="border-b border-line">
					<th class="py-2.5 pr-1 pl-4 font-semibold max-sm:pl-3.5">Resort</th>
					{#each COLS as c (c.k)}
						<th
							class="{c.cls} py-1 text-right font-semibold"
							aria-sort={sortBy === c.k ? (desc ? 'descending' : 'ascending') : 'none'}
						>
							<button
								class="-mr-1 ml-auto flex min-h-9 items-center justify-end gap-0.5 rounded-md px-1 text-right leading-[13px] whitespace-normal uppercase hover:text-ink {sortBy ===
								c.k
									? 'text-ink'
									: ''}"
								onclick={() => sortOn(c.k)}
							>
								{c.label}
								<svg
									viewBox="0 0 12 12"
									class="size-2.5 shrink-0 transition-transform {sortBy === c.k
										? ''
										: 'opacity-0'} {sortBy === c.k && !desc ? 'rotate-180' : ''}"
									fill="currentColor"
									aria-hidden="true"
								>
									<path d="M2 4h8L6 9Z" />
								</svg>
							</button>
						</th>
					{/each}
				</tr>
			</thead>
			<tbody class="divide-y divide-line">
				{#each rows as row, i (row.r.id)}
					<tr
						class="cursor-pointer transition-colors hover:bg-surface-2 {sel?.r.id === row.r.id
							? 'bg-[color-mix(in_srgb,var(--brand)_7%,transparent)]'
							: ''}"
						onclick={() => row.st?.now.length && (pick = row.r.id)}
					>
						<td class="py-2.5 pr-1 pl-4 max-sm:pl-3.5">
							<span class="flex items-center gap-2.5">
								<span class="nums w-4 shrink-0 text-right text-[12px] font-bold text-ink-3 max-sm:hidden">
									{i + 1}
								</span>
								<span class="min-w-0">
									<span class="block leading-[18px] font-semibold [overflow-wrap:anywhere]">
										{row.r.name}
									</span>
									{#if row.st}<span class="block truncate text-[11px] text-ink-3">
											{row.st.name} SNOTEL
										</span>{/if}
								</span>
							</span>
						</td>
						<td class="nums px-1.5 py-2.5 text-right whitespace-nowrap font-bold">
							{row.seasonIn !== null ? `${snow(row.seasonIn)}` : '—'}
						</td>
						<td class="nums px-1.5 py-2.5 text-right whitespace-nowrap max-sm:hidden">
							{row.baseIn !== null ? `${snow(row.baseIn)}` : '—'}
						</td>
						<td class="nums px-1.5 py-2.5 text-right whitespace-nowrap">
							{row.depth !== null ? `${snow(row.depth)}` : '—'}
						</td>
						<td
							class="nums py-2.5 pr-3 pl-1.5 text-right font-semibold"
							style={row.expected !== null && row.expected >= 1 ? 'color:var(--brand)' : ''}
						>
							{row.expected !== null ? `${snow(Math.round(row.expected))}` : '—'}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<p class="mt-2 text-[12px] leading-[17px] text-ink-3">
		{#if region.current.area === 'bc'}
			Season and base: reported by Cypress Mountain (Mt Seymour and Grouse don't publish them). Depth: there
			are no NRCS SNOTEL stations in Canada. Next 7 days: Open-Meteo model forecast (NWS doesn't cover BC).
		{:else}
			Season and base: reported by each resort{region.current.area === 'utah'
				? ' (Ski Utah)'
				: ' (not published by resorts here in a form we can read yet)'}. Depth: snow on the ground at the
			nearest NRCS SNOTEL station{season
				? `, ${new Date(season.updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
				: ''}. Next 7 days: National Weather Service forecast snow. {failed
				? 'SNOTEL season data is unavailable right now.'
				: ''}
		{/if}
	</p>

	{#if sel?.st && season}
		<div class="card mt-4 rounded-3xl p-4 lg:p-5">
			<div class="flex items-baseline justify-between gap-3">
				<h3 class="tight text-[18px] font-bold">Snow depth, season to date</h3>
				<p class="text-[12px] text-ink-3">{sel.st.name} SNOTEL · {sel.st.elevationFt.toLocaleString()} ft</p>
			</div>
			<div
				class="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4"
				role="group"
				aria-label="Pick a resort"
			>
				{#each withData as row (row.r.id)}
					<button
						class="h-8 shrink-0 rounded-full px-3 text-[13px] font-semibold transition-colors {sel.r.id ===
						row.r.id
							? 'bg-ink text-bg'
							: 'chip text-ink-2'}"
						aria-pressed={sel.r.id === row.r.id}
						onclick={() => (pick = row.r.id)}
					>
						{row.r.name}
					</button>
				{/each}
			</div>

			<!-- Legend -->
			<div class="mt-3 flex flex-wrap gap-4 text-[12px] text-ink-2">
				<span class="flex items-center gap-1.5">
					<span class="h-0.5 w-5 rounded" style="background:var(--brand)"></span>This season ({season.seasonStart.slice(
						0,
						4
					)}–{String(+season.seasonStart.slice(0, 4) + 1).slice(2)})
				</span>
				<span class="flex items-center gap-1.5">
					<span class="h-0.5 w-5 rounded border-t-2 border-dashed border-ink-3"></span>Last season
				</span>
			</div>

			<div class="relative mt-2" bind:clientWidth={cw}>
				<svg
					bind:this={svg}
					viewBox="0 0 {W} {H}"
					class="h-auto w-full touch-pan-y select-none"
					role="img"
					aria-label="{sel.r.name}: snow depth at {sel.st.name} is {end?.[1] ?? '—'} inches now{sel.diff !==
					null
						? `, ${signed(sel.diff)} versus this date last season`
						: ''}."
					onpointermove={move}
					onpointerdown={move}
					onpointerleave={() => (hover = null)}
				>
					{#each [0, 0.25, 0.5, 0.75, 1] as f (f)}
						<line
							x1={PAD.l}
							x2={W - PAD.r}
							y1={y(yMax * f)}
							y2={y(yMax * f)}
							stroke="var(--color-line)"
							stroke-width="1"
						/>
						<text
							x={PAD.l - 6}
							y={y(yMax * f) + 4}
							text-anchor="end"
							class="fill-[var(--color-ink-3)] text-[11px]"
						>
							{snow(Math.round(yMax * f))}
						</text>
					{/each}
					{#each MONTHS as m (m.d)}
						<text x={x(m.d) + 2} y={H - 8} class="fill-[var(--color-ink-3)] text-[11px]">{m.label}</text>
					{/each}
					<path
						d={path(sel.st.last)}
						fill="none"
						stroke="var(--color-ink-3)"
						stroke-width="2"
						stroke-dasharray="5 4"
						stroke-linejoin="round"
					/>
					<path
						d={path(sel.st.now)}
						fill="none"
						stroke="var(--brand)"
						stroke-width="2.5"
						stroke-linejoin="round"
						stroke-linecap="round"
					/>
					{#if end}
						<circle
							cx={x(end[0])}
							cy={y(end[1])}
							r="4.5"
							fill="var(--brand)"
							stroke="var(--surface)"
							stroke-width="2"
						/>
						<text x={x(end[0]) + 8} y={y(end[1]) - 6} class="fill-[var(--color-ink)] text-[12px] font-bold">
							{snow(end[1])} now
						</text>
					{/if}
					{#if hover !== null}
						<line
							x1={x(hover)}
							x2={x(hover)}
							y1={PAD.t}
							y2={H - PAD.b}
							stroke="var(--color-ink-3)"
							stroke-width="1"
						/>
						{#if hv?.now !== null && hv?.now !== undefined}<circle
								cx={x(hover)}
								cy={y(hv.now)}
								r="4"
								fill="var(--brand)"
								stroke="var(--surface)"
								stroke-width="2"
							/>{/if}
						{#if hv?.last !== null && hv?.last !== undefined}<circle
								cx={x(hover)}
								cy={y(hv.last)}
								r="4"
								fill="var(--color-ink-3)"
								stroke="var(--surface)"
								stroke-width="2"
							/>{/if}
					{/if}
				</svg>
				{#if hover !== null && hv}
					<div
						class="pointer-events-none absolute top-1 rounded-xl bg-surface px-3 py-2 text-[12px] shadow-[var(--shadow-lg)] ring-1 ring-line"
						style="left:clamp(0px, calc({(x(hover) / W) * 100}% - 70px), calc(100% - 150px))"
					>
						<p class="font-semibold">{dateOf(season.seasonStart, hover).replace(/, \d{4}$/, '')}</p>
						<p class="nums">
							<span style="color:var(--brand)">●</span> This season: {hv.now !== null
								? `${snow(hv.now)}`
								: '—'}
						</p>
						<p class="nums text-ink-2">
							<span class="text-ink-3">●</span> Last season: {hv.last !== null ? `${snow(hv.last)}` : '—'}
						</p>
					</div>
				{/if}
			</div>
			<p class="mt-1 text-[12px] text-ink-3">
				NRCS SNOTEL daily snow depth{sel.diff !== null
					? ` · ${signed(sel.diff)} vs. this date last season`
					: ''}. Tap or hover the chart to compare any day.
			</p>
		</div>
	{/if}
</section>
