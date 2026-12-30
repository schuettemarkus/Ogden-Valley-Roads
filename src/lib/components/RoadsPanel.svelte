<script lang="ts">
	// The road list under the map on the Roads tab: your starred roads, your region's
	// roads (filterable), roads closed for the season, then UDOT alerts, traction law
	// and Ogden Valley notices.
	import { ALL_CORRIDORS, CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { region } from '#lib/app/region.svelte.ts';
	import { isSeasonallyClosed } from '#lib/shared/status.ts';
	import { favRoads } from '#lib/app/favorites.svelte.ts';
	import RoadHero from './RoadHero.svelte';
	import RoadRow from './RoadRow.svelte';
	import MountainSections from './MountainSections.svelte';
	import type { Snapshot, Status } from '#lib/shared/types.ts';

	let { snap, stale }: { snap: Snapshot; stale: boolean } = $props();

	const toRow = (cfg: (typeof ALL_CORRIDORS)[number]) => ({
		cfg,
		c: snap.corridors.find((c) => c.id === cfg.id)!,
		station: snap.stations.find((s) => cfg.stationIds[0] === s.id) ?? null
	});
	const everyRoad = $derived(ALL_CORRIDORS.map(toRow).filter((r) => r.c));
	const all = $derived(
		region.current.corridorIds
			.map((id) => CORRIDOR_BY_ID[id])
			.map(toRow)
			.filter((r) => r.c)
	);
	const seasonal = $derived(all.filter((r) => isSeasonallyClosed(r.c, r.cfg)));
	const rows = $derived(all.filter((r) => !isSeasonallyClosed(r.c, r.cfg)));
	const starred = $derived(
		favRoads.ids
			.map((id) => everyRoad.find((r) => r.cfg.id === id))
			.filter((r): r is (typeof everyRoad)[number] => !!r)
			.map((r) => ({
				...r,
				cam:
					snap.cameras.find(
						(x) => x.corridorId === r.cfg.id && x.views.some((v) => /enabled/i.test(v.status))
					) ?? null
			}))
	);

	type Filter = 'all' | 'updates' | 'open' | 'unknown';
	let filter = $state<Filter>('all');
	const UPDATES: Status[] = ['CLOSED', 'RESTRICTED', 'DELAYS', 'CAUTION'];
	const match = (f: Filter, s: Status) =>
		f === 'all' || (f === 'updates' ? UPDATES.includes(s) : f === 'open' ? s === 'OPEN' : s === 'UNKNOWN');
	const chips = $derived(
		(
			[
				['all', 'All'],
				['updates', 'Updates'],
				['open', 'Open'],
				['unknown', 'No report']
			] as [Filter, string][]
		)
			.map(([f, label]) => ({ f, label, n: rows.filter((r) => match(f, r.c.status)).length }))
			.filter((c) => c.f === 'all' || c.n > 0)
	);
	const shown = $derived(rows.filter((r) => match(filter, r.c.status)));
</script>

{#if starred.length}
	<section class="mt-5" aria-labelledby="my-roads">
		<h2 id="my-roads" class="tight text-[22px] font-bold">My roads</h2>
		<div
			class="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-2 lg:overflow-visible lg:px-0"
		>
			{#each starred as r (r.cfg.id)}
				<div class="w-[86%] max-w-[420px] shrink-0 snap-start lg:w-auto lg:max-w-none">
					<RoadHero cfg={r.cfg} c={r.c} cam={r.cam} {stale} />
				</div>
			{/each}
		</div>
	</section>
{/if}

<section class="mt-5" aria-labelledby="all-roads">
	<div class="flex items-center justify-between gap-3">
		<h2 id="all-roads" class="tight text-[22px] font-bold">{region.current.name} roads</h2>
		{#if !starred.length}<p class="text-[13px] text-ink-3">★ a road to pin it on top</p>{/if}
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
						: 'chip text-ink-2'}"
					aria-pressed={filter === ch.f}
					onclick={() => (filter = ch.f)}
				>
					{ch.label}<span class="nums ml-1.5 opacity-60">{ch.n}</span>
				</button>
			{/each}
		</div>
	{/if}
	<ul class="card mt-3 divide-y divide-line rounded-3xl">
		{#each shown as r (r.cfg.id)}<RoadRow cfg={r.cfg} c={r.c} station={r.station} {stale} />{/each}
	</ul>
</section>

{#if seasonal.length}
	<section class="mt-6" aria-labelledby="seasonal">
		<h2 id="seasonal" class="tight text-[17px] font-bold text-ink-2">Closed for the season</h2>
		<ul class="card mt-2 divide-y divide-line rounded-3xl opacity-90">
			{#each seasonal as r (r.cfg.id)}<RoadRow cfg={r.cfg} c={r.c} {stale} />{/each}
		</ul>
	</section>
{/if}

<MountainSections {snap} {stale} part="rest" />

<p class="mt-6 text-[12px] leading-[17px] text-ink-3">
	{#if region.current.area === 'tahoe'}
		Roads from Caltrans (chain controls, closures, cameras). Nevada roads have no live feed we can use: check
		nvroads.com. "No report" never means open.
	{:else}
		Roads from UDOT Traffic{region.id === 'ogden-valley' ? ' and UDOT Ogden Valley' : ''}. "No UDOT report"
		never means open.
	{/if}
</p>
