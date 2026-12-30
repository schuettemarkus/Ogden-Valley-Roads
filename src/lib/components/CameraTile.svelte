<script lang="ts">
	import { cameraAgency } from '#lib/shared/agency.ts';
	import { camTick, camUrl } from '#lib/app/camtick.svelte.ts';
	import { favorites } from '#lib/app/favorites.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { timeAgo } from '#lib/app/format.ts';
	import type { Camera } from '#lib/shared/types.ts';

	let { cam, onopen }: { cam: Camera; onopen?: () => void } = $props();
	const v = $derived(cam.views[0]);
	const enabled = $derived(!!v && /enabled/i.test(v.status));
	let failed = $state(false);
	let loadedAt = $state<number | null>(null);
	$effect(() => camTick.acquire());
	$effect(() => {
		void camTick.value;
		failed = false;
	});
</script>

<figure class="relative">
	<button
		class="block w-full overflow-hidden rounded-xl bg-surface-2 text-left"
		onclick={onopen}
		aria-label="Open camera {cam.name} full screen"
		disabled={!enabled || failed}
	>
		{#if enabled && !failed}
			<img
				src={camUrl(v.url, camTick.value)}
				alt="{cameraAgency(cam.key)} camera: {cam.name}"
				loading="lazy"
				decoding="async"
				width="400"
				height="225"
				class="aspect-video w-full object-cover"
				onload={() => (loadedAt = Date.now())}
				onerror={() => (failed = true)}
			/>
		{:else}
			<div class="flex aspect-video w-full flex-col items-center justify-center gap-1 text-ink-2">
				<svg
					viewBox="0 0 24 24"
					class="size-6"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					aria-hidden="true"
				>
					<path d="M3 3l18 18M10.5 6H15l2 3h2a2 2 0 0 1 2 2v7M17 19H5a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2h1" />
				</svg>
				Camera offline
			</div>
		{/if}
	</button>
	<button
		class="absolute top-1.5 right-1.5 flex size-11 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur"
		onclick={() => favorites.toggle(cam.key)}
		aria-pressed={favorites.has(cam.key)}
		aria-label={favorites.has(cam.key)
			? `Remove ${cam.name} from my cameras`
			: `Add ${cam.name} to my cameras`}
	>
		<svg
			viewBox="0 0 24 24"
			class="size-5"
			fill={favorites.has(cam.key) ? 'currentColor' : 'none'}
			stroke="currentColor"
			stroke-width="2"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z" />
		</svg>
	</button>
	<figcaption class="mt-1.5">
		<p class="text-[13px] leading-[18px]">{cam.name}</p>
		<p class="nums text-[12px] text-ink-3">
			{enabled && !failed
				? loadedAt
					? `Image loaded ${timeAgo(loadedAt, clockStore.now)}`
					: 'Loading…'
				: `${cameraAgency(cam.key)} status: ${v?.status ?? 'no view'}`}
		</p>
	</figcaption>
</figure>
