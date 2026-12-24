<script lang="ts">
	// Resorts: Heading to (every ski area by drive time), the season's snow by resort,
	// and your starred cameras. Roads live on the Roads tab.
	import { region } from '#lib/app/region.svelte.ts';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { freshness } from '#lib/shared/freshness.ts';
	import { favorites } from '#lib/app/favorites.svelte.ts';
	import CameraTile from '#lib/components/CameraTile.svelte';
	import TripPlanner from '#lib/components/TripPlanner.svelte';
	import SnowSeason from '#lib/components/SnowSeason.svelte';
	import type { Camera } from '#lib/shared/types.ts';

	const snap = $derived(snapshot.data);
	const stale = $derived(freshness(snap, clockStore.now) === 'unavailable');
	const myCams = $derived(
		favorites.ids.map((id) => snap?.cameras.find((c) => c.id === id)).filter((c): c is Camera => !!c)
	);
</script>

<svelte:head>
	<title
		>{region.known ? `${region.current.name} ski resorts` : 'Utah ski resorts'} — drive times, snow & roads — UT
		Roads</title
	>
</svelte:head>

{#if !snap && snapshot.loading}
	<div class="mt-6 space-y-2" aria-busy="true" aria-label="Loading road status">
		{#each region.current.corridorIds as id (id)}<div class="skeleton h-24 w-full rounded-3xl"></div>{/each}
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

	<div class="mt-1"><TripPlanner {snap} {stale} /></div>

	<SnowSeason {snap} />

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
{/if}
