<script lang="ts">
	import { forecastBy, forecastTime, forecastVerb } from '#lib/wx-source.ts';
	import { agencyName } from '#lib/shared/agency.ts';
	import WxIcon from '#lib/components/WxIcon.svelte';
	import { page } from '$app/state';
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { clock, dateOnly, eventTypeLabel, timeAgo } from '#lib/app/format.ts';
	import { freshness } from '#lib/shared/freshness.ts';
	import { isActive } from '#lib/shared/status.ts';
	import { SOURCE_LABELS } from '#lib/shared/types.ts';
	import StatusInfo from '#lib/components/StatusInfo.svelte';
	import StarButton from '#lib/components/StarButton.svelte';
	import Topo from '#lib/components/Topo.svelte';
	import { favRoads } from '#lib/app/favorites.svelte.ts';
	import CameraTile from '#lib/components/CameraTile.svelte';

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

	async function share() {
		if (!cfg || !c) return;
		const text = `${cfg.name} (${cfg.route}): ${c.status === 'UNKNOWN' ? `No ${agencyName(cfg)} report` : c.status} — ${c.reason}`;
		try {
			if (navigator.share)
				await navigator.share({ title: `UT Roads — ${cfg.name}`, text, url: location.href });
			else await navigator.clipboard.writeText(`${text} ${location.href}`);
		} catch {
			/* cancelled */
		}
	}
	const temp = (v: number | null) => (v === null ? '—' : `${Math.round(v)}°F`);
</script>

<svelte:head><title>{cfg ? `${cfg.name} — UT Roads` : 'UT Roads'}</title></svelte:head>

