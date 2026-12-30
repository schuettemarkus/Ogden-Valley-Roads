<script lang="ts">
	// Image-led card for a starred road: live UDOT camera behind the status.
	import { cameraAgency } from '#lib/shared/agency.ts';
	import type { CorridorConfig } from '#lib/corridors.ts';
	import type { Camera, CorridorStatus } from '#lib/shared/types.ts';
	import { camTick, camUrl } from '#lib/app/camtick.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { timeAgo } from '#lib/app/format.ts';
	import { favRoads } from '#lib/app/favorites.svelte.ts';
	import StatusInfo from './StatusInfo.svelte';
	import StarButton from './StarButton.svelte';
	import Topo from './Topo.svelte';

	let { cfg, c, cam, stale }: { cfg: CorridorConfig; c: CorridorStatus; cam: Camera | null; stale: boolean } =
		$props();
	const view = $derived(cam?.views.find((v) => /enabled/i.test(v.status)) ?? null);
	let failed = $state(false);
	$effect(() => camTick.acquire());
</script>

<div
	class="relative flex aspect-[4/3] w-full flex-col justify-end overflow-hidden rounded-[28px] bg-surface-2 text-white shadow-[var(--shadow-lg)]"
>
	{#if view && !failed}
		<img
			src={camUrl(view.url, camTick.value)}
			alt=""
			class="absolute inset-0 h-full w-full object-cover"
			loading="lazy"
			decoding="async"
			onerror={() => (failed = true)}
		/>
	{:else}
		<div class="absolute inset-0 text-ink" style="background:var(--hero-fallback)"><Topo /></div>
	{/if}
	<div class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/10"></div>

	<div class="absolute top-3 right-3 left-4 z-10 flex items-center justify-between">
		<span class="rounded-full bg-black/35 px-2.5 py-1 text-[12px] backdrop-blur-md">{cfg.route}</span>
		<StarButton
			tone="glass"
			on={favRoads.has(cfg.id)}
			label="Remove {cfg.name} from my roads"
			onclick={() => favRoads.toggle(cfg.id)}
		/>
	</div>

	<div class="relative p-5">
		<a
			href="/corridor/{cfg.id}"
			class="tight block text-[28px] leading-[32px] font-bold after:absolute after:inset-0 after:content-['']"
		>
			{cfg.name}
		</a>
		<div class="mt-2.5"><StatusInfo {c} size="lg" {stale} solid /></div>
		<p class="mt-2.5 line-clamp-2 text-[15px] leading-[21px] text-white/90">{c.reason}</p>
		<p class="nums mt-2 text-[12px] text-white/70">
			{c.lastUpdated ? `Updated ${timeAgo(c.lastUpdated, clockStore.now)}` : 'No source time'}{view && !failed
				? ` · live ${cameraAgency(cam?.key ?? '')} camera`
				: ''}
		</p>
	</div>
</div>
