<script lang="ts">
	import { alertsBy, forecastBy, forecastTime, forecastVerb } from '#lib/wx-source.ts';
	import { snow7For } from '#lib/resort-report.ts';
	import { snow, deg } from '#lib/app/units.svelte.ts';
	import WxIcon from '#lib/components/WxIcon.svelte';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { clock, timeAgo } from '#lib/app/format.ts';
	import { AREAS, areaResortIds } from '#lib/regions.ts';
	import { RESORTS } from '#lib/resorts.ts';
	import { inValley, pickTrip, routeHint, snowSentence } from '#lib/shared/routes.ts';
	import { location } from '#lib/app/location.svelte.ts';
	import { etas, trips } from '#lib/app/trip.svelte.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';
	import StatusPill from './StatusPill.svelte';
	import CameraTile from './CameraTile.svelte';
	import type { NwsAlert, Snapshot, SnowStation } from '#lib/shared/types.ts';
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { region } from '#lib/app/region.svelte.ts';

	const DAY = 86_400_000;
	let {
		snap,
		stale = false,
		part = 'all'
	}: { snap: Snapshot; stale?: boolean; part?: 'resorts' | 'rest' | 'all' } = $props();
	// All ski areas, fastest first once we know where you are.
	const eta = $derived(etas.get(location.point));
	$effect(() => etas.ensure(location.point));
	const inArea = $derived(areaResortIds(region.current.area));
	const ordered = $derived(
		RESORTS.filter((r) => inArea.has(r.id))
			.map((r, i) => ({ r, i, e: eta?.resorts?.[r.id] ?? null }))
			.sort((a, b) => (a.e?.minutes ?? Infinity) - (b.e?.minutes ?? Infinity) || a.i - b.i)
	);
	let showAllResorts = $state(false);
	const shownResorts = $derived(showAllResorts ? ordered : ordered.slice(0, 5));
	const alerts = $derived.by(() => {
		const seen = new Map<string, { a: NwsAlert; where: string[]; by: string }>();
		// Alerts for this region's forecast points and roads only.
		const R = region.current;
		const keys = new Set([
			R.weather,
			...R.storm,
			...R.corridorIds.map((id) => CORRIDOR_BY_ID[id]?.nwsPoint).filter(Boolean)
		]);
		for (const w of Object.values(snap?.weather ?? {}).filter((w) => keys.has(w.key)))
			for (const a of w.alerts) {
				const e = seen.get(a.id) ?? { a, where: [], by: alertsBy(w) };
				e.where.push(w.name);
				seen.set(a.id, e);
			}
		return [...seen.values()];
	});
	const snowBy = $derived(new Map((snap?.snow ?? []).map((s) => [s.triplet, s])));
	// Show snowfall only: a depth gain. Settling (negative change) reads as 0″.
	const gain = (n: number | null) => (n === null ? '—' : `${snow(Math.max(0, n))}`);
	let open = $state<Record<string, boolean>>({});
	$effect(() => {
		for (const r of RESORTS) if (r.valley && open[r.id]) trips.ensure(location.point, r.id);
	});
</script>

