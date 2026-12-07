<script lang="ts">
	// "Heading to" — every Utah ski area ranked by the drive time of its
	// recommended route. Tap one to expand: roads on the way with UDOT status,
	// Maps hand-off, snow, forecast, parking and cameras.
	import { RESORTS, VIA, RESORT_BY_ID } from '#lib/resorts.ts';
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { RESORT_APPROACHES, inValley, pickTrip, routeHint, type ResortId } from '#lib/shared/routes.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';
	import { location } from '#lib/app/location.svelte.ts';
	import { etas, trips } from '#lib/app/trip.svelte.ts';
	import { camTick, camUrl } from '#lib/app/camtick.svelte.ts';
	import LocationChip from './LocationChip.svelte';
	import { region } from '#lib/app/region.svelte.ts';
	import { favResorts } from '#lib/app/favorites.svelte.ts';
	import StarButton from './StarButton.svelte';
	import MapsIcon from './MapsIcon.svelte';
	import ResortDetail from './ResortDetail.svelte';
	import type { CorridorStatus, Snapshot, Status } from '#lib/shared/types.ts';

	let { snap, stale }: { snap: Snapshot; stale: boolean } = $props();

	const KEY = 'ovroads:dest:v1';
	const SORT_KEY = 'ovroads:sort:v1';
	// Rank by drive time, or by NWS forecast snow over the next 7 days ("powder finder").
	let sortBy = $state<'time' | 'snow'>('time');
	$effect(() => {
		try {
			if (localStorage.getItem(SORT_KEY) === 'snow') sortBy = 'snow';
		} catch {
			/* ignore */
		}
	});
	function setSort(v: 'time' | 'snow') {
		sortBy = v;
		try {
			localStorage.setItem(SORT_KEY, v);
		} catch {
			/* ignore */
		}
	}
	const snow7 = (id: ResortId) => snap.weather[RESORT_BY_ID[id].nws]?.snow7d?.inches ?? null;
	let open = $state<ResortId | null>(null);
	let showAll = $state(false);
	$effect(() => {
		try {
			const v = localStorage.getItem(KEY);
			if (v && RESORT_BY_ID[v]) open = v;
		} catch {
			/* ignore */
		}
	});
	function toggle(id: ResortId) {
		open = open === id ? null : id;
		try {
			if (open) localStorage.setItem(KEY, open);
		} catch {
			/* ignore */
		}
	}

	const valley = $derived(inValley(location.point));
	$effect(() => etas.ensure(location.point));
	// Per-approach times for the Ogden Valley resorts (cached on our server).
	$effect(() => {
		for (const r of RESORTS) if (r.valley) trips.ensure(location.point, r.id);
	});
	const eta = $derived(etas.get(location.point));

	const rows = $derived(
		RESORTS.map((r, i) => {
			const hint = routeHint(r.id, snap.corridors, { inValley: valley });
			const trip = r.valley ? trips.get(location.point, r.id) : null;
			const pick = pickTrip(hint, trip?.times ?? null);
			// Time/miles of the recommended route; statewide resorts have one route = the direct drive.
			const t = (pick && trip?.times?.[pick.approach.id]) || (eta?.resorts?.[r.id] ?? null);
			return { r, i, hint, trip, pick, t };
		}).sort(
			(a, b) =>
				// Starred ski areas stay on top.
				Number(!favResorts.has(a.r.id)) - Number(!favResorts.has(b.r.id)) ||
				(sortBy === 'snow' ? (snow7(b.r.id) ?? -1) - (snow7(a.r.id) ?? -1) : 0) ||
				(a.t?.minutes ?? Infinity) - (b.t?.minutes ?? Infinity) ||
				// No drive times yet: this region's ski areas first.
				Number(!region.current.resortIds.includes(a.r.id)) -
					Number(!region.current.resortIds.includes(b.r.id)) ||
				a.i - b.i
		)
	);
	// Always show every starred ski area, plus a few more.
	const min = $derived(Math.max(6, favResorts.ids.length + 3));
	const visible = $derived(
		showAll || open
			? showAll
				? rows
				: rows.slice(0, Math.max(min, rows.findIndex((x) => x.r.id === open) + 1))
			: rows.slice(0, min)
	);

	$effect(() => camTick.acquire());
	const byId = $derived(new Map<string, CorridorStatus>(snap.corridors.map((c) => [c.id, c])));
	const onImg = (s: Status) => (stale ? 'var(--unknown-on-img)' : `var(--${s.toLowerCase()}-on-img)`);
	/** Road status, worded so it can't be read as the resort's own status. */
	const ROAD: Record<Status, string> = {
		OPEN: 'Roads open',
		CAUTION: 'Road caution',
		DELAYS: 'Road delays',
		RESTRICTED: 'Road restricted',
		CLOSED: 'Road closed',
		UNKNOWN: 'No road report'
	};
	/** 36m · 1h 22m · 5h */
	const hm = (m: number) => (m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`);
	const heroCam = $derived.by(() => {
		const r = RESORT_BY_ID[open ?? rows[0].r.id];
		return (
			snap.cameras.find(
				(c) => r.cameraIds.includes(c.id) && c.views.some((v) => /enabled/i.test(v.status))
			) ?? null
		);
	});

	function mapsLinks(row: (typeof rows)[number]) {
		const from = location.point;
		const d = row.r.dest;
		const vias = row.pick ? (row.r.via[row.pick.approach.id] ?? []).map((k) => VIA[k]) : [];
		const g = new URL('https://www.google.com/maps/dir/');
		g.searchParams.set('api', '1');
		if (from) g.searchParams.set('origin', `${from.lat},${from.lon}`);
		g.searchParams.set('destination', `${d.lat},${d.lon}`);
		if (vias.length) g.searchParams.set('waypoints', vias.map((v) => `${v.lat},${v.lon}`).join('|'));
		g.searchParams.set('travelmode', 'driving');
		return {
			google: g.toString(),
			apple: `https://maps.apple.com/?daddr=${d.lat},${d.lon}&dirflg=d${from ? `&saddr=${from.lat},${from.lon}` : ''}`
		};
	}
