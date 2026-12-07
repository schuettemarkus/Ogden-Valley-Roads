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
			const iso = new Date(p.startTime).toLocaleDateString('en-CA', { timeZone: 'America/Denver' });
			return { ...p, label: wd === today ? 'Today' : wd, snow: nwsSnow.get(iso) ?? null };
		});
	});
	// 15-day snow: NWS quantitative forecast for days 1–7, Open-Meteo model outlook for 8–15.
	const todayIso = $derived(
		new Date(clockStore.now).toLocaleDateString('en-CA', { timeZone: 'America/Denver' })
	);
	const nwsSnow = $derived(new Map((w?.snow7d?.days ?? []).map((d) => [d.date, d.inches])));
	const outlook = $derived(snap.outlook?.find((o) => o.resort === r.id) ?? null);
	const snow15 = $derived.by(() => {
		const base = Date.parse(`${todayIso}T12:00:00Z`);
		return Array.from({ length: 15 }, (_, i) => {
			const date = new Date(base + i * DAY).toISOString().slice(0, 10);
			const model = i >= 7;
			const inches = model
				? (outlook?.days.find((d) => d.date === date)?.snowIn ?? null)
				: (nwsSnow.get(date) ?? null);
			const wd = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', {
				weekday: 'short',
				timeZone: 'UTC'
			});
			return { date, i, model, inches, wd };
		});
	});
	const snowMax = $derived(Math.max(4, ...snow15.map((d) => d.inches ?? 0)));
	const snowTotal = $derived(snow15.reduce((a, d) => a + (d.inches ?? 0), 0));
	const has15 = $derived(snow15.some((d) => d.inches !== null));
	const fmtIn = (n: number) => (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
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
						<span class="nums h-4 text-[11px] font-bold text-[#9cc4ff]">
							{d.snow !== null && d.snow >= 0.5 ? `${fmtIn(d.snow)}″` : ''}
						</span>
						<span class="sr-only">{d.shortForecast}</span>
					</li>
				{/each}
			</ul>
			<p class="mt-1.5 text-[11px] text-white/50">
				Daytime highs and snow · National Weather Service · issued {clock(w!.forecast!.updated)}
			</p>
		</div>
	{/if}

	{#if has15}
		<div>
			<div class="flex items-baseline justify-between gap-3">
				<p class="text-[14px] font-bold">Snow, next 15 days</p>
				<p class="nums text-[13px] font-semibold text-white/75">{fmtIn(snowTotal)}″ total</p>
			</div>
			<div class="mt-2 flex h-24 items-end" aria-hidden="true">
				{#each snow15 as d (d.date)}
					<div
						class="flex h-full min-w-0 flex-1 flex-col items-center justify-end px-[1px]"
						title="{d.wd} {d.date}: {d.inches === null ? 'no data' : `${fmtIn(d.inches)}″`} · {d.model
							? 'Open-Meteo model outlook (low confidence)'
							: 'NWS forecast'}"
					>
						{#if d.inches !== null && d.inches >= 1}<span
								class="nums mb-0.5 text-[10px] font-bold text-white/85"
							>
								{fmtIn(d.inches)}
							</span>{/if}
						<div
							class="w-full rounded-t-[4px] {d.model ? 'hatch' : ''}"
							style="height:{d.inches ? Math.max(3, (d.inches / snowMax) * 78) : 2}px;background:{d.inches
								? d.model
									? ''
									: '#9cc4ff'
								: 'rgb(255 255 255 / 0.18)'}"
						></div>
					</div>
					{#if d.i === 6}<div class="mx-[1px] h-full w-px shrink-0 bg-white/30"></div>{/if}
				{/each}
			</div>
			<div class="mt-1 flex" aria-hidden="true">
				{#each snow15 as d (d.date)}
					<span class="min-w-0 flex-1 text-center text-[10px] text-white/55">{d.wd[0]}</span>
					{#if d.i === 6}<span class="mx-[1px] w-px shrink-0"></span>{/if}
				{/each}
			</div>
			<ul class="sr-only">
				{#each snow15 as d (d.date)}<li>
						{d.wd}
						{d.date}: {d.inches === null ? 'no data' : `${fmtIn(d.inches)} inches`}{d.model
							? ' (model outlook)'
							: ''}
					</li>{/each}
			</ul>
			<p class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/60">
				<span class="flex items-center gap-1.5">
					<span class="size-2.5 rounded-[3px] bg-[#9cc4ff]"></span>Days 1–7 · NWS forecast
				</span>
				<span class="flex items-center gap-1.5">
					<span class="hatch size-2.5 rounded-[3px]"></span>Days 8–15 · Open-Meteo model outlook, low
					confidence
				</span>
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

<style>
	.hatch {
		background: repeating-linear-gradient(135deg, #9cc4ff 0 2px, rgb(156 196 255 / 0.35) 2px 5px) !important;
	}
</style>
