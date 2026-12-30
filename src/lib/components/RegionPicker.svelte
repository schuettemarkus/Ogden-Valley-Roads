<script lang="ts">
	// The logo ("OV Roads ▾") doubles as the region switcher.
	import { AREAS, REGIONS } from '#lib/regions.ts';
	// Regions listed under their area (Utah, Lake Tahoe, BC); headings only once there's more than one.
	const groups = Object.values(AREAS)
		.map((a) => ({ a, regions: REGIONS.filter((r) => r.area === a.id) }))
		.filter((g) => g.regions.length);
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import AppMark from './AppMark.svelte';
	import { region } from '#lib/app/region.svelte.ts';
	import { location } from '#lib/app/location.svelte.ts';

	let { heading = false, size = 20 }: { heading?: boolean; size?: number } = $props();
	const onOverview = $derived(page.url.pathname === '/');
	/** Picking a region from the overview opens that region's home. */
	function pick(id: Parameters<typeof region.choose>[0]) {
		region.choose(id);
		open = false;
		if (onOverview) goto('/resorts');
	}
	let open = $state(false);
	let root: HTMLDivElement;
	function onDoc(e: PointerEvent) {
		if (open && !root.contains(e.target as Node)) open = false;
	}
</script>

<svelte:document onpointerdown={onDoc} onkeydown={(e) => e.key === 'Escape' && (open = false)} />

<div class="relative min-w-0" bind:this={root}>
	<svelte:element this={heading ? 'h1' : 'div'} class="min-w-0">
		<button
			class="-ml-1.5 flex h-10 max-w-full items-center gap-1 rounded-full px-1.5 hover:bg-ink/5"
			aria-haspopup="menu"
			aria-expanded={open}
			aria-label="{onOverview || !region.known ? 'UT' : region.current.short} Roads, {region.known
				? region.current.name
				: AREAS[region.current.area].name} — change region"
			onclick={() => (open = !open)}
		>
			<AppMark size={Math.round(size * 1.45)} />
			<span class="sr-only">{region.known && !onOverview ? region.current.name : 'Choose region'}</span>
			<svg
				viewBox="0 0 24 24"
				class="size-3.5 shrink-0 text-ink-3 transition-transform sm:size-4 {open ? 'rotate-180' : ''}"
				fill="none"
				stroke="currentColor"
				stroke-width="2.6"
				stroke-linecap="round"
				aria-hidden="true"
			>
				<path d="m6 9 6 6 6-6" />
			</svg>
		</button>
	</svelte:element>

	{#if open}
		<div
			class="fixed inset-x-3 top-[calc(3.5rem+env(safe-area-inset-top))] z-50 sm:absolute sm:inset-x-auto sm:top-11 sm:left-0 border border-[var(--border)] bg-surface text-ink sm:w-[300px] rounded-3xl p-2 shadow-[var(--shadow-lg)]"
			role="menu"
			aria-label="Choose a region"
		>
			<button
				role="menuitemradio"
				aria-checked={!region.manual}
				class="flex h-12 w-full items-center gap-3 rounded-2xl px-3 text-left text-[15px] font-semibold hover:bg-surface-2"
				style="color:var(--brand)"
				onclick={() => {
					if (!location.point) location.detect();
					pick(null);
				}}
			>
				<svg
					viewBox="0 0 24 24"
					class="size-5 shrink-0"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					aria-hidden="true"
				>
					<path d="M12 2v3M12 19v3M2 12h3M19 12h3M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z" />
				</svg>
				<span class="min-w-0 flex-1">
					Follow my location
					{#if !region.manual && region.detected}<span class="block text-[12px] font-normal text-ink-3">
							Now: {region.current.name}
						</span>{/if}
				</span>
				{#if !region.manual}<span aria-hidden="true">✓</span>{/if}
			</button>
			<div class="my-1 h-px bg-[var(--border)]"></div>
			{#each groups as g (g.a.id)}
				{#if groups.length > 1}
					<p
						class="px-3 pt-2.5 pb-1 text-[11px] font-semibold tracking-wide text-ink-3 uppercase"
						role="presentation"
					>
						{g.a.name}
					</p>
				{/if}
				{#each g.regions as r (r.id)}
					<button
						role="menuitemradio"
						aria-checked={region.manual === r.id}
						class="flex h-12 w-full items-center justify-between gap-3 rounded-2xl px-3 text-left text-[15px] hover:bg-surface-2 {region.manual ===
						r.id
							? 'font-bold'
							: ''}"
						onclick={() => pick(r.id)}
					>
						<span>
							{r.name}
							<span class="ml-1 text-[12px] font-semibold" style="color:var(--brand)">{r.short} Roads</span>
						</span>
						{#if region.manual === r.id}<span aria-hidden="true">✓</span>{/if}
					</button>
				{/each}
			{/each}
			<div class="my-1 h-px bg-[var(--border)]"></div>
			<a
				href="/"
				class="flex h-12 items-center rounded-2xl px-3 text-[15px] font-semibold hover:bg-surface-2"
				style="color:var(--brand)"
				onclick={() => (open = false)}
			>
				All regions — UT Roads overview
			</a>
			<a
				href="/about"
				class="flex h-11 items-center rounded-2xl px-3 text-[14px] text-ink-2 hover:bg-surface-2 lg:hidden"
				onclick={() => (open = false)}
			>
				About UT Roads, sources & privacy
			</a>
		</div>
	{/if}
</div>