<a
	href="/resorts"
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
	<header
		class="relative -mx-4 mt-2 overflow-hidden px-5 pt-6 pb-6 text-white lg:mx-0 lg:rounded-[32px] lg:px-8"
		style="background:var(--band)"
	>
		<div style="--topo-o:.16"><Topo /></div>
		<div class="relative">
			<div class="flex items-start justify-between gap-3">
				<div>
					<p class="text-[14px] font-semibold text-white/75">{cfg.route} · {cfg.extent}</p>
					<h1 class="tight mt-1 text-[34px] leading-[38px] font-extrabold">{cfg.name}</h1>
				</div>
				<StarButton
					tone="glass"
					on={favRoads.has(cfg.id)}
					label={favRoads.has(cfg.id) ? `Remove ${cfg.name} from my roads` : `Add ${cfg.name} to my roads`}
					onclick={() => favRoads.toggle(cfg.id)}
				/>
			</div>
			<div class="mt-4 flex flex-wrap items-center gap-2.5">
				<StatusInfo {c} size="lg" {stale} solid />
				<button
					onclick={share}
					class="h-11 rounded-full bg-white/15 px-4 text-[15px] font-semibold ring-1 ring-white/25"
				>
					Share
				</button>
			</div>
			<p class="mt-4 max-w-2xl text-[17px] leading-[24px] text-white/95">{c.reason}</p>
		</div>
	</header>

	<div class="mt-6 grid gap-4 lg:grid-cols-2">
		<!-- Conditions -->
		<section class="rounded-3xl card p-5">
			<h2 class="tight text-[19px] font-bold text-ink">Road conditions</h2>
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
					{c.condition.segment} · <span class="nums">{clock(c.condition.lastUpdated)}</span>
				</p>
			{:else}
				<p class="mt-3 text-ink-2">
					{cfg.noReport ?? `No ${agencyName(cfg)} road-condition report for this road.`}
					{#if cfg.infoUrl}
						<a class="font-semibold underline" href={cfg.infoUrl} target="_blank" rel="noopener">
							Open {cfg.infoUrl.replace(/^https?:\/\/(www\.)?/, '')}
						</a>
					{/if}
				</p>
			{/if}
			{#if stations.length}
				<ul class="mt-4 divide-y divide-line border-t border-line">
					{#each stations as s (s.id)}
						<li class="flex items-center justify-between gap-3 py-2.5 text-[15px]">
							<span>{s.name}</span>
							<span class="nums text-ink-2">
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
		<section class="rounded-3xl card p-5">
			<h2 class="tight text-[19px] font-bold text-ink">Active UDOT events</h2>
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
							<p class="nums mt-1 text-[13px] text-ink-2">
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
			<section class="rounded-3xl card p-5">
				<h2 class="tight text-[19px] font-bold text-ink">UDOT Ogden Valley notices</h2>
				<ul class="mt-3 space-y-3">
					{#each notices as n (n.id)}
						<li>
							<p class="whitespace-pre-line">{n.text}</p>
							<p class="nums mt-1 text-[13px] text-ink-2">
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
			<section class="rounded-3xl card p-5">
				<h2 class="tight text-[19px] font-bold text-ink">Overhead signs</h2>
				<ul class="mt-3 space-y-3">
					{#each signs as s (s.id)}
						<li>
							<p class="text-[13px] text-ink-2">{s.name}</p>
							{#each s.messages as m, i (i)}
								<p
									class="nums mt-1 rounded-lg bg-[#111] px-3 py-2 text-[14px] leading-[19px] whitespace-pre-line text-[#ffb547] uppercase"
								>
									{m}
								</p>
							{/each}
							<p class="nums mt-1 text-[12px] text-ink-3">{clock(s.lastUpdated)}</p>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if cams.length}
			<section class="rounded-3xl card p-5 lg:col-span-2">
				<h2 class="tight text-[19px] font-bold text-ink">Cameras</h2>
				<div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
					{#each cams as cam (cam.id)}<CameraTile {cam} />{/each}
				</div>
			</section>
		{/if}

		{#if outlook.length}
			<section class="rounded-3xl card p-5">
				<h2 class="tight text-[19px] font-bold text-ink">UDOT driving outlook</h2>
				{#each outlook as o (o.id)}
					<ul class="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[14px]">
						{#each o.periods as p (p.timeframe)}
							<li class="flex justify-between gap-2">
								<span class="nums text-ink-2">{p.timeframe.replace(' hours', ' h')}</span><span
									class="font-semibold"
								>
									{p.reason}
								</span>
							</li>
						{/each}
					</ul>
					<p class="mt-2 text-[12px] text-ink-3">
						{o.roadway} · <span class="nums">{clock(o.lastUpdated)}</span>
					</p>
				{/each}
			</section>
		{/if}

		{#if nws?.forecast}
			<section class="rounded-3xl card p-5">
				<h2 class="tight text-[19px] font-bold text-ink">Forecast · {nws.name}</h2>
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
							<span class="flex items-center gap-2 text-ink-2">
								<WxIcon text={p.shortForecast} night={!p.isDaytime} size={26} />
								<span class="nums w-9 text-right text-ink">{p.temperature ?? '—'}°</span>
							</span>
						</li>
					{/each}
				</ul>
				<p class="mt-1 text-[12px] text-ink-3">
					{forecastBy(nws)} · {forecastVerb(nws)} <span class="nums">{clock(forecastTime(nws))}</span>
				</p>
			</section>
		{/if}

		<!-- Sources -->
		<section class="rounded-3xl card p-5 lg:col-span-2">
			<h2 class="tight text-[19px] font-bold text-ink">Why this status</h2>
			{#if c.sources.length === 0}
				<p class="mt-3 text-ink-2">No source reported anything that sets this road's status.</p>
			{:else}
				<ul class="mt-3 space-y-2 text-[14px]">
					{#each c.sources as s (s.source + s.id)}
						<li>
							<span class="font-semibold">{SOURCE_LABELS[s.source]}</span> · {s.label}
							<span class="nums text-ink-2"> · #{s.id} · {clock(s.timestamp)}</span>
							{#if s.url}· <a class="underline" href={s.url} rel="noopener" target="_blank">open</a>{/if}
						</li>
					{/each}
				</ul>
			{/if}
			<p class="mt-3 text-[13px] text-ink-2">
				Snapshot built <span class="nums">{clock(snap.generatedAt)}</span>. Always obey posted signs.
			</p>
		</section>
	</div>
{/if}
