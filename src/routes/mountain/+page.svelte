<script lang="ts">
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { clock, timeAgo } from '#lib/app/format.ts';
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { routeHint, snowSentence } from '#lib/shared/routes.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';
	import StatusPill from '#lib/components/StatusPill.svelte';

	const DAY = 86_400_000;
	const snap = $derived(snapshot.data);
	const points = ['huntsville', 'snowbasin', 'powder-mountain', 'ogden-canyon'];
	const weather = $derived(snap ? points.map((k) => snap.weather[k]).filter(Boolean) : []);
	const alerts = $derived.by(() => {
		const seen = new Map<string, { a: (typeof weather)[number]['alerts'][number]; where: string[] }>();
		for (const w of weather)
			for (const a of w.alerts) {
				const e = seen.get(a.id) ?? { a, where: [] };
				e.where.push(w.name);
				seen.set(a.id, e);
			}
		return [...seen.values()];
	});
	const alertsChecked = $derived(snap?.sources['nws-alerts']?.fetchedAt ?? null);
	// Parking: hidden entirely if the published time is older than 7 days; stale badge after 24 h.
	const parking = $derived((snap?.parking ?? []).filter((p) => clockStore.now - p.updatedAt <= 7 * DAY));
	const hints = $derived(
		snap ? (['snowbasin', 'powder-mountain'] as const).map((r) => routeHint(r, snap.corridors)) : []
	);
	const resortName = { 'powder-mountain': 'Powder Mountain', snowbasin: 'Snowbasin' };
</script>

<svelte:head><title>Mountain — OV Roads</title></svelte:head>

<h1 class="tight text-[32px] leading-[36px] font-bold">Mountain</h1>
<p class="mt-1 text-ink-2">Weather, resort access and parking for the Ogden Valley.</p>

