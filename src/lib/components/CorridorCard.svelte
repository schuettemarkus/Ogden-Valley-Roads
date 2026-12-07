<script lang="ts">
	import type { CorridorConfig } from '#lib/corridors.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { timeAgo } from '#lib/app/format.ts';
	import type { CorridorStatus } from '#lib/shared/types.ts';
	import StatusPill from './StatusPill.svelte';

	let { cfg, c, stale }: { cfg: CorridorConfig; c: CorridorStatus; stale: boolean } = $props();
</script>

<a
	href="/corridor/{cfg.id}"
	class="group block rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow)] transition-colors duration-150 hover:border-ink-3 active:bg-surface-2"
	aria-label="{cfg.name}, {cfg.route}: {stale ? 'stale data, ' : ''}{c.status === 'UNKNOWN'
		? 'no UDOT report'
		: c.status.toLowerCase()}. {c.reason}"
>
	<div class="flex items-baseline justify-between gap-3">
		<h2 class="tight text-[20px] leading-[26px] font-semibold text-ink">{cfg.name}</h2>
		<span class="mono shrink-0 text-[13px] text-ink-3">{cfg.route}</span>
	</div>
	<div class="mt-3"><StatusPill status={c.status} size="lg" {stale} /></div>
	<p class="mt-3 text-[15px] leading-[22px] text-ink">{c.reason}</p>
	<div class="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[13px] text-ink-2">
		<span>
			{#if c.status === 'CLOSED'}Tap for details and sources{:else if c.condition}Road <b
					class="font-semibold text-ink"
				>
					{c.condition.road || '—'}
				</b>
				· Weather
				<b class="font-semibold text-ink">{c.condition.weather || '—'}</b>{:else}No UDOT road-condition report{/if}
		</span>
		<span class="mono">{c.lastUpdated ? `Updated ${timeAgo(c.lastUpdated, clockStore.now)}` : ''}</span>
	</div>
</a>
