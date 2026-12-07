<script lang="ts">
	// The navbar's second line: road summary, avalanche, new snow, weather and
	// 7-day snow for the selected region, as one row of compact chips.
	import type { Snapshot } from '#lib/shared/types.ts';
	import type { Region } from '#lib/regions.ts';

	let { snap, region, headline, tone }: { snap: Snapshot; region: Region; headline: string; tone: string } =
		$props();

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

<ul
	class="no-scrollbar -mr-4 flex gap-1.5 overflow-x-auto pr-4 text-[13px] lg:mr-0 lg:pr-0"
	aria-label="Today in {region.name}"
>
	{#if headline}
		<li class="chip font-semibold" title="Roads in {region.name}">
			<span class="size-2 shrink-0 rounded-full" style="background:{tone}"></span>{headline}
		</li>
	{/if}
	<li>
		<a
			href={avy?.link ?? region.avalancheUrl}
			target="_blank"
			rel="noopener"
			class="chip"
			title="Avalanche danger, {region.avalanche} · Utah Avalanche Center"
		>
			<span class="text-ink-3">Avalanche</span>
			{#if avy && avy.level >= 0}
				<span
					class="nums flex size-[18px] items-center justify-center rounded-[5px] text-[11px] font-extrabold"
					style="background:{avy.color ?? 'var(--unknown)'};color:{avy.level >= 4 ? '#fff' : '#111'}"
				>
					{avy.level}
				</span><b class="capitalize">{avy.danger}</b>
			{:else}<b>{avy ? 'No rating' : '—'}</b>{/if}
		</a>
	</li>
	<li class="chip" title={snow ? `${snow.name} SNOTEL` : 'NRCS SNOTEL'}>
		<span class="text-ink-3">New 24 h</span>
		<b class="nums">{snow ? `${Math.max(0, snow.depthChange24h ?? 0)}″` : '—'}</b>
		{#if snow?.depthIn != null}<span class="nums text-ink-3">· {snow.depthIn}″ base</span>{/if}
	</li>
	<li class="chip" title={wx ? `${wx.name} · ${region.weatherName} · NWS` : 'NWS'}>
		<span class="text-ink-3">{region.weatherName}</span>
		<b class="nums">{wx ? `${wx.temperature}°` : '—'}</b>
		{#if wx}<span>{wx.shortForecast}</span>{/if}
	</li>
	<li class="chip" title={storm ? `${storm.inches}″ forecast over 7 days at ${storm.name} · NWS` : 'NWS'}>
		<span class="text-ink-3">Next 7 d</span>
		<b class="nums" style={storm && storm.inches >= 1 ? 'color:var(--brand)' : ''}>
			{storm ? (storm.inches >= 1 ? `❄ ${storm.inches}″` : 'No storm') : '—'}
		</b>
		{#if alerts}<span class="font-bold" style="color:var(--caution)">
				· {alerts} NWS alert{alerts === 1 ? '' : 's'}
			</span>{/if}
	</li>
</ul>

<style>
	ul :global(.chip) {
		display: flex;
		height: 30px;
		flex-shrink: 0;
		align-items: center;
		gap: 6px;
		white-space: nowrap;
		border-radius: 999px;
		padding: 0 11px;
	}
</style>
