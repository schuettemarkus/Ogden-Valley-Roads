<script lang="ts">
	// "Heading to" — pick a resort, see the best reported route, the status of
	// every road on it, a typical drive time, and hand off to Maps.
	import { RESORTS, VIA, RESORT_BY_ID } from '#lib/resorts.ts';
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { inValley, pickTrip, routeHint, type ResortId } from '#lib/shared/routes.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';
	import { location } from '#lib/app/location.svelte.ts';
	import { trips } from '#lib/app/trip.svelte.ts';
	import { camTick, camUrl } from '#lib/app/camtick.svelte.ts';
	import LocationChip from './LocationChip.svelte';
	import type { CorridorStatus, Snapshot, Status } from '#lib/shared/types.ts';

	let { snap, stale }: { snap: Snapshot; stale: boolean } = $props();

	const KEY = 'ovroads:dest:v1';
	let dest = $state<ResortId>('snowbasin');
	$effect(() => {
		try {
			const v = localStorage.getItem(KEY) as ResortId | null;
			if (v && RESORT_BY_ID[v]) dest = v;
		} catch {
			/* ignore */
		}
	});
	function choose(id: ResortId) {
		dest = id;
		try {
			localStorage.setItem(KEY, id);
		} catch {
			/* ignore */
		}
	}

	const valley = $derived(inValley(location.point));
	$effect(() => {
		for (const r of RESORTS) trips.ensure(location.point, r.id);
	});
	$effect(() => camTick.acquire());

	const plans = $derived(
		RESORTS.map((r) => {
			const hint = routeHint(r.id, snap.corridors, { inValley: valley });
			const trip = trips.get(location.point, r.id);
			const pick = pickTrip(hint, trip?.times ?? null);
			const t = pick ? (trip?.times?.[pick.approach.id] ?? null) : null;
			return { r, hint, trip, pick, t };
		})
	);
	const plan = $derived(plans.find((p) => p.r.id === dest)!);
	const byId = $derived(new Map<string, CorridorStatus>(snap.corridors.map((c) => [c.id, c])));
	const cam = $derived(
		snap.cameras.find(
			(c) => plan.r.cameraIds.includes(c.id) && c.views.some((v) => /enabled/i.test(v.status))
		) ?? null
	);
	const color = (s: Status) => (stale ? 'var(--unknown)' : `var(--${s.toLowerCase()})`);
	const onImg = (s: Status) => (stale ? 'var(--unknown-on-img)' : `var(--${s.toLowerCase()}-on-img)`);

	function mapsLinks() {
		const from = location.point;
		const d = plan.r.dest;
		const vias = plan.pick ? (plan.r.via[plan.pick.approach.id] ?? []).map((k) => VIA[k]) : [];
		const g = new URL('https://www.google.com/maps/dir/');
		g.searchParams.set('api', '1');
		if (from) g.searchParams.set('origin', `${from.lat},${from.lon}`);
		g.searchParams.set('destination', `${d.lat},${d.lon}`);
		if (vias.length) g.searchParams.set('waypoints', vias.map((v) => `${v.lat},${v.lon}`).join('|'));
		g.searchParams.set('travelmode', 'driving');
		const a = `https://maps.apple.com/?daddr=${d.lat},${d.lon}&dirflg=d${from ? `&saddr=${from.lat},${from.lon}` : ''}`;
		return { google: g.toString(), apple: a };
	}
	const links = $derived(mapsLinks());
</script>

<section
	class="relative overflow-hidden rounded-[32px] text-white shadow-[var(--shadow-lg)]"
	aria-labelledby="trip-title"
