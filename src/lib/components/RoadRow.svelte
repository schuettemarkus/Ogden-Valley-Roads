<script lang="ts">
	// Grouped list row. Stretched-link pattern: the whole row opens the road,
	// while the status label (explainer) and star stay separate controls.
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
</script>

<li class="relative flex items-start gap-3.5 py-4 pr-2 pl-4 transition-colors active:bg-surface-2">
	<span class="absolute inset-y-3 left-0 w-1 rounded-r-full" style="background:{color}" aria-hidden="true"
	></span>
	<span
		class="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-2xl"
		style="background:{bg};color:{color}"
	>
		<svg
			viewBox="0 0 24 24"
			class="size-6"
			fill="none"
			stroke="currentColor"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d={m.icon} />
		</svg>
	</span>
	<div class="min-w-0 flex-1">
		<a href="/corridor/{cfg.id}" class="block after:absolute after:inset-0 after:content-['']">
			<span class="tight text-[18px] leading-[23px] font-bold text-ink">{cfg.name}</span>
			<span class="ml-1.5 text-[13px] whitespace-nowrap text-ink-3">{cfg.route}</span>
		</a>
		<div class="mt-1">
			<StatusInfo {c} {stale}>
				<span
					class="inline-flex items-center gap-1 text-[16px] leading-[22px] font-bold underline decoration-dotted decoration-2 underline-offset-4"
					style="color:{color};text-decoration-color:color-mix(in srgb, {color} 45%, transparent)"
				>
					{m.label === 'No UDOT report' ? 'No UDOT report' : m.word}{#if stale}<span class="font-medium">
							· stale
						</span>{/if}
				</span>
			</StatusInfo>
		</div>
		<p class="mt-0.5 line-clamp-2 text-[14px] leading-[20px] text-ink-2">{c.reason}</p>
		{#if c.status === 'DELAYS'}
			{#if c.delayNote}
				<p
					class="mt-1.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[14px] font-bold"
					style="background:var(--delays-bg);color:var(--delays)"
				>
					<svg
						viewBox="0 0 24 24"
						class="size-4"
						fill="none"
						stroke="currentColor"
						stroke-width="2.4"
						stroke-linecap="round"
						aria-hidden="true"
					>
						<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l3 2" />
					</svg>
					UDOT: {c.delayNote}
				</p>
			{:else}
				<p class="mt-1 text-[13px] font-semibold" style="color:var(--delays)">
					UDOT hasn't published a delay estimate
				</p>
			{/if}
		{/if}
		{#if c.status === 'UNKNOWN' && station}
			<p class="mt-1 text-[13px] leading-[18px] text-ink-2">
				UDOT weather station: {station.airTemp !== null
					? `${Math.round(station.airTemp)}°F air`
					: 'air —'}{station.surfaceTemp !== null
					? ` · ${Math.round(station.surfaceTemp)}°F pavement`
					: ''}{station.surfaceStatus ? ` · ${station.surfaceStatus}` : ''}
			</p>
		{/if}
		{#if c.lastUpdated}<p class="nums mt-1 text-[12px] text-ink-3">
				Updated {timeAgo(c.lastUpdated, clockStore.now)}
			</p>{/if}
	</div>
	<div class="relative z-10 -mt-1">
		<StarButton
			on={favRoads.has(cfg.id)}
			label={favRoads.has(cfg.id) ? `Remove ${cfg.name} from my roads` : `Add ${cfg.name} to my roads`}
			onclick={() => favRoads.toggle(cfg.id)}
		/>
	</div>
</li>
