<script lang="ts">
	import { shortReason } from '#lib/app/status-meta.ts';
	import { agencyName } from '#lib/shared/agency.ts';
	// One road in the list: star on the left (same as the ski-area rows), the road and
	// its status, and the status icon on the right. The whole row opens the road; the
	// status word (tap for what it means) and the star are separate controls.
	import type { CorridorConfig } from '#lib/corridors.ts';
	import type { CorridorStatus, WeatherStation } from '#lib/shared/types.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { timeAgo } from '#lib/app/format.ts';
	import { favRoads } from '#lib/app/favorites.svelte.ts';
	import StarButton from './StarButton.svelte';
	import StatusInfo from './StatusInfo.svelte';

	let {
		cfg,
		c,
		stale,
		station = null
	}: { cfg: CorridorConfig; c: CorridorStatus; stale: boolean; station?: WeatherStation | null } = $props();
	const m = $derived(STATUS_META[c.status]);
	const color = $derived(stale ? 'var(--unknown)' : m.color);
	const bg = $derived(stale ? 'var(--unknown-bg)' : m.bg);
	const word = $derived(c.status === 'UNKNOWN' ? `No ${agencyName(cfg)} report` : m.word);
	const meta = $derived(
		[
			c.status === 'DELAYS'
				? c.delayNote
					? `${agencyName(cfg)}: ${c.delayNote}`
					: 'no delay estimate'
				: null,
			c.status === 'UNKNOWN' && station?.airTemp != null ? `${Math.round(station.airTemp)}°F at road` : null,
			c.lastUpdated ? timeAgo(c.lastUpdated, clockStore.now) : null
		].filter(Boolean)
	);
</script>

<li class="relative flex items-center gap-1.5 py-3 pr-4 pl-1.5 transition-colors active:bg-surface-2">
	<div class="relative z-10 self-start">
		<StarButton
			on={favRoads.has(cfg.id)}
			label={favRoads.has(cfg.id) ? `Remove ${cfg.name} from my roads` : `Add ${cfg.name} to my roads`}
			onclick={() => favRoads.toggle(cfg.id)}
		/>
	</div>
	<div class="min-w-0 flex-1 py-0.5">
		<a href="/corridor/{cfg.id}" class="block truncate after:absolute after:inset-0 after:content-['']">
			<span class="tight text-[17px] leading-[22px] font-bold text-ink">{cfg.name}</span>
			<span class="ml-1 text-[13px] text-ink-3">{cfg.route}</span>
		</a>
		<div class="relative z-10 mt-0.5 flex min-w-0 items-center gap-1.5 text-[14px] leading-[20px]">
			<StatusInfo {c} {stale}>
				<span class="font-bold whitespace-nowrap" style="color:{color}">{word}{stale ? ' · stale' : ''}</span>
			</StatusInfo>
			{#if c.status !== 'UNKNOWN' || !cfg.noReport}
				<span class="truncate text-ink-2">· {shortReason(c.reason)}</span>
			{/if}
		</div>
		{#if c.status === 'UNKNOWN' && cfg.noReport}
			<p class="line-clamp-2 text-[13px] leading-[18px] text-ink-2">{cfg.noReport}</p>
		{/if}
		{#if meta.length}<p class="nums mt-0.5 text-[12px] text-ink-3">{meta.join(' · ')}</p>{/if}
	</div>
	<span
		class="flex size-10 shrink-0 items-center justify-center rounded-2xl"
		style="background:{bg};color:{color}"
		aria-hidden="true"
	>
		<svg
			viewBox="0 0 24 24"
			class="size-[22px]"
			fill="none"
			stroke="currentColor"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		>
			<path d={m.icon} />
		</svg>
	</span>
</li>
