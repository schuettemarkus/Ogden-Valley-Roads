<script lang="ts">
	import { CORRIDORS } from '#lib/corridors.ts';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { freshness } from '#lib/shared/freshness.ts';
	import { summarize, STATUS_ORDER } from '#lib/shared/status.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';
	import CorridorCard from '#lib/components/CorridorCard.svelte';
	import CardSkeleton from '#lib/components/CardSkeleton.svelte';
	import CameraTile from '#lib/components/CameraTile.svelte';
	import { favorites } from '#lib/app/favorites.svelte.ts';
	import type { Camera } from '#lib/shared/types.ts';

	const snap = $derived(snapshot.data);
	const level = $derived(freshness(snap, clockStore.now));
	const stale = $derived(level === 'unavailable');
	const rows = $derived(
		snap
			? CORRIDORS.map((cfg) => ({ cfg, c: snap.corridors.find((c) => c.id === cfg.id) })).filter((r) => r.c)
			: []
	);
	const worst = $derived(
		snap
			? (STATUS_ORDER.find((s) => s !== 'UNKNOWN' && snap.corridors.some((c) => c.status === s)) ?? 'UNKNOWN')
			: 'UNKNOWN'
	);
	const myCams = $derived(
		favorites.ids.map((id) => snap?.cameras.find((c) => c.id === id)).filter((c): c is Camera => !!c)
	);
	const banner = $derived(snap ? summarize(snap.corridors.map((c) => c.status)) : '');
</script>

<svelte:head>
	<title>OV Roads — Ogden Valley road status</title>
	<meta
		name="description"
		content="Live status of Ogden Canyon, Trappers Loop, Weber Canyon and other roads into Utah's Ogden Valley, from UDOT Traffic."
	/>
</svelte:head>

<h1 class="sr-only">Ogden Valley road status</h1>

{#if stale && snap}
	<div
		class="mb-4 rounded-2xl border p-4 text-[15px]"
		style="border-color:var(--closed);background:var(--closed-bg);color:var(--text)"
		role="alert"
	>
		<b class="font-semibold">Data unavailable</b> — these statuses are out of date. Check
		<a class="font-semibold underline" href="https://udottraffic.utah.gov" rel="noopener" target="_blank">
			udottraffic.utah.gov
		</a>.
	</div>
{/if}

{#if !snap && snapshot.loading}
	<div class="skeleton mb-5 h-14 w-full rounded-2xl" aria-hidden="true"></div>
	<div class="grid gap-4 md:grid-cols-2" aria-busy="true" aria-label="Loading road status">
		{#each CORRIDORS as c (c.id)}<CardSkeleton />{/each}
	</div>
{:else if !snap}
	<div class="rounded-2xl border border-line bg-surface p-6" role="alert">
		<h2 class="tight text-[20px] font-semibold">Can't load road status</h2>
		<p class="mt-2 text-ink-2">
			{snapshot.error ?? 'No data yet.'} Check
			<a class="font-semibold underline" href="https://udottraffic.utah.gov" rel="noopener" target="_blank">
				udottraffic.utah.gov
			</a> for official information.
		</p>
		<button
			class="mt-4 h-12 rounded-xl border border-line px-5 font-semibold hover:bg-surface-2"
			onclick={() => snapshot.refresh()}
		>
			Try again
		</button>
	</div>
{:else}
	<section
		class="mb-5 flex items-center gap-3 rounded-2xl border border-line bg-surface px-5 py-4"
		aria-label="Summary"
	>
		<svg
			viewBox="0 0 24 24"
			class="size-7 shrink-0"
			fill="none"
			stroke="currentColor"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
			style="color:{stale ? 'var(--unknown)' : STATUS_META[worst].color}"
			aria-hidden="true"
		>
			<path d={STATUS_META[worst].icon} />
		</svg>
		<p class="tight text-[20px] leading-[26px] font-semibold">{banner}</p>
	</section>

	{#if myCams.length}
		<section class="mb-6" aria-label="My cameras">
			<div class="mb-2 flex items-baseline justify-between">
				<h2 class="tight text-[17px] font-semibold">My cameras</h2>
				<a href="/cameras" class="text-[13px] font-semibold text-ink-2 underline">All cameras</a>
			</div>
			<div class="grid grid-cols-2 gap-3 lg:grid-cols-3">
				{#each myCams as cam (cam.id)}<CameraTile {cam} />{/each}
			</div>
		</section>
	{/if}

	<div class="grid gap-4 md:grid-cols-2">
		{#each rows as r (r.cfg.id)}
			<CorridorCard cfg={r.cfg} c={r.c!} {stale} />
		{/each}
	</div>

	<p class="mt-6 text-[13px] leading-[19px] text-ink-3">
		Statuses come only from UDOT Traffic and UDOT Ogden Valley notices. "No UDOT report" means UDOT publishes
		nothing for that road right now — it does not mean open. Tap a road for sources and times.
	</p>
{/if}