>
	<!-- Live camera backdrop for the chosen resort -->
	<div class="absolute inset-0" style="background:var(--band)">
		{#if cam}
			<img
				src={camUrl(cam.views.find((v) => /enabled/i.test(v.status))!.url, camTick.value)}
				alt=""
				class="h-full w-full object-cover opacity-55"
			/>
		{/if}
		<div class="absolute inset-0 bg-gradient-to-b from-[#0b1c3d]/70 via-[#0b1c3d]/55 to-[#071226]/90"></div>
	</div>

	<div class="relative p-5 lg:p-7">
		<div class="flex items-center justify-between gap-3">
			<h2 id="trip-title" class="tight text-[15px] font-semibold text-white/80">Heading to</h2>
			<LocationChip />
		</div>

		<!-- Destinations -->
		<div
			class="no-scrollbar -mx-5 mt-3 flex gap-2.5 overflow-x-auto px-5 lg:mx-0 lg:px-0"
			role="tablist"
			aria-label="Destination"
		>
			{#each plans as p (p.r.id)}
				<button
					role="tab"
					aria-selected={dest === p.r.id}
					class="min-w-[136px] shrink-0 rounded-[22px] px-4 py-3 text-left transition-all duration-200 active:scale-[0.97] {dest ===
					p.r.id
						? 'bg-white text-[#0b1c3d] shadow-lg'
						: 'bg-white/12 text-white ring-1 ring-white/20 backdrop-blur-xl'}"
					onclick={() => choose(p.r.id)}
				>
					<span class="block text-[16px] leading-[20px] font-bold">{p.r.name}</span>
					<span
						class="mt-1 flex items-center gap-1.5 text-[13px] font-semibold {dest === p.r.id
							? 'text-[#0b1c3d]/70'
							: 'text-white/75'}"
					>
						<span
							class="size-2 rounded-full"
							style="background:{p.pick
								? dest === p.r.id
									? color(p.pick.worst)
									: onImg(p.pick.worst)
								: 'var(--unknown)'}"
						></span>
						{#if p.t}{p.t.minutes} min{:else if p.pick}{STATUS_META[p.pick.worst].word}{:else}No full report{/if}
					</span>
				</button>
			{/each}
		</div>

		<!-- Answer -->
		<div class="mt-6">
			{#if plan.pick}
				<div class="flex items-end justify-between gap-4">
					<div class="min-w-0">
						<p class="text-[14px] font-semibold text-white/70">Best reported route</p>
						<p class="tight mt-0.5 text-[24px] leading-[28px] font-extrabold">
							via {plan.pick.approach.name}
						</p>
					</div>
					{#if plan.t}
						<p class="nums tight shrink-0 text-right leading-none font-extrabold">
							<span class="text-[56px]">{plan.t.minutes}</span><span class="text-[20px]"> min</span>
							<span class="mt-1 block text-[13px] font-semibold text-white/70">{plan.t.miles} mi</span>
						</p>
					{:else if location.point && plan.trip?.state !== 'error'}
						<div
							class="h-12 w-24 animate-pulse rounded-2xl bg-white/15"
							aria-label="Loading drive time"
						></div>
					{/if}
				</div>
			{:else}
				<p class="tight text-[22px] leading-[28px] font-extrabold">{plan.hint.text}</p>
			{/if}

			<!-- Route timeline -->
			{#if plan.pick}
				<ol class="mt-5 space-y-0" aria-label="Roads on this route">
					<li class="flex items-center gap-3 pb-3 text-[14px] text-white/80">
						<span class="flex size-6 items-center justify-center">
							<span class="size-2.5 rounded-full bg-white"></span>
						</span>
						{location.label ? (location.manual ? location.label : `Near ${location.label}`) : 'Your location'}
					</li>
					{#each plan.pick.legs as leg (leg.id)}
						{@const c = byId.get(leg.id)}
						<li class="relative flex items-start gap-3 pb-3">
							<span
								class="absolute top-[-12px] left-[11px] h-[calc(100%+0px)] w-0.5 bg-white/25"
								aria-hidden="true"
							></span>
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
									<span class="text-[16px] font-bold">{CORRIDOR_BY_ID[leg.id].name}</span>
									<span class="text-[14px] font-bold whitespace-nowrap" style="color:{onImg(leg.status)}">
										{STATUS_META[leg.status].word}
									</span>
								</span>
								{#if c && leg.status !== 'OPEN'}<span
										class="mt-0.5 line-clamp-1 block text-[13px] text-white/70"
									>
										{c.delayNote ? `UDOT: ${c.delayNote}` : c.reason}
									</span>{/if}
							</a>
						</li>
					{/each}
					<li class="relative flex items-center gap-3 text-[14px] font-semibold">
						<span class="absolute top-[-12px] left-[11px] h-3 w-0.5 bg-white/25" aria-hidden="true"></span>
						<span class="flex size-6 items-center justify-center">
							<svg viewBox="0 0 24 24" class="size-5" fill="currentColor" aria-hidden="true">
								<path d="M3 20 10 8l4 6 3-4 5 10H3Z" />
							</svg>
						</span>
						{plan.r.name}
					</li>
				</ol>

				<div class="mt-5 grid grid-cols-2 gap-2.5">
					<a
						href={links.apple}
						target="_blank"
						rel="noopener"
						class="flex h-12 items-center justify-center gap-2 rounded-2xl bg-white text-[15px] font-bold text-[#0b1c3d] active:scale-[0.98]"
					>
						<svg viewBox="0 0 24 24" class="size-5" fill="currentColor" aria-hidden="true">
							<path d="M12 2 4 21l8-4 8 4-8-19Z" />
						</svg>Apple Maps
					</a>
					<a
						href={links.google}
						target="_blank"
						rel="noopener"
						class="flex h-12 items-center justify-center gap-2 rounded-2xl bg-white/15 text-[15px] font-bold ring-1 ring-white/25 backdrop-blur-xl active:scale-[0.98]"
					>
						Google Maps
					</a>
				</div>
			{/if}

			<!-- Alternatives -->
			{#if plan.hint.results.length > 1}
				<details class="mt-4 rounded-2xl bg-white/10 ring-1 ring-white/15 backdrop-blur-xl">
					<summary
						class="flex h-12 cursor-pointer list-none items-center justify-between px-4 text-[14px] font-semibold"
					>
						Other routes <span class="text-white/60">{plan.hint.results.length - 1}</span>
					</summary>
					<ul class="space-y-2.5 px-4 pb-4">
						{#each plan.hint.results.filter((x) => x !== plan.pick) as a (a.approach.id)}
							{@const at = plan.trip?.times?.[a.approach.id]}
							<li class="flex items-center justify-between gap-3 text-[14px]">
								<span class="text-white/85">via {a.approach.name}</span>
								<span class="flex items-center gap-3 whitespace-nowrap">
									{#if at && a.worst !== 'CLOSED'}<span class="nums font-semibold">
											{at.minutes} min
										</span>{/if}
									<span class="font-bold" style="color:{onImg(a.worst)}">{STATUS_META[a.worst].word}</span>
								</span>
							</li>
						{/each}
					</ul>
				</details>
			{/if}

			<p class="mt-4 text-[12px] leading-[16px] text-white/60">
				{#if !location.point}Set your location to see drive times.{:else}Route picked by UDOT road status
					first, then drive time. Times are typical, no traffic (OpenStreetMap routing) and don't reflect
					closures, weather or chain laws.{/if}
			</p>
		</div>
	</div>
</section>
