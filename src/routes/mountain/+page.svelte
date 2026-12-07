<script lang="ts">
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { clock, timeAgo } from '#lib/app/format.ts';
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { routeHint, snowSentence, type ResortId } from '#lib/shared/routes.ts';
	import { location, km } from '#lib/app/location.svelte.ts';
	import StatusPill from '#lib/components/StatusPill.svelte';
	import StatusInfo from '#lib/components/StatusInfo.svelte';
	import CameraTile from '#lib/components/CameraTile.svelte';
	import { onMount } from 'svelte';
	import type { NwsAlert, SnowStation } from '#lib/shared/types.ts';

	onMount(() => location.start());

	const DAY = 86_400_000;
	const snap = $derived(snapshot.data);

	const RESORTS: {
		id: ResortId;
		name: string;
		lat: number;
		lon: number;
		nws: string;
		snotel: string | null;
		snotelNote?: string;
		parking: 'snowbasin' | 'powder-mountain' | null;
		cameraIds: number[];
		site: string;
	}[] = [
		{
			id: 'snowbasin',
			name: 'Snowbasin',
			lat: 41.2161,
			lon: -111.8569,
			nws: 'snowbasin',
			snotel: null,
			parking: 'snowbasin',
			cameraIds: [179250, 178027],
			site: 'https://www.snowbasin.com'
		},
		{
			id: 'powder-mountain',
			name: 'Powder Mountain',
			lat: 41.3805,
			lon: -111.7838,
			nws: 'powder-mountain',
			snotel: '1300:UT:SNTL',
			parking: 'powder-mountain',
			cameraIds: [179677, 179759],
			site: 'https://www.powdermountain.com'
		},
		{
			id: 'nordic-valley',
			name: 'Nordic Valley',
			lat: 41.3108,
			lon: -111.8595,
			nws: 'nordic-valley',
			snotel: '332:UT:SNTL',
			snotelNote: 'nearest station, on Ben Lomond Peak',
			parking: null,
			cameraIds: [178351],
			site: 'https://www.nordicvalley.ski'
		}
	];

	const alerts = $derived.by(() => {
		const seen = new Map<string, { a: NwsAlert; where: string[] }>();
		for (const w of Object.values(snap?.weather ?? {}))
			for (const a of w.alerts) {
				const e = seen.get(a.id) ?? { a, where: [] };
				e.where.push(w.name);
				seen.set(a.id, e);
			}
		return [...seen.values()];
	});
	const snow = (t: string | null) => (t ? (snap?.snow?.find((s) => s.triplet === t) ?? null) : null);
	const signed = (n: number | null) => (n === null ? '—' : `${n > 0 ? '+' : ''}${n}″`);
	const miles = (r: { lat: number; lon: number }) =>
		location.point ? Math.round(km(location.point, r) * 0.621) : null;
	const BACKCOUNTRY = ['north-ogden-divide', 'powder-mountain', 'snowbasin', 'monte-cristo'];
</script>

<svelte:head><title>Mountain — OV Roads</title></svelte:head>

<h1 class="tight text-[34px] leading-[38px] font-extrabold">Mountain</h1>
<p class="mt-1 text-ink-2">Resorts, snow and backcountry around the valley.</p>

