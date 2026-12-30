<script lang="ts">
	import { snow as fmtSnow } from '#lib/app/units.svelte.ts';
	// Top-bar conditions for the selected region: new snow in the last 24 h (largest
	// SNOTEL depth gain; settling reads as 0″), the storm watch (NWS forecast snow,
	// next 7 days), then avalanche danger (UAC).
	import type { Snapshot } from '#lib/shared/types.ts';
	import { AREAS, type Region } from '#lib/regions.ts';
	import { RESORT_BY_ID } from '#lib/resorts.ts';
	import { snow7For } from '#lib/resort-report.ts';

	let { snap, region }: { snap: Snapshot; region: Region } = $props();

	const avy = $derived(snap.avalanche?.find((z) => z.name === region.avalanche) ?? null);
	const snow = $derived(
		(snap.snow ?? [])
			.filter((s) => region.snotel.includes(s.triplet) && s.depthChange24h !== null)
			.sort((a, b) => (b.depthChange24h ?? 0) - (a.depthChange24h ?? 0))[0] ?? null
	);
	// No SNOTEL here (BC): the largest resort-reported 24 h snowfall instead.
	const reported = $derived(
		snow
			? null
			: ((snap.resortReports ?? [])
					.filter((r) => region.resortIds.includes(r.resort) && r.new24In !== null)
					.sort((a, b) => (b.new24In ?? 0) - (a.new24In ?? 0))[0] ?? null)
	);
	const inches = $derived(snow ? Math.max(0, snow.depthChange24h ?? 0) : reported ? reported.new24In : null);
	// Storm watch: the most NWS forecast snow over 7 days among the region's ski areas.
	const storm = $derived.by(() => {
		const pts = region.storm.map((k) => snap.weather[k]).filter((w) => w?.snow7d);
		if (!pts.length) {
			// No point forecasts yet: the Open-Meteo model outlook for the region's ski areas.
			const o = region.resortIds
				.map((id) => ({ id, s: snow7For(snap, id) }))
				.filter((x) => x.s)
				.sort((a, b) => b.s!.inches - a.s!.inches)[0];
			return o
				? { name: RESORT_BY_ID[o.id].name, inches: Math.round(o.s!.inches), src: 'Open-Meteo model' }
				: null;
		}
		const top = pts.sort((a, b) => b!.snow7d!.inches - a!.snow7d!.inches)[0]!;
		return { name: top.name, inches: Math.round(top.snow7d!.inches), src: top.provider?.forecast ?? 'NWS' };
	});
	const avyText = $derived(
		avy && avy.level >= 0 ? `${avy.danger}, level ${avy.level} of 5` : avy ? 'no rating' : 'unavailable'
	);
</script>

<span
	class="nav-chip"
	title={snow
		? `New snow, last 24 h: ${fmtSnow(inches)} at ${snow.name} SNOTEL${snow.depthIn != null ? ` · ${fmtSnow(snow.depthIn)} base` : ''}`
		: reported
			? `New snow, last 24 h: ${fmtSnow(inches)} reported by ${RESORT_BY_ID[reported.resort]?.name ?? reported.resort}`
			: 'New snow, last 24 h · NRCS SNOTEL'}
	aria-label="New snow in the last 24 hours: {inches === null ? 'unavailable' : `${inches} inches`}"
>
	<span class="text-ink-3">
		<span class="max-sm:hidden">New 24 h</span><span class="sm:hidden">24h</span>
	</span>
	<b class="nums" style={inches ? 'color:var(--brand)' : ''}>
		{inches === null ? '—' : `${fmtSnow(inches)}`}
	</b>
</span>

<span
	class="nav-chip"
	title={storm
		? `Storm watch: ${fmtSnow(storm.inches)} forecast over the next 7 days at ${storm.name} · ${storm.src}`
		: 'Storm watch · NWS'}
	aria-label="Snow forecast, next 7 days: {storm ? `${storm.inches} inches` : 'unavailable'}"
>
	<span class="text-ink-3"><span class="max-sm:hidden">Next 7 d</span><span class="sm:hidden">7d</span></span>
	<b class="nums" style={storm && storm.inches >= 1 ? 'color:var(--brand)' : ''}>
		{#if storm}{#if storm.inches >= 1}<span class="max-sm:hidden">❄ </span>{/if}{fmtSnow(
				storm.inches
			)}{:else}—{/if}
	</b>
</span>

<a
	href={avy?.link ?? region.avalancheUrl}
	data-plain
	target="_blank"
	rel="noopener"
	class="nav-chip"
	title="Avalanche danger, {region.avalanche}: {avyText} · {AREAS[region.area].avalancheCenter}"
	aria-label="Avalanche danger: {avyText} ({AREAS[region.area].avalancheCenter})"
>
	<span class="text-ink-3">
		<span class="max-sm:hidden">Avalanche</span><span class="sm:hidden">Avy</span>
	</span>
	{#if avy && avy.level >= 0}
		<span
			class="nums flex size-[18px] items-center justify-center rounded-[5px] text-[11px] font-extrabold"
			style="background:{avy.color ?? 'var(--unknown)'};color:{avy.level >= 4 ? '#fff' : '#111'}"
		>
			{avy.level}
		</span><b class="capitalize max-md:hidden">{avy.danger}</b>
	{:else}<b>—</b>{/if}
</a>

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
	@media (max-width: 639px) {
		.nav-chip {
			padding: 0 4px;
			gap: 3px;
		}
	}
	a.nav-chip:hover {
		background: color-mix(in srgb, var(--color-ink) 5%, transparent);
	}
</style>