{#if part === 'resorts'}
	{#if alerts.length}
		<section class="mt-6 space-y-3" aria-label="Weather alerts">
			{#each alerts as { a, where, by } (a.id)}
				<details class="rounded-3xl p-5" style="background:var(--caution-bg)">
					<summary class="cursor-pointer text-[17px] font-bold" style="color:var(--caution)">
						{a.event}{a.ends ? ` until ${clock(Date.parse(a.ends))}` : ''}
					</summary>
					{#if a.headline}<p class="mt-2 font-semibold">{a.headline}</p>{/if}
					<p class="mt-2 text-[14px] whitespace-pre-line">{a.description}</p>
					<p class="mt-2 text-[12px] text-ink-2">{by} · {where.join(', ')}</p>
				</details>
			{/each}
		</section>
	{/if}

	<!-- Resorts (collapsible) -->
	<section id="resorts" class="mt-10 scroll-mt-20" aria-labelledby="resorts-h">
		<h2 id="resorts-h" class="tight text-[22px] font-bold">Resorts</h2>
		<div class="mt-3 space-y-3">
			{#each shownResorts as { r, e } (r.id)}
				{@const trip = trips.get(location.point, r.id)}
				{@const hint = routeHint(r.id, snap.corridors, {
					inValley: inValley(location.point),
					fastest: trip?.fastest
				})}
				{@const pick = pickTrip(hint, trip?.times ?? null)}
				{@const w = snap.weather[r.nws]}
				{@const s = r.snotel ? snowBy.get(r.snotel) : undefined}
				{@const park = snap.parking.find(
					(p) => p.resort === r.parking && clockStore.now - p.updatedAt <= 7 * DAY
				)}
				{@const cams = snap.cameras.filter((c) => r.cameraKeys.includes(c.key))}
				{@const now = w?.forecast?.periods[0]}
				{@const t = (pick && trip?.times?.[pick.approach.id]) || e}
				{@const s7r = snow7For(snap, r.id)}
				{@const s7 = s7r ? Math.round(s7r.inches) : null}
				<div class="overflow-hidden rounded-[28px] card">
					<button
						class="relative block w-full px-5 py-4 text-left text-white"
						style="background:var(--band)"
						aria-expanded={!!open[r.id]}
						aria-controls="body-{r.id}"
						onclick={() => (open[r.id] = !open[r.id])}
					>
						<span class="flex items-center justify-between gap-3">
							<span class="min-w-0">
								<span class="block text-[12px] font-semibold text-white/65">{r.area}</span><span
									class="tight block text-[24px] leading-[28px] font-extrabold"
								>
									{r.name}
								</span>
							</span>
							<svg
								viewBox="0 0 24 24"
								class="size-6 shrink-0 transition-transform duration-200 {open[r.id] ? 'rotate-180' : ''}"
								fill="none"
								stroke="currentColor"
								stroke-width="2.4"
								stroke-linecap="round"
								aria-hidden="true"
							>
								<path d="m6 9 6 6 6-6" />
							</svg>
						</span>
						<span
							class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] font-semibold text-white/90"
						>
							{#if pick}
								<span class="flex items-center gap-1.5">
									<span
										class="size-2.5 rounded-full"
										style="background:var(--{pick.worst.toLowerCase()}-on-img)"
									></span>
									{STATUS_META[pick.worst].word} via {pick.approach.name}
								</span>
							{:else}<span>No fully reported route</span>{/if}
							{#if t}<span class="nums">
									{t.minutes >= 120
										? `${Math.floor(t.minutes / 60)} h ${t.minutes % 60} min`
										: `${t.minutes} min`}
								</span>{/if}
							{#if now}<span class="nums flex items-center gap-1">
									<WxIcon text={now.shortForecast} night={!now.isDaytime} size={20} />{deg(now.temperature)}
								</span>{/if}
							{#if s7 !== null}<span class="nums">❄ {snow(s7)} next 7 days</span>{/if}
							{#if s && s.depthIn !== null}<span class="nums">{snow(s.depthIn)} base</span>{/if}
						</span>
					</button>

					{#if open[r.id]}
						<div id="body-{r.id}" class="space-y-5 p-5">
							<p class="text-[15px]">{hint.text}</p>
							<ul class="space-y-2.5">
								{#each hint.results as a (a.approach.id)}
									{@const at = trip?.times?.[a.approach.id]}
									<li class="flex items-center justify-between gap-3">
										<span class="text-[15px] {a === pick ? 'font-bold' : 'text-ink-2'}">
											{a.approach.name}
										</span>
										<span class="flex items-center gap-2">
											{#if at && a.worst !== 'CLOSED'}<span class="nums text-[14px] font-semibold">
													{at.minutes} min
												</span>{/if}
											<StatusPill status={a.worst} />
										</span>
									</li>
								{/each}
							</ul>
							{#if location.point && trip?.state === 'ok'}
								<p class="text-[12px] text-ink-3">
									Typical no-traffic times from {location.exact ? 'your location' : location.label} (OpenStreetMap
									routing); they don't reflect closures or conditions.
								</p>
							{/if}

							{#if w?.forecast}
								<div>
									<h3 class="tight text-[17px] font-bold">Forecast</h3>
									<div class="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5">
										{#each w.forecast.periods.slice(0, 6) as p (p.startTime)}
											{@const sn = snowSentence(p.detailedForecast)}
											<div
												class="w-[112px] shrink-0 rounded-2xl p-3 {p.isDaytime
													? 'bg-surface-2'
													: 'bg-ink/[0.07]'}"
											>
												<p class="text-[13px] font-semibold text-ink-2">
													{p.name.replace(' Night', ' night')}
												</p>
												<p class="nums tight mt-1 text-[24px] leading-none font-extrabold">
													{deg(p.temperature)}
												</p>
												<p class="mt-2"><WxIcon text={p.shortForecast} night={!p.isDaytime} size={32} /></p>
												{#if sn}<p
														class="mt-1 text-[12px] leading-[16px] font-semibold"
														style="color:var(--brand)"
													>
														{sn}
													</p>{/if}
											</div>
										{/each}
									</div>
									<p class="mt-2 text-[12px] text-ink-3">
										{forecastBy(w)} · {forecastVerb(w)}
										{clock(forecastTime(w))}
									</p>
								</div>
							{/if}

							{#if s && s.depthIn !== null}
								<div class="rounded-2xl bg-surface-2 p-4">
									<p class="text-[13px] font-semibold text-ink-2">
										Snow · {s.name} SNOTEL{r.snotelNote ? ` (${r.snotelNote})` : ''}
									</p>
									<div class="mt-2 grid grid-cols-3 gap-2">
										<div>
											<p class="nums tight text-[26px] leading-none font-extrabold">{snow(s.depthIn)}</p>
											<p class="mt-1 text-[12px] text-ink-2">depth</p>
										</div>
										<div>
											<p class="nums tight text-[26px] leading-none font-extrabold">
												{gain(s.depthChange24h)}
											</p>
											<p class="mt-1 text-[12px] text-ink-2">new, 24 h</p>
										</div>
										<div>
											<p class="nums tight text-[26px] leading-none font-extrabold">
												{s.tempF === null ? '—' : `${deg(s.tempF)}`}
											</p>
											<p class="mt-1 text-[12px] text-ink-2">air</p>
										</div>
									</div>
									<p class="mt-2 text-[12px] text-ink-3">
										Reading {timeAgo(s.readingAt, clockStore.now)} · {s.elevationFt.toLocaleString()} ft
									</p>
								</div>
							{/if}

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
								Lifts, terrain & uphill policy ↗
							</a>
							{#if r.id === 'nordic-valley'}
								<p class="text-[12px] text-ink-3">
									The last miles through Eden and Liberty (SR-162 / Nordic Valley Road) have no UDOT report.
								</p>
							{/if}
						</div>
					{/if}
				</div>
			{/each}
		</div>
		{#if ordered.length > 5}
			<button
				class="chip mt-3 h-11 w-full rounded-2xl text-[14px] font-semibold"
				onclick={() => (showAllResorts = !showAllResorts)}
			>
				{showAllResorts
					? 'Show fewer'
					: `Show all ${ordered.length} ${AREAS[region.current.area].name} ski areas`}
			</button>
		{/if}
	</section>
{/if}

{#if part === 'rest' || part === 'all'}
	{#if alerts.length}
		<section class="mt-10 space-y-3" aria-label="Weather alerts">
			{#each alerts as { a, where, by } (a.id)}
				<details class="rounded-3xl p-5" style="background:var(--caution-bg)">
					<summary class="cursor-pointer text-[17px] font-bold" style="color:var(--caution)">
						{a.event}{a.ends ? ` until ${clock(Date.parse(a.ends))}` : ''}
					</summary>
					{#if a.headline}<p class="mt-2 font-semibold">{a.headline}</p>{/if}
					<p class="mt-2 text-[14px] whitespace-pre-line">{a.description}</p>
					<p class="mt-2 text-[12px] text-ink-2">{by} · {where.join(', ')}</p>
				</details>
			{/each}
		</section>
	{/if}

	<details class="mt-8 rounded-3xl card p-5">
		<summary class="cursor-pointer text-[17px] font-bold">Traction law</summary>
		<p class="mt-2 text-[15px]">
			When UDOT activates the traction law, vehicles need 4WD/AWD or snow-rated tires, or chains / traction
			devices. UT Roads shows it as <b style="color:var(--restricted)">Restricted</b>. Exact rules:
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

	{#if region.id === 'ogden-valley' && snap.notices.length}
		<section class="mt-8" aria-labelledby="notices">
			<h2 id="notices" class="tight text-[22px] font-bold">UDOT notices</h2>
			<ul class="mt-2 space-y-3">
				{#each snap.notices as n (n.id)}
					<li class="rounded-3xl card p-5">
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
