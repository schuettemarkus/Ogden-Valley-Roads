<script lang="ts">
	// Backcountry: avalanche danger for your region and every Utah zone, plus the
	// UDOT roads to the trailheads.
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { freshness } from '#lib/shared/freshness.ts';
	import MountainSections from '#lib/components/MountainSections.svelte';

	const snap = $derived(snapshot.data);
	const stale = $derived(freshness(snap, clockStore.now) === 'unavailable');
</script>

<svelte:head>
	<title>Utah backcountry — avalanche danger & trailhead roads — UT Roads</title>
</svelte:head>

<h1 class="tight mt-4 text-[32px] leading-[36px] font-bold">Backcountry</h1>
<p class="mt-1 text-[15px] text-ink-2">Avalanche danger and the roads to the trailheads.</p>

{#if !snap}
	<div class="mt-6 space-y-2" aria-busy="true" aria-label="Loading">
		{#each [0, 1, 2] as i (i)}<div class="skeleton h-28 w-full rounded-3xl"></div>{/each}
	</div>
{:else}
	<MountainSections {snap} {stale} part="backcountry" />
	<p class="mt-6 text-[12px] leading-[17px] text-ink-3">
		Avalanche ratings from the Utah Avalanche Center (avalanche.org). Always read the full forecast and carry
		rescue gear. UT Roads is an independent app.
	</p>
{/if}