</script>

<section
	id="resorts"
	class="relative scroll-mt-24 overflow-hidden rounded-[32px] text-white shadow-[var(--shadow-lg)]"
	aria-labelledby="trip-title"
>
	<div class="absolute inset-0" style="background:var(--band)">
		{#if heroCam}
			<img
				src={camUrl(heroCam.views.find((v) => /enabled/i.test(v.status))!.url, camTick.value)}
				alt=""
				class="h-full max-h-[520px] w-full object-cover opacity-40 [mask-image:linear-gradient(black_40%,transparent)]"
			/>
		{/if}
		<div class="absolute inset-0 bg-gradient-to-b from-[#0b1c3d]/60 via-[#0b1c3d]/75 to-[#071226]"></div>
	</div>

	<div class="relative p-4 lg:p-6">
		<div class="flex items-center justify-between gap-3 px-1">
			<h2 id="trip-title" class="tight text-[28px] leading-[32px] font-bold whitespace-nowrap">Heading to</h2>
			<LocationChip />
		</div>
		<div class="mt-3 flex items-center justify-between gap-3 px-1">
			<p class="min-w-0 text-[13px] text-white/65">
				{sortBy === 'snow'
					? 'Most 7-day snow first (NWS)'
					: location.point
						? 'Fastest recommended route first'
						: 'Set your location to rank by drive time'}
			</p>
			<div
				class="flex shrink-0 rounded-full bg-white/10 p-0.5 ring-1 ring-white/15"
				role="group"
				aria-label="Sort ski areas"
			>
				{#each [['time', 'Fastest'], ['snow', 'Most snow']] as [v, label] (v)}
					<button
						class="h-8 rounded-full px-3 text-[13px] font-semibold transition-colors {sortBy === v
							? 'bg-white text-[#0b1c3d]'
							: 'text-white/80'}"
						aria-pressed={sortBy === v}
						onclick={() => setSort(v as 'time' | 'snow')}
					>
						{label}
					</button>
				{/each}
			</div>
		</div>

		<ul class="mt-4 space-y-2" aria-label="Ski areas">
			{#each visible as x (x.r.id)}
				{@const isOpen = open === x.r.id}
				{@const s7 = snap.weather[x.r.nws]?.snow7d?.inches}
				<li
					class="overflow-hidden rounded-[22px] ring-1 transition-colors {isOpen
						? 'bg-white/14 ring-white/30'
						: 'bg-white/8 ring-white/12'} backdrop-blur-xl"
				>
					<div class="flex items-center pl-1">
						<StarButton
							tone="dark"
							on={favResorts.has(x.r.id)}
							label={favResorts.has(x.r.id) ? `Unstar ${x.r.name}` : `Star ${x.r.name} to keep it on top`}
							onclick={() => favResorts.toggle(x.r.id)}
						/>
						<button
							class="flex min-h-[64px] min-w-0 flex-1 items-center gap-3 py-3 pr-4 pl-1 text-left"
							aria-expanded={isOpen}
							onclick={() => toggle(x.r.id)}
						>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-[17px] leading-[22px] font-bold">{x.r.name}</span>
								<span class="mt-0.5 flex items-center gap-1.5 text-[12px] font-semibold text-white/70">
									<span
										class="size-2 shrink-0 rounded-full"
										style="background:{x.pick ? onImg(x.pick.worst) : onImg('CLOSED')}"
									></span>
									<svg
										viewBox="0 0 24 24"
										class="-ml-0.5 size-3.5 shrink-0"
										fill="none"
										stroke="currentColor"
										stroke-width="2.2"
										stroke-linecap="round"
										stroke-linejoin="round"
										aria-hidden="true"
									>
										<path d="M5 17h14M6 17v2M18 17v2M4 13l2-6h12l2 6v4H4v-4ZM4 13h16" />
									</svg>
									<span class="truncate">
										{ROAD[x.pick ? x.pick.worst : 'CLOSED']} · {x.r.area}{sortBy === 'time' &&
										s7 != null &&
										s7 >= 1
											? ` · ❄ ${Math.round(s7)}″ / 7 d`
											: ''}
									</span>
								</span>
							</span>
							<span class="shrink-0 text-right">
								{#if sortBy === 'snow' && snow7(x.r.id) !== null}
									<span class="nums block text-[18px] leading-[22px] font-extrabold text-[#9cc4ff]">
										❄ {Math.round(snow7(x.r.id)!)}″
									</span>
									<span class="nums block text-[12px] text-white/60">
										{x.t ? `${hm(x.t.minutes)} · ${x.t.miles} mi` : 'next 7 d'}
									</span>
								{:else if x.t}
									<span class="nums block text-[18px] leading-[22px] font-extrabold">{hm(x.t.minutes)}</span>
									<span class="nums block text-[12px] text-white/60">{x.t.miles} mi</span>
								{:else if location.point}
									<span class="block h-5 w-12 animate-pulse rounded bg-white/15"></span>
								{/if}
							</span>
							<svg
								viewBox="0 0 24 24"
								class="size-4 shrink-0 text-white/50 transition-transform duration-200 {isOpen
									? 'rotate-180'
									: ''}"
								fill="none"
								stroke="currentColor"
								stroke-width="2.4"
								stroke-linecap="round"
								aria-hidden="true"
							>
								<path d="m6 9 6 6 6-6" />
							</svg>
						</button>
					</div>

					{#if isOpen}
						{@const links = mapsLinks(x)}
						{@const note = RESORT_APPROACHES[x.r.id]?.note}
						<div class="space-y-4 border-t border-white/10 px-4 pt-4 pb-5">
							<p class="text-[12px] font-bold tracking-wide text-white/55 uppercase">Roads · UDOT</p>
							{#if x.pick}
								<p class="-mt-2 text-[15px] font-semibold">via {x.pick.approach.name}</p>
								{#if x.pick.legs.length}
									<ol aria-label="Roads on this route">
										{#each x.pick.legs as leg, li (leg.id)}
											{@const c = byId.get(leg.id)}
											<li class="relative flex items-start gap-3 pb-3">
												{#if li < x.pick.legs.length - 1}<span
														class="absolute top-6 bottom-0 left-[11px] w-0.5 bg-white/20"
														aria-hidden="true"
													></span>{/if}
												<span
													class="relative flex size-6 shrink-0 items-center justify-center rounded-full"
													style="background:{onImg(leg.status)}"
												>
													<svg
														viewBox="0 0 24 24"
														class="size-4 text-[#0b1c3d]"
														fill="none"
														stroke="currentColor"
														stroke-width="2.6"
														stroke-linecap="round"
														stroke-linejoin="round"
														aria-hidden="true"
													>
														<path d={STATUS_META[leg.status].icon} />
													</svg>
												</span>
												<a href="/corridor/{leg.id}" class="min-w-0 flex-1">
													<span class="flex items-baseline justify-between gap-2">
														<span class="text-[15px] font-bold">{CORRIDOR_BY_ID[leg.id].name}</span>
														<span
															class="text-[13px] font-bold whitespace-nowrap"
															style="color:{onImg(leg.status)}"
														>
															{STATUS_META[leg.status].word}
														</span>
													</span>
													{#if c && leg.status !== 'OPEN' && leg.status !== 'UNKNOWN'}<span
															class="mt-0.5 line-clamp-1 block text-[12px] text-white/70"
														>
															{c.delayNote ? `UDOT: ${c.delayNote}` : c.reason}
														</span>{/if}
												</a>
											</li>
										{/each}
									</ol>
								{/if}
							{:else}
								<p class="text-[15px] font-semibold">{x.hint.text}</p>
							{/if}
							{#if note}<p class="text-[12px] text-white/60">{note}</p>{/if}

							<div class="grid grid-cols-2 gap-2.5">
								<a
									href={links.apple}
									target="_blank"
									rel="noopener"
									class="flex h-11 items-center justify-center gap-2 rounded-2xl bg-white text-[14px] font-bold text-[#0b1c3d] active:scale-[0.98]"
								>
									<MapsIcon app="apple" />Apple Maps
								</a>
								<a
									href={links.google}
									target="_blank"
									rel="noopener"
									class="flex h-11 items-center justify-center gap-2 rounded-2xl bg-white/15 text-[14px] font-bold ring-1 ring-white/25 active:scale-[0.98]"
								>
									<MapsIcon app="google" />Google Maps
								</a>
							</div>

							{#if x.r.valley && x.hint.results.length > 1}
								<details class="rounded-2xl bg-white/8 ring-1 ring-white/12">
									<summary
										class="flex h-10 list-none items-center justify-between px-4 text-[13px] font-semibold"
									>
										Other routes <span class="text-white/55">{x.hint.results.length - 1}</span>
									</summary>
									<ul class="space-y-2 px-4 pb-3">
										{#each x.hint.results.filter((a) => a.approach.id !== x.pick?.approach.id) as a (a.approach.id)}
											{@const at = x.trip?.times?.[a.approach.id]}
											<li class="flex items-center justify-between gap-3 text-[13px]">
												<span class="text-white/85">via {a.approach.name}</span>
												<span class="flex items-center gap-3 whitespace-nowrap">
													{#if at && a.worst !== 'CLOSED'}<span class="nums font-semibold">
															{hm(at.minutes)} · {at.miles} mi
														</span>{/if}
													<span class="font-bold" style="color:{onImg(a.worst)}">
														{STATUS_META[a.worst].word}
													</span>
												</span>
											</li>
										{/each}
									</ul>
								</details>
							{/if}

							<p class="pt-1 text-[12px] font-bold tracking-wide text-white/55 uppercase">Resort</p>
							<p class="-mt-2 text-[13px] leading-[18px] text-white/75">
								Lift, terrain and operating status aren't in a public feed we can verify — check
								<a href={x.r.site} target="_blank" rel="noopener" class="font-semibold underline">
									{x.r.name}
								</a> before you go.
							</p>
							<ResortDetail r={x.r} {snap} />
						</div>
					{/if}
				</li>
			{/each}
		</ul>

		{#if rows.length > 6}
			<button
				class="mt-2 h-11 w-full rounded-2xl text-[14px] font-semibold text-white/80"
				onclick={() => (showAll = !showAll)}
			>
				{showAll ? 'Show fewer' : `Show all ${rows.length} ski areas`}
			</button>
		{/if}

		<p class="mt-2 px-1 text-[11px] leading-[15px] text-white/50">
			{#if eta?.state === 'error'}Drive times unavailable right now.{:else}Routes are picked by UDOT road
				status (only closures rule one out), then by typical no-traffic drive time (OpenStreetMap routing).
				Times don't reflect closures, weather or chain laws.{/if}
		</p>
	</div>
</section>
