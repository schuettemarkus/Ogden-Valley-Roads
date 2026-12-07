<script lang="ts">
	import { page } from '$app/state';
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { clock, dateOnly, eventTypeLabel, timeAgo } from '#lib/app/format.ts';
	import { freshness } from '#lib/shared/freshness.ts';
	import { isActive } from '#lib/shared/status.ts';
	import { SOURCE_LABELS } from '#lib/shared/types.ts';
	import StatusPill from '#lib/components/StatusPill.svelte';

	const cfg = $derived(CORRIDOR_BY_ID[page.params.id ?? '']);
	const snap = $derived(snapshot.data);
	const c = $derived(snap?.corridors.find((x) => x.id === cfg?.id));
	const stale = $derived(freshness(snap, clockStore.now) === 'unavailable');
	const events = $derived(
		snap?.events.filter((e) => e.corridorId === cfg?.id && isActive(e, clockStore.now)) ?? []
	);
	const cams = $derived(snap?.cameras.filter((x) => x.corridorId === cfg?.id) ?? []);
	const signs = $derived(snap?.signs.filter((x) => x.corridorId === cfg?.id && x.messages.length) ?? []);
	const stations = $derived(snap?.stations.filter((x) => x.corridorId === cfg?.id) ?? []);
	const outlook = $derived(snap?.drivingForecasts.filter((x) => x.corridorId === cfg?.id) ?? []);
	const notices = $derived(snap?.notices.filter((n) => cfg && n.corridorIds.includes(cfg.id)) ?? []);
	const nws = $derived(cfg && snap ? snap.weather[cfg.nwsPoint] : undefined);

	// Camera images: reload every 60 s while visible.
	let camTick = $state(Date.now());
	$effect(() => {
		const t = setInterval(() => {
			if (document.visibilityState === 'visible') camTick = Date.now();
		}, 60_000);
		return () => clearInterval(t);
	});

	async function share() {
		if (!cfg || !c) return;
		const text = `${cfg.name} (${cfg.route}): ${c.status === 'UNKNOWN' ? 'No UDOT report' : c.status} — ${c.reason}`;
		try {
			if (navigator.share)
				await navigator.share({ title: `OV Roads — ${cfg.name}`, text, url: location.href });
			else await navigator.clipboard.writeText(`${text} ${location.href}`);
		} catch {
			/* cancelled */
		}
	}
	const temp = (v: number | null) => (v === null ? '—' : `${Math.round(v)}°F`);
</script>

<svelte:head><title>{cfg ? `${cfg.name} — OV Roads` : 'OV Roads'}</title></svelte:head>

<a
	href="/"
	class="-ml-2 inline-flex h-12 items-center gap-1 rounded-xl px-2 text-[15px] font-semibold text-ink-2 hover:text-ink"
>
	<svg
		viewBox="0 0 24 24"
		class="size-5"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		aria-hidden="true"
	>
		<path d="M15 5l-7 7 7 7" />
	</svg>
	All roads
</a>

