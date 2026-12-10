<script lang="ts">
	import { location, PLACES } from '#lib/app/location.svelte.ts';
	import { region } from '#lib/app/region.svelte.ts';
	import { REGIONS } from '#lib/regions.ts';

	// Your location, in the top navbar. Drives drive times and the auto region.
	let picking = $state(false);
	let root: HTMLDivElement;
	const text = $derived(location.label ?? (location.state === 'locating' ? 'Finding you…' : 'Set location'));
	// Short form for the bar: just the town ("Liberty"), or "Locating" / "Location".
	const short = $derived(location.short ?? (location.state === 'locating' ? 'Locating' : 'Location'));
	function onDoc(e: PointerEvent) {
		if (picking && !root.contains(e.target as Node)) picking = false;
	}
</script>

<svelte:document onpointerdown={onDoc} onkeydown={(e) => e.key === 'Escape' && (picking = false)} />

<div class="relative min-w-[3.5rem] shrink" bind:this={root}>
	<button
		class="inline-flex h-[30px] max-w-full items-center gap-1 rounded-full px-1 text-[13px] font-semibold whitespace-nowrap hover:bg-ink/5 sm:max-w-[11rem] sm:px-2"
		onclick={() => (picking = !picking)}
		aria-expanded={picking}
		aria-label="Your location: {text} — change"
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
			class="size-4 shrink-0 text-ink-3 max-sm:hidden"
			fill="none"
			stroke="currentColor"
			stroke-width="2.4"
			stroke-linecap="round"
			aria-hidden="true"
		>
			<path d="m6 9 6 6 6-6" />
		</svg>
	</button>

	{#if picking}
		<div
			class="fixed inset-x-3 top-[calc(3.5rem+env(safe-area-inset-top))] z-50 sm:absolute sm:inset-x-auto sm:top-9 sm:right-0 sm:w-[320px] rounded-3xl border border-[var(--border)] bg-surface p-3 text-ink shadow-[var(--shadow-lg)]"
			role="dialog"
			aria-label="Choose your location"
		>
			<button
				class="flex h-12 w-full items-center gap-3 rounded-2xl px-3 text-left text-[15px] font-semibold hover:bg-surface-2"
				style="color:var(--brand)"
				onclick={() => {
					location.detect();
					region.choose(null);
					picking = false;
				}}
			>
				<svg
					viewBox="0 0 24 24"
					class="size-5"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					aria-hidden="true"
				>
					<path d="M12 2v3M12 19v3M2 12h3M19 12h3M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z" />
				</svg>
				Use my current location
			</button>
			{#if location.state === 'denied'}<p class="px-3 pb-1 text-[13px] text-ink-2">
					Location permission is off — pick a town instead.
				</p>{/if}
			<p class="px-3 pt-2 text-[13px] font-semibold text-ink-3">Or choose a town</p>
			<div class="max-h-[50vh] overflow-y-auto">
				{#each REGIONS as rg (rg.id)}
					<p class="px-3 pt-2 pb-1 text-[11px] font-bold tracking-wide text-ink-3 uppercase">{rg.name}</p>
					<ul class="grid grid-cols-2 gap-1">
						{#each PLACES.filter((p) => p.region === rg.id) as p (p.id)}
							<li>
								<button
									class="h-11 w-full rounded-xl px-3 text-left text-[15px] {location.manual?.id === p.id
										? 'bg-surface-2 font-semibold'
										: 'hover:bg-surface-2'}"
									onclick={() => {
										location.choose(p.id);
										region.choose(null);
										picking = false;
									}}
								>
									{p.name}
								</button>
							</li>
						{/each}
					</ul>
				{/each}
			</div>
			<p class="px-3 pt-2 text-[12px] leading-[16px] text-ink-3">
				Rounded to about 100 m and used only to estimate drive times (via our server and OpenStreetMap
				routing). Never stored.
			</p>
		</div>
	{/if}
</div>
