<script lang="ts">
	// Resort facts shown when a ski area is expanded in "Heading to".
	import type { Resort } from '#lib/resorts.ts';
	import type { Snapshot } from '#lib/shared/types.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { clock, timeAgo } from '#lib/app/format.ts';
	import CameraTile from './CameraTile.svelte';
	import WxIcon from './WxIcon.svelte';

	let { r, snap }: { r: Resort; snap: Snapshot } = $props();
	const DAY = 86_400_000;
	const w = $derived(snap.weather[r.nws]);
	const s = $derived(r.snotel ? snap.snow?.find((x) => x.triplet === r.snotel) : undefined);
	const park = $derived(
		snap.parking.find((p) => p.resort === r.parking && clockStore.now - p.updatedAt <= 7 * DAY)
	);
	const cams = $derived(snap.cameras.filter((c) => r.cameraIds.includes(c.id)));
	// One tile per day: the daytime period, with its high.
	const days = $derived.by(() => {
		const ps = (w?.forecast?.periods ?? []).filter((p) => p.isDaytime).slice(0, 7);
		const today = new Date().toLocaleDateString('en-US', { weekday: 'short', timeZone: 'America/Denver' });
		return ps.map((p) => {
			const wd = new Date(p.startTime).toLocaleDateString('en-US', {
				weekday: 'short',
				timeZone: 'America/Denver'
			});
			return { ...p, label: wd === today ? 'Today' : wd };
		});
	});
	const gain = (n: number | null) => (n === null ? '—' : `${Math.max(0, n)}″`);
</script>

<div class="space-y-4">
	<!-- Snow -->
	<div class="grid grid-cols-3 gap-2">
		<div class="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
			<p class="text-[12px] font-semibold text-white/65">Snow, 7 d</p>
			<p class="nums tight mt-1 text-[24px] leading-none font-extrabold">
				{w?.snow7d ? `${Math.round(w.snow7d.inches)}″` : '—'}
			</p>
			<p class="mt-1 text-[11px] text-white/55">NWS forecast</p>
		</div>
		<div class="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
			<p class="text-[12px] font-semibold text-white/65">New, 24 h</p>
			<p class="nums tight mt-1 text-[24px] leading-none font-extrabold">
				{s ? gain(s.depthChange24h) : '—'}
			</p>
			<p class="mt-1 text-[11px] text-white/55">SNOTEL</p>
		</div>
		<div class="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
			<p class="text-[12px] font-semibold text-white/65">Base</p>
			<p class="nums tight mt-1 text-[24px] leading-none font-extrabold">
				{s?.depthIn != null ? `${s.depthIn}″` : '—'}
			</p>
			<p class="mt-1 truncate text-[11px] text-white/55">{s ? `${s.name}` : 'no station'}</p>
		</div>
	</div>

	{#if days.length}
		<div>
			<ul class="grid grid-cols-7 gap-1" aria-label="7-day forecast">
				{#each days as d (d.startTime)}
					<li
						class="flex flex-col items-center gap-1 rounded-2xl bg-white/10 px-0.5 py-2 ring-1 ring-white/15"
						title="{d.name}: {d.shortForecast}"
					>
						<span class="text-[11px] font-semibold text-white/65">{d.label}</span>
						<WxIcon text={d.shortForecast} size={26} />
						<span class="nums text-[15px] font-extrabold">{d.temperature ?? '—'}°</span>
						<span class="sr-only">{d.shortForecast}</span>
					</li>
				{/each}
			</ul>
			<p class="mt-1.5 text-[11px] text-white/50">
				Daytime highs · National Weather Service · issued {clock(w!.forecast!.updated)}
			</p>
		</div>
	{/if}

	{#if park}
		<div>
			<p class="flex items-center gap-2 text-[14px] font-bold">
				Parking
				{#if clockStore.now - park.updatedAt > DAY}<span
						class="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold"
					>
						Stale · {timeAgo(park.updatedAt, clockStore.now)}
					</span>{/if}
			</p>
			{#if park.lots.length}
				<ul class="mt-2 grid grid-cols-3 gap-2">
					{#each park.lots as l (l.name)}
						<li class="rounded-2xl bg-white/10 px-3 py-2 ring-1 ring-white/15">
							<p class="truncate text-[11px] text-white/65">{l.name}</p>
							<p class="text-[14px] font-bold">{l.status}</p>
						</li>
					{/each}
				</ul>
			{/if}
			{#if park.fillPercent !== null}
				<div
					class="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/15"
					role="img"
					aria-label="Parking {park.fillPercent}% full"
				>
					<div class="h-full rounded-full bg-white" style="width:{park.fillPercent}%"></div>
				</div>
				<p class="mt-1 text-[14px] font-semibold">{park.fillLabel ?? `${park.fillPercent}%`}</p>
			{/if}
			<p class="mt-1 text-[11px] text-white/50">UDOT Ogden Valley · "Updated {park.updatedText}"</p>
		</div>
	{/if}

	{#if cams.length}
		<div class="grid grid-cols-2 gap-2.5 [&_figcaption]:text-white/80">
			{#each cams as cam (cam.id)}<CameraTile {cam} />{/each}
		</div>
	{/if}

	<a
		href={r.site}
		rel="noopener"
		target="_blank"
		class="inline-flex h-10 items-center rounded-full bg-white/12 px-4 text-[13px] font-semibold ring-1 ring-white/20"
	>
		Lifts, terrain & uphill policy ↗
	</a>
</div>
