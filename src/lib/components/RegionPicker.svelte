<script lang="ts">
	// Top-bar title that doubles as the region switcher.
	import { REGIONS } from '#lib/regions.ts';
	import { region } from '#lib/app/region.svelte.ts';
	import { location } from '#lib/app/location.svelte.ts';

	let open = $state(false);
	let root: HTMLDivElement;
	function onDoc(e: PointerEvent) {
		if (open && !root.contains(e.target as Node)) open = false;
	}
</script>

<svelte:document onpointerdown={onDoc} onkeydown={(e) => e.key === 'Escape' && (open = false)} />

<div class="relative" bind:this={root}>
	<h1 class="tight text-[24px] leading-[28px] font-bold">
		<button
			class="-ml-1 flex items-center gap-1 rounded-xl px-1 hover:bg-ink/5"
			aria-haspopup="menu"
			aria-expanded={open}
			aria-label="{region.known ? region.current.name : 'Utah'} — change region"
			onclick={() => (open = !open)}
		>
			{region.known ? region.current.name : 'Utah'}
			<svg
				viewBox="0 0 24 24"
				class="size-5 text-ink-3 transition-transform {open ? 'rotate-180' : ''}"
				fill="none"
				stroke="currentColor"
				stroke-width="2.6"
				stroke-linecap="round"
				aria-hidden="true"
			>
				<path d="m6 9 6 6 6-6" />
			</svg>
		</button>
	</h1>

	{#if open}
		<div
			class="absolute top-10 left-0 z-50 border border-[var(--border)] bg-surface text-ink w-[min(300px,calc(100vw-32px))] rounded-3xl p-2 shadow-[var(--shadow-lg)]"
			role="menu"
			aria-label="Choose a region"
		>
			<button
				role="menuitemradio"
				aria-checked={!region.manual}
				class="flex h-12 w-full items-center gap-3 rounded-2xl px-3 text-left text-[15px] font-semibold hover:bg-surface-2"
				style="color:var(--brand)"
				onclick={() => {
					region.choose(null);
					if (!location.point) location.detect();
					open = false;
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
			{#each REGIONS as r (r.id)}
				<button
					role="menuitemradio"
					aria-checked={region.manual === r.id}
					class="flex h-12 w-full items-center justify-between gap-3 rounded-2xl px-3 text-left text-[15px] hover:bg-surface-2 {region.manual ===
					r.id
						? 'font-bold'
						: ''}"
					onclick={() => {
						region.choose(r.id);
						open = false;
					}}
				>
					<span>
						{r.name}
						<span class="ml-1 text-[12px] font-semibold" style="color:var(--brand)">{r.short} Roads</span>
					</span>
					{#if region.manual === r.id}<span aria-hidden="true">✓</span>{/if}
				</button>
			{/each}
		</div>
	{/if}
</div>
