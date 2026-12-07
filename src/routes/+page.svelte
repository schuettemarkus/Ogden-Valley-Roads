<script lang="ts">
	import { CORRIDORS } from '#lib/corridors.ts';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { freshness } from '#lib/shared/freshness.ts';
	import { isSeasonallyClosed, summarize } from '#lib/shared/status.ts';
	import { favorites, favRoads } from '#lib/app/favorites.svelte.ts';
	import { location } from '#lib/app/location.svelte.ts';
	import RoadHero from '#lib/components/RoadHero.svelte';
	import RoadRow from '#lib/components/RoadRow.svelte';
	import CameraTile from '#lib/components/CameraTile.svelte';
	import LocationChip from '#lib/components/LocationChip.svelte';
	import Topo from '#lib/components/Topo.svelte';
	import { onMount } from 'svelte';
	import type { Camera, Status } from '#lib/shared/types.ts';

	onMount(() => location.start());

	const snap = $derived(snapshot.data);
	const stale = $derived(freshness(snap, clockStore.now) === 'unavailable');
	const all = $derived(
		snap
			? CORRIDORS.map((cfg) => ({
					cfg,
					c: snap.corridors.find((c) => c.id === cfg.id)!,
					station: snap.stations.find((s) => cfg.stationIds[0] === s.id) ?? null
				})).filter((r) => r.c)
			: []
	);
	// Roads closed for the season don't belong in today's headline.
	const seasonal = $derived(all.filter((r) => isSeasonallyClosed(r.c, r.cfg)));
	const rows = $derived(all.filter((r) => !isSeasonallyClosed(r.c, r.cfg)));
	const starred = $derived(
		favRoads.ids
			.map((id) => all.find((r) => r.cfg.id === id))
			.filter((r): r is (typeof all)[number] => !!r)
			.map((r) => ({
				...r,
				cam:
					snap?.cameras.find(
						(x) => x.corridorId === r.cfg.id && x.views.some((v) => /enabled/i.test(v.status))
					) ?? null
			}))
	);
	const banner = $derived(summarize(rows.map((r) => r.c.status)));
	const myCams = $derived(
		favorites.ids.map((id) => snap?.cameras.find((c) => c.id === id)).filter((c): c is Camera => !!c)
	);

	type Filter = 'all' | 'issues' | 'open' | 'unknown';
	let filter = $state<Filter>('all');
	const ISSUES: Status[] = ['CLOSED', 'RESTRICTED', 'DELAYS', 'CAUTION'];
	const match = (f: Filter, s: Status) =>
		f === 'all' || (f === 'issues' ? ISSUES.includes(s) : f === 'open' ? s === 'OPEN' : s === 'UNKNOWN');
	const chips = $derived(
		(
			[
				['all', 'All'],
				['issues', 'Issues'],
				['open', 'Open'],
				['unknown', 'No report']
			] as [Filter, string][]
		)
			.map(([f, label]) => ({ f, label, n: rows.filter((r) => match(f, r.c.status)).length }))
			.filter((c) => c.f === 'all' || c.n > 0)
	);
	const shown = $derived(rows.filter((r) => match(filter, r.c.status)));
	const today = $derived(
		new Date(clockStore.now).toLocaleDateString('en-US', {
			weekday: 'long',
			month: 'long',
			day: 'numeric',
			timeZone: 'America/Denver'
		})
	);
</script>

<svelte:head>
	<title>OV Roads — Ogden Valley road status</title>
	<meta
		name="description"
		content="Live status of Ogden Canyon, Trappers Loop, Weber Canyon and other roads into Utah's Ogden Valley, from UDOT Traffic."
	/>
</svelte:head>

<!-- Alpine header band -->
<section
	class="relative -mx-4 -mt-4 overflow-hidden px-5 pt-6 pb-7 text-white lg:mx-0 lg:mt-0 lg:rounded-[32px] lg:px-8"
	style="background:var(--band)"
