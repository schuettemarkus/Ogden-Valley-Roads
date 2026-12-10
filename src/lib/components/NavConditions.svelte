<script lang="ts">
	// Top-bar conditions for the selected region: avalanche danger (UAC) and new
	// snow in the last 24 h (largest SNOTEL depth gain; settling reads as 0″).
	import type { Snapshot } from '#lib/shared/types.ts';
	import type { Region } from '#lib/regions.ts';

	let { snap, region }: { snap: Snapshot; region: Region } = $props();

	const avy = $derived(snap.avalanche?.find((z) => z.name === region.avalanche) ?? null);
	const snow = $derived(
		(snap.snow ?? [])
			.filter((s) => region.snotel.includes(s.triplet) && s.depthChange24h !== null)
			.sort((a, b) => (b.depthChange24h ?? 0) - (a.depthChange24h ?? 0))[0] ?? null
	);
	const inches = $derived(snow ? Math.max(0, snow.depthChange24h ?? 0) : null);
	const avyText = $derived(
		avy && avy.level >= 0 ? `${avy.danger}, level ${avy.level} of 5` : avy ? 'no rating' : 'unavailable'
	);
</script>

<a
	href={avy?.link ?? region.avalancheUrl}
	target="_blank"
	rel="noopener"
	class="nav-chip"
	title="Avalanche danger, {region.avalanche}: {avyText} · Utah Avalanche Center"
	aria-label="Avalanche danger: {avyText} (Utah Avalanche Center)"
>
	<span class="text-ink-3 max-sm:hidden">Avalanche</span>
	{#if avy && avy.level >= 0}
		<span
			class="nums flex size-[18px] items-center justify-center rounded-[5px] text-[11px] font-extrabold"
			style="background:{avy.color ?? 'var(--unknown)'};color:{avy.level >= 4 ? '#fff' : '#111'}"
		>
			{avy.level}
		</span><b class="capitalize max-md:hidden">{avy.danger}</b>
	{:else}<b>—</b>{/if}
</a>
<span
	class="nav-chip"
	title={snow
		? `New snow, last 24 h: ${inches}″ at ${snow.name} SNOTEL${snow.depthIn != null ? ` · ${snow.depthIn}″ base` : ''}`
		: 'New snow, last 24 h · NRCS SNOTEL'}
	aria-label="New snow in the last 24 hours: {inches === null ? 'unavailable' : `${inches} inches`}"
>
	<span class="text-ink-3 max-sm:hidden">New 24 h</span>
	<span class="sm:hidden" aria-hidden="true" style="color:var(--brand)">❄</span>
	<b class="nums" style={inches ? 'color:var(--brand)' : ''}>{inches === null ? '—' : `${inches}″`}</b>
</span>

<style>
	.nav-chip {
		display: inline-flex;
		height: 30px;
		flex-shrink: 0;
		align-items: center;
		gap: 5px;
		white-space: nowrap;
		border-radius: 999px;
		padding: 0 9px;
		font-size: 13px;
	}
	@media (max-width: 380px) {
		.nav-chip {
			padding: 0 5px;
			gap: 3px;
		}
	}
	a.nav-chip:hover {
		background: color-mix(in srgb, var(--ink) 5%, transparent);
	}
</style>
