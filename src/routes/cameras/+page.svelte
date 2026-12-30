<script lang="ts">
	import { tz } from '#lib/tz.ts';
	import { ALL_CORRIDORS, CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { RESORTS } from '#lib/resorts.ts';
	import { AREAS, areaCorridorIds, areaResortIds } from '#lib/regions.ts';
	import { region } from '#lib/app/region.svelte.ts';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { favorites } from '#lib/app/favorites.svelte.ts';
	import CameraTile from '#lib/components/CameraTile.svelte';
	import CameraViewer from '#lib/components/CameraViewer.svelte';
	import type { Camera } from '#lib/shared/types.ts';

	const cams = $derived(snapshot.data?.cameras ?? []);
	const mine = $derived(
		favorites.ids.map((k) => cams.find((c) => c.key === k)).filter((c): c is Camera => !!c)
	);
	const inArea = $derived(areaCorridorIds(region.current.area));
	const resortsHere = $derived(areaResortIds(region.current.area));
	const groups = $derived(
		// This region's roads first, then every other covered road.
		[
			...region.current.corridorIds.map((id) => CORRIDOR_BY_ID[id]),
			...ALL_CORRIDORS.filter((c) => !region.current.corridorIds.includes(c.id) && inArea.has(c.id))
		]
			.map((c) => ({ c, cams: cams.filter((x) => x.corridorId === c.id) }))
			.filter((g) => g.cams.length)
	);
	// Cameras a ski area lists that sit off our roads (e.g. US-91 for Cherry Peak).
	const offRoad = $derived(
		RESORTS.filter((r) => resortsHere.has(r.id))
			.map((r) => ({
				r,
				cams: cams.filter((x) => !x.corridorId && r.cameraKeys.includes(x.key))
			}))
			.filter((g) => g.cams.length)
	);
	let viewer = $state<{ list: Camera[]; start: number } | null>(null);
</script>

<svelte:head><title>Cameras — UT Roads</title></svelte:head>

<h1 class="tight text-[32px] leading-[36px] font-bold">Cameras</h1>
<p class="mt-1 text-ink-2">
	{AREAS[region.current.area].roads} traffic cameras, refreshed every 60 seconds. Tap to enlarge; star to pin to
	your status screen.
</p>

{#if !snapshot.data}
	<div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
		{#each Array(6) as _, i (i)}<div class="skeleton aspect-video w-full rounded-xl"></div>{/each}
	</div>
{:else}
	{#if mine.length}
		<section class="mt-6" data-tour="cameras">
			<h2 class="tight text-[20px] font-semibold">My cameras</h2>
			<div class="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{#each mine as cam, i (cam.id)}<CameraTile
						{cam}
						onopen={() => (viewer = { list: mine, start: i })}
					/>{/each}
			</div>
		</section>
	{/if}
	{#if cams.length === 0}
		<div class="mt-6 rounded-3xl card p-6">
			<p class="text-[17px] font-semibold">Camera list not loaded yet</p>
			<p class="mt-1 text-ink-2">
				{snapshot.data.sources['udot-cameras']?.error
					? 'UDOT refused our last request for the camera list. We retry every few minutes.'
					: 'It loads with the next data update.'}
				You can also see cameras at
				<a class="font-semibold underline" href="https://udottraffic.utah.gov" rel="noopener" target="_blank">
					udottraffic.utah.gov
				</a>.
			</p>
		</div>
	{/if}
	{#each groups as g, gi (g.c.id)}
		<section class="mt-8" data-tour={gi === 0 ? 'cameras' : undefined}>
			<h2 class="tight text-[20px] font-semibold">
				{g.c.name} <span class="nums text-[13px] font-normal text-ink-3">{g.c.route}</span>
			</h2>
			<div class="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{#each g.cams as cam, i (cam.id)}<CameraTile
						{cam}
						onopen={() => (viewer = { list: g.cams, start: i })}
					/>{/each}
			</div>
		</section>
	{/each}
	{#each offRoad as g (g.r.id)}
		<section class="mt-8">
			<h2 class="tight text-[20px] font-semibold">
				Near {g.r.name} <span class="text-[13px] font-normal text-ink-3">ski area</span>
			</h2>
			<div class="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{#each g.cams as cam, i (cam.id)}<CameraTile
						{cam}
						onopen={() => (viewer = { list: g.cams, start: i })}
					/>{/each}
			</div>
		</section>
	{/each}
	<p class="mt-8 text-[13px] text-ink-3">
		Camera list and names from UDOT Traffic, fetched {snapshot.data.sources['udot-cameras']?.fetchedAt
			? new Date(snapshot.data.sources['udot-cameras'].fetchedAt).toLocaleString('en-US', {
					timeZone: tz(),
					hour: 'numeric',
					minute: '2-digit',
					timeZoneName: 'short'
				})
			: '—'}. Images are served by UDOT.
	</p>
{/if}

{#if viewer}<CameraViewer cams={viewer.list} start={viewer.start} onclose={() => (viewer = null)} />{/if}
