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
	import ResortDetail from './ResortDetail.svelte';
	import type { CorridorStatus, Snapshot, Status } from '#lib/shared/types.ts';

	let { snap, stale }: { snap: Snapshot; stale: boolean } = $props();

	const KEY = 'ovroads:dest:v1';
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
		}).sort((a, b) => (a.t?.minutes ?? Infinity) - (b.t?.minutes ?? Infinity) || a.i - b.i)
	);
	const visible = $derived(
		showAll || open
			? showAll
				? rows
				: rows.slice(0, Math.max(6, rows.findIndex((x) => x.r.id === open) + 1))
			: rows.slice(0, 6)
	);

	$effect(() => camTick.acquire());
	const byId = $derived(new Map<string, CorridorStatus>(snap.corridors.map((c) => [c.id, c])));
	const onImg = (s: Status) => (stale ? 'var(--unknown-on-img)' : `var(--${s.toLowerCase()}-on-img)`);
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
			<h2 id="trip-title" class="tight text-[28px] leading-[32px] font-bold">Heading to</h2>
			<LocationChip />
		</div>
		<p class="mt-1 px-1 text-[13px] text-white/65">
			{location.point
				? 'Utah ski areas, fastest recommended route first'
				: 'Set your location to rank ski areas by drive time'}
		</p>

		<ul class="mt-4 space-y-2" aria-label="Ski areas">
			{#each visible as x, i (x.r.id)}
				{@const isOpen = open === x.r.id}
				{@const s7 = snap.weather[x.r.nws]?.snow7d?.inches}
				<li
					class="overflow-hidden rounded-[22px] ring-1 transition-colors {isOpen
						? 'bg-white/14 ring-white/30'
						: 'bg-white/8 ring-white/12'} backdrop-blur-xl"
				>
					<button
						class="flex min-h-[64px] w-full items-center gap-3 px-4 py-3 text-left"
						aria-expanded={isOpen}
						onclick={() => toggle(x.r.id)}
					>
						<span class="nums w-5 shrink-0 text-[13px] font-semibold text-white/45">{i + 1}</span>
						<span class="min-w-0 flex-1">
							<span class="block truncate text-[17px] leading-[22px] font-bold">{x.r.name}</span>
							<span class="mt-0.5 flex items-center gap-1.5 text-[12px] font-semibold text-white/70">
								<span
									class="size-2 shrink-0 rounded-full"
									style="background:{x.pick ? onImg(x.pick.worst) : onImg('CLOSED')}"
								></span>
								<span class="truncate">
									{x.pick ? STATUS_META[x.pick.worst].word : 'Closed'} · {x.r.area}{s7 != null && s7 >= 1
										? ` · ❄ ${Math.round(s7)}″ / 7 d`
										: ''}
								</span>
							</span>
						</span>
						<span class="shrink-0 text-right">
							{#if x.t}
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

					{#if isOpen}
						{@const links = mapsLinks(x)}
						{@const note = RESORT_APPROACHES[x.r.id]?.note}
						<div class="space-y-4 border-t border-white/10 px-4 pt-4 pb-5">
							{#if x.pick}
								<p class="text-[15px] font-semibold">via {x.pick.approach.name}</p>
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
									<svg viewBox="0 0 24 24" class="size-4" fill="currentColor" aria-hidden="true">
										<path d="M12 2 4 21l8-4 8 4-8-19Z" />
									</svg>Apple Maps
								</a>
								<a
									href={links.google}
									target="_blank"
									rel="noopener"
									class="flex h-11 items-center justify-center rounded-2xl bg-white/15 text-[14px] font-bold ring-1 ring-white/25 active:scale-[0.98]"
								>
									Google Maps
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
