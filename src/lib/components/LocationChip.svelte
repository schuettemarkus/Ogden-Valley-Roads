<script lang="ts">
	import { location, PLACES } from '#lib/app/location.svelte.ts';

	let picking = $state(false);
	const text = $derived(
		location.label
			? location.manual
				? location.label
				: `Near ${location.label}`
			: location.state === 'locating'
				? 'Finding you…'
				: 'Set your location'
	);
</script>

<div class="relative">
	<button
		class="inline-flex h-10 items-center gap-2 rounded-full bg-white/18 pr-4 pl-3 text-[14px] font-semibold text-white ring-1 ring-white/25 backdrop-blur-md"
		onclick={() => (picking = !picking)}
		aria-expanded={picking}
	>
		<svg viewBox="0 0 24 24" class="size-[18px]" fill="currentColor" aria-hidden="true">
			<path
				d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"
			/>
		</svg>
		{text}
		<svg
			viewBox="0 0 24 24"
			class="size-4 opacity-80"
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
			class="absolute top-12 left-0 z-50 w-[min(320px,calc(100vw-32px))] glass rounded-3xl p-3 text-ink shadow-[var(--shadow-lg)]"
			role="dialog"
			aria-label="Choose your location"
		>
			<button
				class="flex h-12 w-full items-center gap-3 rounded-2xl px-3 text-left text-[15px] font-semibold hover:bg-surface-2"
				style="color:var(--brand)"
				onclick={() => {
					location.detect();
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
			<p class="px-3 pt-2 pb-1 text-[13px] font-semibold text-ink-3">Or choose a town</p>
			<ul class="grid grid-cols-2 gap-1">
				{#each PLACES as p (p.id)}
					<li>
						<button
							class="h-11 w-full rounded-xl px-3 text-left text-[15px] {location.manual?.id === p.id
								? 'bg-surface-2 font-semibold'
								: 'hover:bg-surface-2'}"
							onclick={() => {
								location.choose(p.id);
								picking = false;
							}}
						>
							{p.name}
						</button>
					</li>
				{/each}
			</ul>
			<p class="px-3 pt-2 text-[12px] leading-[16px] text-ink-3">
				Rounded to about 1 km and used only to estimate drive times (via our server and OpenStreetMap
				routing). Never stored.
			</p>
		</div>
	{/if}
</div>
