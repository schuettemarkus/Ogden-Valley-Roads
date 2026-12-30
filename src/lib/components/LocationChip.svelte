<script lang="ts">
	// Your location, top right of the bar. Tapping it opens the region menu:
	// follow my location, every region by area, and the all-regions overview.
	// (Picking a town for drive times lives in Settings on the About page.)
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { AREAS, REGIONS } from '#lib/regions.ts';
	import { region } from '#lib/app/region.svelte.ts';
	import { location } from '#lib/app/location.svelte.ts';

	const groups = Object.values(AREAS)
		.map((a) => ({ a, regions: REGIONS.filter((r) => r.area === a.id) }))
		.filter((g) => g.regions.length);
	const text = $derived(location.label ?? (location.state === 'locating' ? 'Finding you…' : 'Set location'));
	// Short form for the bar: just the town ("Liberty"), or "Locating" / "Location".
	const short = $derived(location.short ?? (location.state === 'locating' ? 'Locating' : 'Location'));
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

<div class="relative min-w-[3.5rem] shrink" bind:this={root}>
	<button
		class="inline-flex h-10 max-w-full items-center gap-1 rounded-full px-1.5 text-[13px] font-semibold whitespace-nowrap hover:bg-ink/5 sm:max-w-[13rem] sm:px-2"
		onclick={() => (open = !open)}
		aria-haspopup="menu"
		aria-expanded={open}
		aria-label="Your location: {text}. Region: {region.known
			? region.current.name
			: 'none yet'} — change region"
	>
		<svg
			viewBox="0 0 24 24"
			class="size-[15px] shrink-0"
			style="color:var(--brand)"
			fill="currentColor"
			aria-hidden="true"
		>
			<path
				d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"
			/>
		</svg>
		<span class="truncate sm:hidden">{short}</span><span class="truncate max-sm:hidden">{text}</span>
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

	{#if open}
		<div
			class="fixed inset-x-3 top-[calc(3.5rem+env(safe-area-inset-top))] z-50 max-h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom)-112px)] overflow-y-auto overscroll-contain lg:max-h-[calc(100dvh-5rem)] sm:absolute sm:inset-x-auto sm:top-11 sm:right-0 border border-[var(--border)] bg-surface text-ink sm:w-[300px] rounded-3xl p-2 shadow-[var(--shadow-lg)]"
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