{#if !snap}
	<div class="skeleton mt-6 h-48 w-full rounded-2xl" aria-hidden="true"></div>
{:else}
	<div class="mt-6 grid gap-4 lg:grid-cols-2">
		<!-- Best route -->
		<section class="rounded-2xl border border-line bg-surface p-5 lg:col-span-2">
			<h2 class="text-[13px] font-semibold tracking-wide text-ink-3 uppercase">Best route to the resort</h2>
			<div class="mt-3 grid gap-5 md:grid-cols-2">
				{#each hints as h (h.resort)}
					<div>
						<p class="tight text-[20px] font-semibold">{h.resort}</p>
						<p class="mt-1 text-[17px] leading-[24px]">{h.text}</p>
						<ul class="mt-3 space-y-2">
							{#each h.results as r (r.approach.id)}
								<li class="flex flex-wrap items-center justify-between gap-2 text-[14px]">
									<span class={h.best.includes(r) ? 'font-semibold' : 'text-ink-2'}>{r.approach.name}</span>
									<StatusPill status={r.worst} />
								</li>
							{/each}
						</ul>
					</div>
				{/each}
			</div>
			<p class="mt-4 text-[13px] text-ink-3">
				Based only on the reported status of each road on the way (the worst road decides). A route with any
				road lacking a UDOT report is never recommended. No drive times — UDOT doesn't publish them for these
				roads.
			</p>
		</section>

		<!-- NWS alerts -->
		<section class="rounded-2xl border border-line bg-surface p-5">
			<h2 class="text-[13px] font-semibold tracking-wide text-ink-3 uppercase">Weather alerts</h2>
			{#if alerts.length === 0}
				<p class="mt-3 text-ink-2">
					{alertsChecked
						? 'No active National Weather Service alerts for these locations.'
						: 'Alerts not loaded yet.'}
				</p>
			{:else}
				<ul class="mt-3 space-y-4">
					{#each alerts as { a, where } (a.id)}
						<li>
							<p class="font-semibold" style="color:var(--caution)">{a.event}</p>
							{#if a.headline}<p class="mt-1">{a.headline}</p>{/if}
							<details class="mt-1 text-[14px]">
								<summary class="cursor-pointer text-ink-2">Details</summary>
								<p class="mt-2 whitespace-pre-line">{a.description}</p>
								{#if a.instruction}<p class="mt-2 whitespace-pre-line">{a.instruction}</p>{/if}
							</details>
							<p class="mono mt-1 text-[12px] text-ink-3">
								{where.join(', ')} · sent {clock(a.sent ? Date.parse(a.sent) : null)}{a.ends
									? ` · until ${clock(Date.parse(a.ends))}`
									: ''}
							</p>
						</li>
					{/each}
				</ul>
			{/if}
			<p class="mt-3 text-[12px] text-ink-3">
				National Weather Service · checked {timeAgo(alertsChecked, clockStore.now)}
			</p>
		</section>

		<!-- Parking -->
		<section class="rounded-2xl border border-line bg-surface p-5">
			<h2 class="text-[13px] font-semibold tracking-wide text-ink-3 uppercase">Resort parking</h2>
			{#if parking.length === 0}
				<p class="mt-3 text-ink-2">No current parking status published by UDOT Ogden Valley.</p>
			{/if}
			{#each parking as p (p.resort)}
				{@const old = clockStore.now - p.updatedAt > DAY}
				<div class="mt-4 first-of-type:mt-3">
					<div class="flex flex-wrap items-center gap-2">
						<p class="tight text-[17px] font-semibold">{resortName[p.resort]}</p>
						{#if old}<span
								class="rounded-full px-2 py-0.5 text-[12px] font-semibold"
								style="background:var(--unknown-bg);color:var(--unknown)"
							>
								Stale · {timeAgo(p.updatedAt, clockStore.now)}
							</span>{/if}
					</div>
					{#if p.lots.length}
						<ul class="mt-2 divide-y divide-line">
							{#each p.lots as l (l.name)}
								<li class="flex justify-between py-2 text-[15px]">
									<span>{l.name}</span><span class="font-semibold">{l.status}</span>
								</li>
							{/each}
						</ul>
					{/if}
					{#if p.fillPercent !== null}
						<div
							class="mt-2 h-3 w-full overflow-hidden rounded-full bg-surface-2"
							role="img"
							aria-label="Parking {p.fillPercent}% full{p.fillLabel ? `, ${p.fillLabel}` : ''}"
						>
							<div class="h-full rounded-full bg-ink-2" style="width:{p.fillPercent}%"></div>
						</div>
						<p class="mt-1 text-[15px]">
							<b>{p.fillLabel ?? `${p.fillPercent}%`}</b>{p.fillLabel
								? ` (${p.fillPercent}% on UDOT's gauge)`
								: ''}
						</p>
					{/if}
					<p class="mono mt-1 text-[12px] text-ink-3">As published: "Updated {p.updatedText}"</p>
				</div>
			{/each}
			<p class="mt-3 text-[12px] text-ink-3">
				<a
					class="underline"
					href="https://ogdenvalley.udot.utah.gov/road-information/"
					rel="noopener"
					target="_blank"
				>
					UDOT Ogden Valley
				</a>
				· checked {timeAgo(snap.sources['ov-parking']?.fetchedAt ?? null, clockStore.now)}. Hidden when older
				than 7 days.
			</p>
		</section>

		<!-- Forecasts -->
		{#each weather as w (w.key)}
			<section class="rounded-2xl border border-line bg-surface p-5">
				<h2 class="text-[13px] font-semibold tracking-wide text-ink-3 uppercase">Forecast · {w.name}</h2>
				{#if w.forecast}
					<ul class="mt-2 divide-y divide-line">
						{#each w.forecast.periods.slice(0, 6) as p (p.startTime)}
							{@const snow = snowSentence(p.detailedForecast)}
							<li class="py-2.5">
								<div class="flex items-center justify-between gap-3 text-[15px]">
									<span class="font-semibold">{p.name}</span>
									<span class="text-right text-ink-2">
										{p.shortForecast}
										<span class="mono text-ink">{p.temperature ?? '—'}°</span>{#if p.precipChance}<span
												class="mono"
											>
												· {p.precipChance}%
											</span>{/if}
									</span>
								</div>
								{#if snow}<p class="mt-1 text-[14px] font-semibold">❄ {snow}</p>{/if}
							</li>
						{/each}
					</ul>
					<p class="mt-1 text-[12px] text-ink-3">
						National Weather Service · issued <span class="mono">{clock(w.forecast.updated)}</span>
					</p>
				{:else}
					<p class="mt-3 text-ink-2">Forecast not loaded yet.</p>
				{/if}
			</section>
		{/each}

		<!-- Traction law -->
		<section class="rounded-2xl border border-line bg-surface p-5">
			<h2 class="text-[13px] font-semibold tracking-wide text-ink-3 uppercase">Traction law</h2>
			<p class="mt-3">
				When UDOT puts a canyon under the traction law, vehicles must have adequate traction equipment —
				typically 4WD/AWD or tires rated for snow, or chains / traction devices. OV Roads shows it as
				<span class="font-semibold" style="color:{STATUS_META.RESTRICTED.color}">Restricted</span> whenever UDOT
				reports it.
			</p>
			<p class="mt-2">
				The exact requirements are set by UDOT:
				<a
					class="font-semibold underline"
					href="https://ogdenvalley.udot.utah.gov/traction-law/"
					rel="noopener"
					target="_blank"
				>
					read the official traction-law rules
				</a>.
			</p>
		</section>

		<!-- Notices -->
		<section class="rounded-2xl border border-line bg-surface p-5 lg:col-span-2">
			<h2 class="text-[13px] font-semibold tracking-wide text-ink-3 uppercase">UDOT closure notices</h2>
			{#if snap.notices.length === 0}
				<p class="mt-3 text-ink-2">
					{snap.sources['ov-notices']?.fetchedAt ? 'No closure notices posted.' : 'Notices not loaded yet.'}
				</p>
			{:else}
				<ul class="mt-3 space-y-4">
					{#each snap.notices as n (n.id)}
						<li>
							<p class="whitespace-pre-line">{n.text}</p>
							<p class="mono mt-1 text-[12px] text-ink-3">
								{n.corridorIds
									.map((id) => CORRIDOR_BY_ID[id]?.name)
									.filter(Boolean)
									.join(', ') || 'Ogden Valley'} · posted {clock(n.published)}{n.modified &&
								n.modified !== n.published
									? ` · edited ${clock(n.modified)}`
									: ''} ·
								<a class="underline" href={n.link} rel="noopener" target="_blank">source</a>
							</p>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>
{/if}