{#snippet snowCard(s: SnowStation, note?: string)}
	<div class="rounded-2xl bg-surface-2 p-4">
		<p class="text-[13px] font-semibold text-ink-2">
			Snow · {s.name} SNOTEL{note ? ` (${note})` : ''} · {s.elevationFt.toLocaleString()} ft
		</p>
		<div class="mt-2 grid grid-cols-3 gap-2">
			<div>
				<p class="nums tight text-[26px] leading-none font-extrabold">{s.depthIn ?? '—'}″</p>
				<p class="mt-1 text-[12px] text-ink-2">depth</p>
			</div>
			<div>
				<p class="nums tight text-[26px] leading-none font-extrabold">{signed(s.depthChange24h)}</p>
				<p class="mt-1 text-[12px] text-ink-2">depth, 24 h</p>
			</div>
			<div>
				<p class="nums tight text-[26px] leading-none font-extrabold">
					{s.tempF === null ? '—' : `${Math.round(s.tempF)}°`}
				</p>
				<p class="mt-1 text-[12px] text-ink-2">air</p>
			</div>
		</div>
		<p class="mt-2 text-[12px] text-ink-3">
			Reading {timeAgo(s.readingAt, clockStore.now)}. Depth change includes settling — it isn't new-snow
			total.
		</p>
	</div>
{/snippet}

{#if !snap}
	<div class="skeleton mt-6 h-64 w-full rounded-3xl" aria-hidden="true"></div>
{:else}
	{#if alerts.length}
		<section class="mt-6 space-y-3" aria-label="Weather alerts">
			{#each alerts as { a, where } (a.id)}
				<details class="rounded-3xl p-5" style="background:var(--caution-bg)">
					<summary class="cursor-pointer text-[17px] font-bold" style="color:var(--caution)">
						{a.event}{a.ends ? ` until ${clock(Date.parse(a.ends))}` : ''}
					</summary>
					{#if a.headline}<p class="mt-2 font-semibold">{a.headline}</p>{/if}
					<p class="mt-2 text-[14px] whitespace-pre-line">{a.description}</p>
					<p class="mt-2 text-[12px] text-ink-2">National Weather Service · {where.join(', ')}</p>
				</details>
			{/each}
		</section>
	{/if}

	<!-- Resorts -->
	{#each RESORTS as r (r.id)}
		{@const hint = routeHint(r.id, snap.corridors)}
		{@const w = snap.weather[r.nws]}
		{@const s = snow(r.snotel)}
		{@const park = snap.parking.find(
			(p) => p.resort === r.parking && clockStore.now - p.updatedAt <= 7 * DAY
		)}
		{@const cams = snap.cameras.filter((c) => r.cameraIds.includes(c.id))}
		{@const mi = miles(r)}
		<section
			class="mt-8 overflow-hidden rounded-[32px] bg-surface shadow-[var(--shadow)]"
			aria-labelledby="r-{r.id}"
		>
			<div class="px-5 pt-5 pb-4 text-white" style="background:var(--band)">
				<div class="flex items-baseline justify-between gap-3">
					<h2 id="r-{r.id}" class="tight text-[26px] font-extrabold">{r.name}</h2>
					{#if mi !== null}<span class="nums text-[14px] font-semibold text-white/80">
							{mi} mi as the crow flies
						</span>{/if}
				</div>
				<p class="mt-1 text-[15px] leading-[21px] text-white/90">{hint.text}</p>
			</div>

			<div class="space-y-5 p-5">
				<!-- Approaches -->
				<ul class="space-y-2.5">
					{#each hint.results as a (a.approach.id)}
						<li class="flex items-center justify-between gap-3">
							<span class="text-[15px] {hint.best.includes(a) ? 'font-bold' : 'text-ink-2'}">
								{a.approach.name}
							</span>
							<StatusPill status={a.worst} />
						</li>
					{/each}
				</ul>

				<!-- Forecast -->
				{#if w?.forecast}
					<div>
						<h3 class="tight text-[17px] font-bold">Forecast</h3>
						<div class="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5">
							{#each w.forecast.periods.slice(0, 6) as p (p.startTime)}
								{@const sn = snowSentence(p.detailedForecast)}
								<div
									class="w-[112px] shrink-0 rounded-2xl p-3 {p.isDaytime ? 'bg-surface-2' : 'bg-ink/[0.07]'}"
								>
									<p class="text-[13px] font-semibold text-ink-2">{p.name.replace(' Night', ' night')}</p>
									<p class="nums tight mt-1 text-[24px] leading-none font-extrabold">
										{p.temperature ?? '—'}°
									</p>
									<p class="mt-1.5 line-clamp-2 text-[13px] leading-[17px]">{p.shortForecast}</p>
									{#if sn}<p class="mt-1 text-[12px] leading-[16px] font-semibold" style="color:var(--brand)">
											{sn}
										</p>{/if}
								</div>
							{/each}
						</div>
						<p class="mt-2 text-[12px] text-ink-3">
							National Weather Service · issued {clock(w.forecast.updated)}
						</p>
					</div>
				{/if}

				{#if s}{@render snowCard(s, r.snotelNote)}{:else}
					<p class="rounded-2xl bg-surface-2 p-4 text-[14px] text-ink-2">
						{r.snotel
							? 'Snow station data loads with the next update.'
							: `No SNOTEL snow station at ${r.name}.`}
					</p>
				{/if}

				<!-- Parking -->
				{#if park}
					{@const old = clockStore.now - park.updatedAt > DAY}
					<div>
						<h3 class="tight flex items-center gap-2 text-[17px] font-bold">
							Parking
							{#if old}<span
									class="rounded-full px-2 py-0.5 text-[12px] font-semibold"
									style="background:var(--unknown-bg);color:var(--unknown)"
								>
									Stale · {timeAgo(park.updatedAt, clockStore.now)}
								</span>{/if}
						</h3>
						{#if park.lots.length}
							<ul class="mt-2 grid grid-cols-2 gap-2">
								{#each park.lots as l (l.name)}
									<li class="rounded-2xl bg-surface-2 px-3 py-2.5">
										<p class="text-[13px] text-ink-2">{l.name}</p>
										<p class="font-bold">{l.status}</p>
									</li>
								{/each}
							</ul>
						{/if}
						{#if park.fillPercent !== null}
							<div
								class="mt-2 h-3 w-full overflow-hidden rounded-full bg-surface-2"
								role="img"
								aria-label="Parking {park.fillPercent}% full"
							>
								<div
									class="h-full rounded-full"
									style="width:{park.fillPercent}%;background:var(--brand)"
								></div>
							</div>
							<p class="mt-1 font-semibold">{park.fillLabel ?? `${park.fillPercent}%`}</p>
						{/if}
						<p class="mt-1 text-[12px] text-ink-3">UDOT Ogden Valley · "Updated {park.updatedText}"</p>
					</div>
				{:else if r.parking === null}
					<p class="text-[14px] text-ink-2">UDOT doesn't publish parking for {r.name}.</p>
				{/if}

				{#if cams.length}
					<div class="grid grid-cols-2 gap-3">
						{#each cams as cam (cam.id)}<CameraTile {cam} />{/each}
					</div>
				{/if}

				<a
					href={r.site}
					rel="noopener"
					target="_blank"
					class="inline-flex h-11 items-center rounded-full bg-surface-2 px-4 text-[14px] font-semibold"
				>
					Lifts, terrain & uphill policy at {r.name} ↗
				</a>
				{#if r.id === 'nordic-valley'}<p class="text-[12px] text-ink-3">
						The last miles through Eden and Liberty (SR-162 / Nordic Valley Road) have no UDOT report.
					</p>{/if}
			</div>
		</section>
	{/each}

	<!-- Backcountry -->
	<section class="mt-10" aria-labelledby="bc">
		<h2 id="bc" class="tight text-[26px] font-extrabold">Backcountry</h2>

		<a
			href="https://utahavalanchecenter.org/forecast/ogden"
			rel="noopener"
			target="_blank"
			class="mt-3 flex items-center justify-between gap-4 rounded-3xl p-5 text-white shadow-[var(--shadow)]"
			style="background:linear-gradient(135deg,#7a1d1d,#c2410c)"
		>
			<span>
				<span class="block text-[19px] font-bold">Avalanche forecast — Ogden mountains</span>
				<span class="mt-1 block text-[14px] leading-[20px] text-white/85">
					Read the Utah Avalanche Center's current danger rating before any backcountry or uphill travel.
				</span>
			</span>
			<span class="text-[22px]" aria-hidden="true">↗</span>
		</a>

		<h3 class="tight mt-6 text-[19px] font-bold">Access roads</h3>
		<ul class="mt-2 divide-y divide-line rounded-3xl bg-surface shadow-[var(--shadow)]">
			{#each BACKCOUNTRY as id (id)}
				{@const c = snap.corridors.find((x) => x.id === id)}
				{#if c}
					<li class="flex items-center justify-between gap-3 px-5 py-3.5">
						<a href="/corridor/{id}" class="min-w-0">
							<p class="font-semibold">{CORRIDOR_BY_ID[id].name}</p>
							<p class="truncate text-[13px] text-ink-2">{c.reason}</p>
						</a>
						<StatusInfo {c} />
					</li>
				{/if}
			{/each}
		</ul>
		<p class="mt-2 text-[12px] text-ink-3">
			Forest Service and county trailhead roads aren't covered by UDOT.
		</p>

		<h3 class="tight mt-6 text-[19px] font-bold">Snowpack</h3>
		{#if snap.snow?.length}
			<ul class="mt-2 divide-y divide-line rounded-3xl bg-surface shadow-[var(--shadow)]">
				{#each snap.snow as st (st.triplet)}
					<li class="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 px-5 py-3.5">
						<span>
							<span class="block font-semibold">{st.name}</span><span class="nums text-[12px] text-ink-3">
								{st.elevationFt.toLocaleString()} ft · {timeAgo(st.readingAt, clockStore.now)}
							</span>
						</span>
						<span class="nums text-right">
							<span class="block text-[19px] font-extrabold">{st.depthIn ?? '—'}″</span><span
								class="text-[11px] text-ink-3"
							>
								depth
							</span>
						</span>
						<span class="nums text-right">
							<span class="block text-[15px] font-semibold">{signed(st.depthChange7d)}</span><span
								class="text-[11px] text-ink-3"
							>
								7 days
							</span>
						</span>
						<span class="nums text-right">
							<span class="block text-[15px] font-semibold">{st.sweIn ?? '—'}″</span><span
								class="text-[11px] text-ink-3"
							>
								SWE
							</span>
						</span>
					</li>
				{/each}
			</ul>
			<p class="mt-2 text-[12px] text-ink-3">NRCS SNOTEL. SWE = water held in the snowpack.</p>
		{:else}
			<p class="mt-2 text-ink-2">Snow station data not loaded yet.</p>
		{/if}

		<details class="mt-6 rounded-3xl bg-surface p-5 shadow-[var(--shadow)]">
			<summary class="cursor-pointer text-[17px] font-bold">Traction law</summary>
			<p class="mt-2 text-[15px]">
				When UDOT activates the traction law, vehicles need 4WD/AWD or snow-rated tires, or chains / traction
				devices. OV Roads shows it as <b style="color:var(--restricted)">Restricted</b>. Exact rules:
				<a
					class="font-semibold underline"
					href="https://ogdenvalley.udot.utah.gov/traction-law/"
					rel="noopener"
					target="_blank"
				>
					UDOT traction law
				</a>.
			</p>
		</details>
	</section>

	{#if snap.notices.length}
		<section class="mt-10" aria-labelledby="notices">
			<h2 id="notices" class="tight text-[22px] font-bold">UDOT notices</h2>
			<ul class="mt-2 space-y-3">
				{#each snap.notices as n (n.id)}
					<li class="rounded-3xl bg-surface p-5 shadow-[var(--shadow)]">
						<p class="whitespace-pre-line">{n.text}</p>
						<p class="mt-2 text-[12px] text-ink-3">
							Posted {clock(n.published)} ·
							<a class="underline" href={n.link} rel="noopener" target="_blank">source</a>
						</p>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
{/if}