>
	<div class="text-white" style="--topo-o:.16"><Topo /></div>
	<div class="relative">
		<p class="text-[14px] font-semibold text-white/75">{today}</p>
		<h1 class="tight mt-1 text-[34px] leading-[38px] font-extrabold">Ogden Valley roads</h1>
		{#if snap}
			<p class="tight mt-3 max-w-xl text-[21px] leading-[27px] font-semibold text-white/95">
				{stale ? 'Data unavailable — statuses are out of date.' : banner}
			</p>
		{/if}
		<div class="mt-5"><LocationChip /></div>
	</div>
</section>

{#if stale && snap}
	<div
		class="mt-4 rounded-3xl p-4 text-[15px]"
		style="background:var(--closed-bg);color:var(--text)"
		role="alert"
	>
		Our data feed is behind. Check
		<a class="font-semibold underline" href="https://udottraffic.utah.gov" rel="noopener" target="_blank">
			udottraffic.utah.gov
		</a>
		before you go.
	</div>
{/if}

{#if !snap && snapshot.loading}
	<div class="mt-6 space-y-2" aria-busy="true" aria-label="Loading road status">
		{#each CORRIDORS as c (c.id)}<div class="skeleton h-24 w-full rounded-3xl"></div>{/each}
	</div>
{:else if !snap}
	<div class="mt-6 rounded-3xl bg-surface p-6 shadow-[var(--shadow)]" role="alert">
		<h2 class="tight text-[22px] font-bold">Can't load road status</h2>
		<p class="mt-2 text-ink-2">
			{snapshot.error ?? 'No data yet.'} Check
			<a class="font-semibold underline" href="https://udottraffic.utah.gov" rel="noopener" target="_blank">
				udottraffic.utah.gov
			</a>.
		</p>
		<button
			class="mt-4 h-12 rounded-full bg-ink px-6 font-semibold text-bg"
			onclick={() => snapshot.refresh()}
		>
			Try again
		</button>
	</div>
{:else}
	{#if starred.length}
		<section class="mt-7" aria-labelledby="my-roads">
			<h2 id="my-roads" class="tight text-[22px] font-bold">My roads</h2>
			<div
				class="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-2 lg:overflow-visible lg:px-0 xl:grid-cols-3"
			>
				{#each starred as r (r.cfg.id)}
					<div class="w-[86%] max-w-[420px] shrink-0 snap-start lg:w-auto lg:max-w-none">
						<RoadHero cfg={r.cfg} c={r.c} cam={r.cam} {stale} />
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<section class="mt-7" aria-labelledby="all-roads">
		<div class="flex items-center justify-between gap-3">
			<h2 id="all-roads" class="tight text-[22px] font-bold">Roads</h2>
			{#if !starred.length}<p class="text-[13px] text-ink-3">Star a road to pin it on top</p>{/if}
		</div>
		{#if chips.length > 2}
			<div
				class="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4"
				role="group"
				aria-label="Filter roads"
			>
				{#each chips as ch (ch.f)}
					<button
						class="h-9 shrink-0 rounded-full px-4 text-[14px] font-semibold transition-colors {filter === ch.f
							? 'bg-ink text-bg'
							: 'bg-surface text-ink-2 ring-1 ring-line'}"
						aria-pressed={filter === ch.f}
						onclick={() => (filter = ch.f)}
					>
						{ch.label}<span class="nums ml-1.5 opacity-60">{ch.n}</span>
					</button>
				{/each}
			</div>
		{/if}
		<ul class="mt-3 divide-y divide-line rounded-3xl bg-surface shadow-[var(--shadow)]">
			{#each shown as r (r.cfg.id)}<RoadRow cfg={r.cfg} c={r.c} station={r.station} {stale} />{/each}
		</ul>
	</section>

	{#if seasonal.length}
		<section class="mt-7" aria-labelledby="seasonal">
			<h2 id="seasonal" class="tight text-[17px] font-bold text-ink-2">Closed for the season</h2>
			<ul class="mt-2 divide-y divide-line rounded-3xl bg-surface/60 ring-1 ring-line">
				{#each seasonal as r (r.cfg.id)}<RoadRow cfg={r.cfg} c={r.c} {stale} />{/each}
			</ul>
		</section>
	{/if}

	{#if myCams.length}
		<section class="mt-7" aria-labelledby="my-cams">
			<div class="flex items-baseline justify-between">
				<h2 id="my-cams" class="tight text-[22px] font-bold">My cameras</h2>
				<a href="/cameras" class="text-[14px] font-semibold" style="color:var(--brand)">All cameras</a>
			</div>
			<div class="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-3">
				{#each myCams as cam (cam.id)}<CameraTile {cam} />{/each}
			</div>
		</section>
	{/if}

	<p class="mt-8 text-[13px] leading-[19px] text-ink-3">
		From UDOT Traffic and UDOT Ogden Valley. "No UDOT report" never means open. Tap a status to see why.
	</p>
{/if}