{#if !cfg}
	<p class="mt-4">Unknown road.</p>
{:else if !snap || !c}
	<div class="skeleton mt-4 h-40 w-full rounded-2xl" aria-hidden="true"></div>
{:else}
	<header class="mt-2">
		<div class="flex items-baseline gap-3">
			<h1 class="tight text-[32px] leading-[36px] font-bold">{cfg.name}</h1>
			<span class="mono text-[15px] text-ink-3">{cfg.route}</span>
		</div>
		<p class="mt-1 text-ink-2">{cfg.extent}</p>
		<div class="mt-4 flex flex-wrap items-center gap-3">
			<StatusPill status={c.status} size="lg" {stale} />
			<button
				onclick={share}
				class="h-11 rounded-full border border-line px-4 text-[15px] font-semibold text-ink-2 hover:bg-surface-2"
			>
				Share
			</button>
		</div>
		<p class="mt-4 text-[17px] leading-[24px]">{c.reason}</p>
	</header>

	<div class="mt-6 grid gap-4 lg:grid-cols-2">
		<!-- Conditions -->
		<section class="rounded-2xl border border-line bg-surface p-5">
			<h2 class="text-[13px] font-semibold tracking-wide text-ink-3 uppercase">Road conditions</h2>
			{#if c.condition}
				<dl class="mt-3 grid grid-cols-3 gap-3">
					<div>
						<dt class="text-[13px] text-ink-2">Road</dt>
						<dd class="text-[17px] font-semibold">{c.condition.road || '—'}</dd>
					</div>
					<div>
						<dt class="text-[13px] text-ink-2">Weather</dt>
						<dd class="text-[17px] font-semibold">{c.condition.weather || '—'}</dd>
					</div>
					<div>
						<dt class="text-[13px] text-ink-2">Restriction</dt>
						<dd class="text-[17px] font-semibold">{c.condition.restriction || '—'}</dd>
					</div>
				</dl>
				<p class="mt-3 text-[13px] text-ink-2">
					{c.condition.segment} · <span class="mono">{clock(c.condition.lastUpdated)}</span>
				</p>
			{:else}
				<p class="mt-3 text-ink-2">No UDOT road-condition report for this road.</p>
			{/if}
			{#if stations.length}
				<ul class="mt-4 divide-y divide-line border-t border-line">
					{#each stations as s (s.id)}
						<li class="flex items-center justify-between gap-3 py-2.5 text-[15px]">
							<span>{s.name}</span>
							<span class="mono text-ink-2">
								Air {temp(s.airTemp)} · Surface {temp(s.surfaceTemp)}{s.surfaceStatus
									? ` · ${s.surfaceStatus}`
									: ''}
							</span>
						</li>
					{/each}
				</ul>
				<p class="mt-1 text-[12px] text-ink-3">
					UDOT weather stations · fetched {timeAgo(
						snap.sources['udot-weatherstations']?.fetchedAt ?? null,
						clockStore.now
					)}{stations.some((s) => s.lastUpdated === null)
						? ' · station time not reliably reported by UDOT'
						: ''}
				</p>
			{/if}
		</section>

		<!-- Events -->
		<section class="rounded-2xl border border-line bg-surface p-5">
			<h2 class="text-[13px] font-semibold tracking-wide text-ink-3 uppercase">Active UDOT events</h2>
			{#if events.length === 0}
				<p class="mt-3 text-ink-2">No active closures, incidents or roadwork reported by UDOT.</p>
			{:else}
				<ul class="mt-3 space-y-4">
					{#each events as e (e.id)}
						<li>
							<p class="font-semibold">
								{eventTypeLabel(e.type)}{e.isFullClosure ? ' — full closure' : ''}{e.direction
									? ` · ${e.direction}`
									: ''}
							</p>
							<p class="mt-1 whitespace-pre-line">{e.description}</p>
							{#if e.detourInstructions}<p class="mt-1"><b>Detour:</b> {e.detourInstructions}</p>{/if}
							<p class="mono mt-1 text-[13px] text-ink-2">
								{e.location ?? e.roadway}{e.mpStart !== null
									? ` · MP ${e.mpStart}${e.mpEnd !== null && e.mpEnd !== e.mpStart ? `–${e.mpEnd}` : ''}`
									: ''}
								· since {dateOnly(e.startDate)}{e.plannedEndDate
									? ` · planned end ${dateOnly(e.plannedEndDate)}`
									: ''}
								· updated {clock(e.lastUpdated)}
							</p>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		{#if notices.length}
			<section class="rounded-2xl border border-line bg-surface p-5">
				<h2 class="text-[13px] font-semibold tracking-wide text-ink-3 uppercase">
					UDOT Ogden Valley notices
				</h2>
				<ul class="mt-3 space-y-3">
					{#each notices as n (n.id)}
						<li>
							<p class="whitespace-pre-line">{n.text}</p>
							<p class="mono mt-1 text-[13px] text-ink-2">
								Posted {clock(n.published)}{n.modified && n.modified !== n.published
									? ` · edited ${clock(n.modified)}`
									: ''} · <a class="underline" href={n.link} rel="noopener" target="_blank">source</a>
							</p>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if signs.length}
			<section class="rounded-2xl border border-line bg-surface p-5">
				<h2 class="text-[13px] font-semibold tracking-wide text-ink-3 uppercase">Overhead signs</h2>
				<ul class="mt-3 space-y-3">
					{#each signs as s (s.id)}
						<li>
							<p class="text-[13px] text-ink-2">{s.name}</p>
							{#each s.messages as m, i (i)}
								<p
									class="mono mt-1 rounded-lg bg-[#111] px-3 py-2 text-[14px] leading-[19px] whitespace-pre-line text-[#ffb547] uppercase"
								>
									{m}
								</p>
							{/each}
							<p class="mono mt-1 text-[12px] text-ink-3">{clock(s.lastUpdated)}</p>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if cams.length}
			<section class="rounded-2xl border border-line bg-surface p-5 lg:col-span-2">
				<h2 class="text-[13px] font-semibold tracking-wide text-ink-3 uppercase">Cameras</h2>
				<ul class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
					{#each cams as cam (cam.id)}
						{@const v = cam.views[0]}
						<li>
							{#if v && /enabled/i.test(v.status)}
								<img
									src="{v.url}?t={camTick}"
									alt="UDOT camera: {cam.name}"
									loading="lazy"
									decoding="async"
									class="aspect-video w-full rounded-xl bg-surface-2 object-cover"
									width="400"
									height="225"
								/>
							{:else}
								<div
									class="flex aspect-video w-full items-center justify-center rounded-xl bg-surface-2 text-ink-2"
								>
									Camera offline
								</div>
							{/if}
							<p class="mt-1.5 text-[13px] leading-[18px]">{cam.name}</p>
							<p class="mono text-[12px] text-ink-3">Image loaded {timeAgo(camTick, clockStore.now)}</p>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if outlook.length}
			<section class="rounded-2xl border border-line bg-surface p-5">
				<h2 class="text-[13px] font-semibold tracking-wide text-ink-3 uppercase">UDOT driving outlook</h2>
				{#each outlook as o (o.id)}
					<ul class="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[14px]">
						{#each o.periods as p (p.timeframe)}
							<li class="flex justify-between gap-2">
								<span class="mono text-ink-2">{p.timeframe.replace(' hours', ' h')}</span><span
									class="font-semibold"
								>
									{p.reason}
								</span>
							</li>
						{/each}
					</ul>
					<p class="mt-2 text-[12px] text-ink-3">
						{o.roadway} · <span class="mono">{clock(o.lastUpdated)}</span>
					</p>
				{/each}
			</section>
		{/if}

		{#if nws?.forecast}
			<section class="rounded-2xl border border-line bg-surface p-5">
				<h2 class="text-[13px] font-semibold tracking-wide text-ink-3 uppercase">Forecast · {nws.name}</h2>
				{#each nws.alerts as a (a.id)}
					<p
						class="mt-3 rounded-xl p-3 font-semibold"
						style="background:var(--caution-bg);color:var(--caution)"
					>
						{a.event}{a.ends ? ` until ${clock(Date.parse(a.ends))}` : ''}
					</p>
				{/each}
				<ul class="mt-3 divide-y divide-line">
					{#each nws.forecast.periods.slice(0, 4) as p (p.startTime)}
						<li class="flex items-center justify-between gap-3 py-2 text-[15px]">
							<span class="font-semibold">{p.name}</span>
							<span class="text-right text-ink-2">
								{p.shortForecast} <span class="mono text-ink">{p.temperature ?? '—'}°</span>
							</span>
						</li>
					{/each}
				</ul>
				<p class="mt-1 text-[12px] text-ink-3">
					National Weather Service · issued <span class="mono">{clock(nws.forecast.updated)}</span>
				</p>
			</section>
		{/if}

		<!-- Sources -->
		<section class="rounded-2xl border border-line bg-surface p-5 lg:col-span-2">
			<h2 class="text-[13px] font-semibold tracking-wide text-ink-3 uppercase">Why this status</h2>
			{#if c.sources.length === 0}
				<p class="mt-3 text-ink-2">No source reported anything that sets this road's status.</p>
			{:else}
				<ul class="mt-3 space-y-2 text-[14px]">
					{#each c.sources as s (s.source + s.id)}
						<li>
							<span class="font-semibold">{SOURCE_LABELS[s.source]}</span> · {s.label}
							<span class="mono text-ink-2"> · #{s.id} · {clock(s.timestamp)}</span>
							{#if s.url}· <a class="underline" href={s.url} rel="noopener" target="_blank">open</a>{/if}
						</li>
					{/each}
				</ul>
			{/if}
			<p class="mt-3 text-[13px] text-ink-2">
				Snapshot built <span class="mono">{clock(snap.generatedAt)}</span>. Always obey posted signs.
			</p>
		</section>
	</div>
{/if}
