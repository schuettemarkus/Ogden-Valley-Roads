<script lang="ts">
	// Roads: the live map on top, your region's roads and UDOT notices below it.
	import { onMount, type Component } from 'svelte';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { freshness } from '#lib/shared/freshness.ts';
	import RoadsPanel from '#lib/components/RoadsPanel.svelte';

	const snap = $derived(snapshot.data);
	const stale = $derived(freshness(snap, clockStore.now) === 'unavailable');
	// MapLibre (~250 KB gz) loads only on this route.
	let LiveMap = $state<Component | null>(null);
	let failed = $state(false);
	onMount(async () => {
		try {
			LiveMap = (await import('#lib/components/LiveMap.svelte')).default;
		} catch {
			failed = true;
		}
	});
</script>

<svelte:head><title>Roads — live Utah canyon road map & status — UT Roads</title></svelte:head>
<h1 class="sr-only">Roads</h1>

<div
	data-tour="roads"
	class="relative -mx-4 -mt-4 h-[50dvh] min-h-[320px] overflow-hidden lg:mx-0 lg:mt-0 lg:h-[56dvh] lg:rounded-3xl lg:shadow-[var(--shadow-lg)]"
>
	{#if LiveMap}
		<LiveMap />
	{:else if failed}
		<p class="p-6">The map couldn't load. Check your connection.</p>
	{:else}
		<div class="skeleton h-full w-full rounded-none" aria-label="Loading map"></div>
	{/if}
</div>

{#if snap}
	<RoadsPanel {snap} {stale} />
{:else}
	<div class="mt-5 space-y-2" aria-busy="true">
		{#each [0, 1, 2] as i (i)}<div class="skeleton h-20 w-full rounded-3xl"></div>{/each}
	</div>
{/if}
