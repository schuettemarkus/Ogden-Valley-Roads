<script lang="ts">
	import { onMount, type Component } from 'svelte';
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

<svelte:head><title>Roads — UT Roads</title></svelte:head>
<h1 class="sr-only">Roads</h1>

<div class="h-full w-full">
	{#if LiveMap}
		<LiveMap />
	{:else if failed}
		<p class="p-6">The map couldn't load. Check your connection.</p>
	{:else}
		<div class="skeleton h-full w-full rounded-none" aria-label="Loading map"></div>
	{/if}
</div>
