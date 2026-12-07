<script lang="ts">
	// Compact "today" tiles for the top bar: avalanche, new snow, weather, storm
	// watch — for the selected region, all from fetched data.
	import type { Snapshot } from '#lib/shared/types.ts';
	import type { Region } from '#lib/regions.ts';

	let { snap, region }: { snap: Snapshot; region: Region } = $props();

	const avy = $derived(snap.avalanche?.find((z) => z.name === region.avalanche) ?? null);
	// Largest 24 h depth gain among the region's stations (settling reads as 0″).
	const snow = $derived(
		(snap.snow ?? [])
			.filter((s) => region.snotel.includes(s.triplet) && s.depthChange24h !== null)
			.sort((a, b) => (b.depthChange24h ?? 0) - (a.depthChange24h ?? 0))[0] ?? null
	);
	const wx = $derived(snap.weather[region.weather]?.forecast?.periods[0] ?? null);
	const storm = $derived.by(() => {
		const pts = region.storm.map((k) => snap.weather[k]).filter((w) => w?.snow7d);
		if (!pts.length) return null;
		const top = pts.sort((a, b) => b!.snow7d!.inches - a!.snow7d!.inches)[0]!;
		return { name: top.name, inches: Math.round(top.snow7d!.inches) };
	});
	const alerts = $derived(
		new Set([region.weather, ...region.storm].flatMap((k) => snap.weather[k]?.alerts.map((a) => a.id) ?? []))
			.size
	);
</script>

<ul class="grid grid-cols-[1.25fr_1fr_1fr_1fr] gap-1.5 lg:max-w-2xl" aria-label="Today in {region.name}">
	<li>
		<a
			href={avy?.link ?? region.avalancheUrl}
			target="_blank"
			rel="noopener"
			class="tile"
			style={avy && avy.level >= 0
				? `box-shadow: inset 3px 0 0 ${avy.color ?? 'var(--unknown)'}, inset 0 0 0 1px var(--border)`
				: ''}
			title="Avalanche danger · Utah Avalanche Center ({region.avalanche})"
		>
			<span class="lbl">Avalanche</span>
			<span class="val capitalize">{avy && avy.level >= 0 ? avy.danger : avy ? 'No rating' : '—'}</span>
			<span class="sub">{avy && avy.level >= 0 ? `Level ${avy.level} of 5` : 'UAC ↗'}</span>
		</a>
	</li>
	<li class="tile" title={snow ? `${snow.name} SNOTEL` : 'NRCS SNOTEL'}>
		<span class="lbl">New 24 h</span>
		<span class="val nums">{snow ? `${Math.max(0, snow.depthChange24h ?? 0)}″` : '—'}</span>
		<span class="sub nums">{snow?.depthIn != null ? `${snow.depthIn}″ base` : 'SNOTEL'}</span>
	</li>
	<li class="tile" title={wx ? `${wx.name} · ${region.weatherName} · ${wx.shortForecast}` : 'NWS'}>
		<span class="lbl">{region.weatherName}</span>
		<span class="val nums">{wx ? `${wx.temperature}°` : '—'}</span>
		<span class="sub">{wx?.shortForecast ?? 'NWS'}</span>
	</li>
	<li
		class="tile"
		title={storm ? `${storm.inches}″ forecast over 7 days at ${storm.name} · NWS` : 'NWS 7-day snowfall'}
	>
		<span class="lbl">Next 7 days</span>
		<span class="val nums" style={storm && storm.inches >= 1 ? 'color:var(--brand)' : ''}>
			{storm ? (storm.inches >= 1 ? `❄ ${storm.inches}″` : 'No storm') : '—'}
		</span>
		<span class="sub" style={alerts ? 'color:var(--caution);font-weight:700' : ''}>
			{alerts ? `${alerts} NWS alert${alerts === 1 ? '' : 's'}` : storm ? storm.name : 'NWS'}
		</span>
	</li>
</ul>

<style>
	.tile {
		display: flex;
		min-width: 0;
		height: 100%;
		flex-direction: column;
		gap: 2px;
		border-radius: 14px;
		padding: 6px 7px;
		background: color-mix(in oklab, var(--surface) 70%, transparent);
		box-shadow: inset 0 0 0 1px var(--border);
	}
	.lbl,
	.sub {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.sub {
		font-size: 11px;
		line-height: 14px;
		color: var(--text-3);
	}
	.lbl {
		font-size: 11px;
		line-height: 14px;
		font-weight: 600;
		color: var(--text-3);
	}
	.val {
		font-size: 15px;
		line-height: 20px;
		font-weight: 800;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
