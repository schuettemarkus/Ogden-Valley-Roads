<script lang="ts">
	import { CORRIDORS, CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { timeAgo } from '#lib/app/format.ts';
	import { freshness } from '#lib/shared/freshness.ts';
	import { isSeasonallyClosed } from '#lib/shared/status.ts';
	import { favorites, favRoads } from '#lib/app/favorites.svelte.ts';
	import { location } from '#lib/app/location.svelte.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';
	import RoadHero from '#lib/components/RoadHero.svelte';
	import RoadRow from '#lib/components/RoadRow.svelte';
	import CameraTile from '#lib/components/CameraTile.svelte';
	import TripPlanner from '#lib/components/TripPlanner.svelte';
	import MountainSections from '#lib/components/MountainSections.svelte';
	import StatusInfo from '#lib/components/StatusInfo.svelte';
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
	const myCams = $derived(
		favorites.ids.map((id) => snap?.cameras.find((c) => c.id === id)).filter((c): c is Camera => !!c)
	);

	// Today tiles — all from fetched data.
	const snowToday = $derived.by(() => {
		const st = (snap?.snow ?? []).filter(
			(s) => ['1300:UT:SNTL', '332:UT:SNTL'].includes(s.triplet) && s.depthChange24h !== null
		);
		return st.sort((a, b) => (b.depthChange24h ?? 0) - (a.depthChange24h ?? 0))[0] ?? null; // largest gain
	});
	const nowWx = $derived(snap?.weather['huntsville']?.forecast?.periods[0] ?? null);
	// Storm watch: the most snow NWS forecasts over 7 days at an Ogden Valley resort.
	const storm = $derived.by(() => {
		const pts = ['powder-mountain', 'snowbasin', 'nordic-valley']
			.map((k) => snap?.weather[k])
			.filter((w) => w?.snow7d);
		if (!pts.length) return null;
		const top = pts.sort((a, b) => b!.snow7d!.inches - a!.snow7d!.inches)[0]!;
		return { name: top.name, inches: Math.round(top.snow7d!.inches) };
	});
	const avy = $derived(snap?.avalanche?.find((z) => z.name === 'Ogden') ?? null);
	const alertCount = $derived(
		new Set(Object.values(snap?.weather ?? {}).flatMap((w) => w.alerts.map((a) => a.id))).size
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
</script>

<svelte:head>
	<title>OV Roads — Ogden Valley road status</title>
	<meta
		name="description"
		content="Live status of Ogden Canyon, Trappers Loop, Weber Canyon and other roads into Utah's Ogden Valley, from UDOT Traffic."
	/>
</svelte:head>

{#if !snap && snapshot.loading}
	<div class="mt-6 space-y-2" aria-busy="true" aria-label="Loading road status">
		{#each CORRIDORS as c (c.id)}<div class="skeleton h-24 w-full rounded-3xl"></div>{/each}
	</div>
{:else if !snap}
	<div class="mt-6 rounded-3xl card p-6" role="alert">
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
	{#if stale}
		<div class="mt-4 rounded-3xl p-4 text-[15px]" style="background:var(--closed-bg)" role="alert">
			Our data feed is behind. Check <a
				class="font-semibold underline"
				href="https://udottraffic.utah.gov"
				rel="noopener"
				target="_blank"
			>
				udottraffic.utah.gov
			</a> before you go.
		</div>
	{/if}

	<!-- Your roads at a glance -->
	{#if starred.length}
		<div class="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4" aria-label="Your roads">
			{#each starred as r (r.cfg.id)}
				<a
					href="/corridor/{r.cfg.id}"
					class="chip flex h-10 shrink-0 items-center gap-2 rounded-full pr-4 pl-3 text-[14px] font-semibold"
				>
					<span
						class="size-2.5 rounded-full"
						style="background:{stale ? 'var(--unknown)' : STATUS_META[r.c.status].color}"
					></span>
					{r.cfg.name}
					<span style="color:{stale ? 'var(--unknown)' : STATUS_META[r.c.status].color}">
						{STATUS_META[r.c.status].word}
					</span>
				</a>
			{/each}
		</div>
	{/if}

	<!-- Today -->
	<section class="mt-5" aria-labelledby="today">
		<h2 id="today" class="sr-only">Today</h2>
		<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
			<a
				href={avy?.link ?? 'https://utahavalanchecenter.org/forecast/ogden'}
				target="_blank"
				rel="noopener"
				class="card rounded-3xl p-4"
			>
				<p class="text-[13px] font-semibold text-ink-2">Avalanche · Ogden</p>
				{#if avy && avy.level >= 0}
					<p class="mt-2 flex items-center gap-2">
						<span
							class="nums flex size-9 items-center justify-center rounded-xl text-[18px] font-extrabold"
							style="background:{avy.color ?? 'var(--unknown)'};color:{avy.level >= 4 ? '#fff' : '#111'}"
						>
							{avy.level}
						</span>
						<span class="tight text-[20px] font-bold capitalize">{avy.danger}</span>
					</p>
					<p class="mt-2 text-[12px] leading-[16px] text-ink-3">Utah Avalanche Center ↗</p>
				{:else if avy}
					<p class="tight mt-2 text-[18px] font-bold">No rating</p>
					<p class="mt-1 text-[12px] text-ink-3">Utah Avalanche Center ↗</p>
				{:else}
					<p class="tight mt-2 text-[18px] font-bold">Today's rating ↗</p>
				{/if}
			</a>
			<div class="card rounded-3xl p-4">
				<p class="text-[13px] font-semibold text-ink-2">New snow · 24 h</p>
				{#if snowToday}
					<p class="nums tight mt-2 text-[30px] leading-none font-bold">
						{Math.max(0, snowToday.depthChange24h ?? 0)}″
					</p>
					<p class="mt-2 text-[12px] leading-[16px] text-ink-3">
						{snowToday.name} · {snowToday.depthIn}″ base
					</p>
				{:else}<p class="mt-2 text-ink-3">Loading</p>{/if}
			</div>
			<div class="card rounded-3xl p-4">
				<p class="text-[13px] font-semibold text-ink-2">{nowWx?.name ?? 'Weather'} · Huntsville</p>
				{#if nowWx}
					<p class="nums tight mt-2 text-[30px] leading-none font-bold">{nowWx.temperature}°</p>
					<p class="mt-2 line-clamp-1 text-[12px] text-ink-3">{nowWx.shortForecast}</p>
				{:else}<p class="mt-2 text-ink-3">Loading</p>{/if}
			</div>
			<div class="card rounded-3xl p-4">
				<p class="text-[13px] font-semibold text-ink-2">Storm watch · 7 days</p>
				{#if storm}
					{#if storm.inches >= 1}
						<p class="nums tight mt-2 text-[30px] leading-none font-bold" style="color:var(--brand)">
							{storm.inches}″
						</p>
						<p class="mt-2 text-[12px] leading-[16px] text-ink-3">forecast at {storm.name} · NWS</p>
					{:else}
						<p class="tight mt-2 text-[20px] leading-[24px] font-bold">No storm</p>
						<p class="mt-2 text-[12px] leading-[16px] text-ink-3">&lt; 1″ forecast in the valley · NWS</p>
					{/if}
				{:else}<p class="mt-2 text-ink-3">Loading</p>{/if}
				{#if alertCount}<a
						href="#resorts"
						class="mt-2 block text-[12px] font-bold"
						style="color:var(--caution)"
					>
						{alertCount} NWS alert{alertCount === 1 ? '' : 's'} active
					</a>{/if}
			</div>
		</div>
	</section>

	<div class="mt-7"><TripPlanner {snap} {stale} /></div>

	<MountainSections {snap} {stale} part="resorts" />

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
		<ul class="mt-3 divide-y divide-line rounded-3xl card">
			{#each shown as r (r.cfg.id)}<RoadRow cfg={r.cfg} c={r.c} station={r.station} {stale} />{/each}
		</ul>
	</section>

	{#if seasonal.length}
		<section class="mt-7" aria-labelledby="seasonal">
			<h2 id="seasonal" class="tight text-[17px] font-bold text-ink-2">Closed for the season</h2>
			<ul class="mt-2 divide-y divide-line card rounded-3xl opacity-90">
				{#each seasonal as r (r.cfg.id)}<RoadRow cfg={r.cfg} c={r.c} {stale} />{/each}
			</ul>
		</section>
	{/if}

	<MountainSections {snap} {stale} part="rest" />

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
		Roads from UDOT Traffic and UDOT Ogden Valley; snow from NRCS SNOTEL; weather from NWS. Updated {timeAgo(
			snap.generatedAt,
			clockStore.now
		)}. "No UDOT report" never means open.
	</p>
{/if}
