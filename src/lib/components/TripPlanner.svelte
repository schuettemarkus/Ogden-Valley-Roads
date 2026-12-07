<script lang="ts">
	// "Heading to" — every Utah ski area ranked by drive time, with the chosen
	// one's best reported route, each road's UDOT status, and hand-off to Maps.
	import { RESORTS, VIA, RESORT_BY_ID, type Resort } from '#lib/resorts.ts';
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { RESORT_APPROACHES, inValley, pickTrip, routeHint, type ResortId } from '#lib/shared/routes.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';
	import { location } from '#lib/app/location.svelte.ts';
	import { etas, trips } from '#lib/app/trip.svelte.ts';
	import { camTick, camUrl } from '#lib/app/camtick.svelte.ts';
	import LocationChip from './LocationChip.svelte';
	import type { CorridorStatus, Snapshot, Status } from '#lib/shared/types.ts';

	let { snap, stale }: { snap: Snapshot; stale: boolean } = $props();

	const KEY = 'ovroads:dest:v1';
	let chosen = $state<ResortId | null>(null);
	let showAll = $state(false);
	$effect(() => {
		try {
			const v = localStorage.getItem(KEY);
			if (v && RESORT_BY_ID[v]) chosen = v;
		} catch {
			/* ignore */
		}
	});
	function choose(id: ResortId) {
		chosen = id;
		try {
			localStorage.setItem(KEY, id);
		} catch {
			/* ignore */
		}
		document.getElementById('trip-detail')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
	}

	const valley = $derived(inValley(location.point));
	$effect(() => etas.ensure(location.point));
	const eta = $derived(etas.get(location.point));

	const rows = $derived(
		RESORTS.map((r, i) => {
			const hint = routeHint(r.id, snap.corridors, { inValley: valley });
			return { r, i, hint, pick: pickTrip(hint, null), t: eta?.resorts?.[r.id] ?? null };
		}).sort((a, b) => (a.t?.minutes ?? Infinity) - (b.t?.minutes ?? Infinity) || a.i - b.i)
	);
	const dest = $derived(chosen ?? rows[0].r.id);
	const sel = $derived(rows.find((x) => x.r.id === dest)!);
	$effect(() => {
		if (sel.r.valley) trips.ensure(location.point, sel.r.id);
	});
	const trip = $derived(sel.r.valley ? trips.get(location.point, sel.r.id) : null);
	const pick = $derived(pickTrip(sel.hint, trip?.times ?? null));
	const time = $derived((pick && trip?.times?.[pick.approach.id]) || sel.t);
	const note = $derived(RESORT_APPROACHES[sel.r.id]?.note ?? null);

	$effect(() => camTick.acquire());
	const byId = $derived(new Map<string, CorridorStatus>(snap.corridors.map((c) => [c.id, c])));
	const cam = $derived(
		snap.cameras.find(
			(c) => sel.r.cameraIds.includes(c.id) && c.views.some((v) => /enabled/i.test(v.status))
		) ?? null
	);
	const onImg = (s: Status) => (stale ? 'var(--unknown-on-img)' : `var(--${s.toLowerCase()}-on-img)`);
	const snow7 = (r: Resort) => snap.weather[r.nws]?.snow7d?.inches ?? null;
	const hm = (m: number) => (m >= 120 ? `${Math.floor(m / 60)} h ${m % 60}` : `${m}`);

	const links = $derived.by(() => {
		const from = location.point;
		const d = sel.r.dest;
		const vias = pick ? (sel.r.via[pick.approach.id] ?? []).map((k) => VIA[k]) : [];
		const g = new URL('https://www.google.com/maps/dir/');
		g.searchParams.set('api', '1');
		if (from) g.searchParams.set('origin', `${from.lat},${from.lon}`);
		g.searchParams.set('destination', `${d.lat},${d.lon}`);
		if (vias.length) g.searchParams.set('waypoints', vias.map((v) => `${v.lat},${v.lon}`).join('|'));
		g.searchParams.set('travelmode', 'driving');
		const a = `https://maps.apple.com/?daddr=${d.lat},${d.lon}&dirflg=d${from ? `&saddr=${from.lat},${from.lon}` : ''}`;
		return { google: g.toString(), apple: a };
	});
	const visible = $derived(showAll ? rows : rows.slice(0, 6));
</script>

<section
	class="relative overflow-hidden rounded-[32px] text-white shadow-[var(--shadow-lg)]"
	aria-labelledby="trip-title"
>
	<div class="absolute inset-0" style="background:var(--band)">
		{#if cam}
			<img
				src={camUrl(cam.views.find((v) => /enabled/i.test(v.status))!.url, camTick.value)}
				alt=""
				class="h-full w-full object-cover opacity-45"
			/>
		{/if}
		<div class="absolute inset-0 bg-gradient-to-b from-[#0b1c3d]/70 via-[#0b1c3d]/65 to-[#071226]/95"></div>
	</div>

	<div class="relative p-5 lg:p-7">
		<div class="flex items-center justify-between gap-3">
			<h2 id="trip-title" class="tight text-[28px] leading-[32px] font-bold">Heading to</h2>
			<LocationChip />
		</div>

		<!-- Selected resort -->
		<div id="trip-detail" class="mt-5 scroll-mt-24">
			<div class="flex items-end justify-between gap-4">
				<div class="min-w-0">
					<p class="text-[13px] font-semibold text-white/65">{sel.r.area}</p>
					<p class="tight text-[30px] leading-[34px] font-extrabold">{sel.r.name}</p>
					<p class="mt-1 text-[15px] font-semibold text-white/85">
						{#if pick}via {pick.approach.name}{:else}{sel.hint.text}{/if}
					</p>
				</div>
				{#if time}
					<p class="nums tight shrink-0 text-right leading-none font-extrabold">
						<span class={time.minutes >= 120 ? 'text-[38px]' : 'text-[54px]'}>{hm(time.minutes)}</span><span
							class="text-[20px]"
						>
							min
						</span>
						<span class="mt-1 block text-[13px] font-semibold text-white/65">{time.miles} mi</span>
					</p>
				{:else if location.point && eta?.state === 'loading'}
					<div class="h-12 w-24 animate-pulse rounded-2xl bg-white/15" aria-label="Loading drive time"></div>
				{/if}
			</div>

			{#if time && sel.t && time.minutes - sel.t.minutes >= 5}
				<p
					class="mt-3 rounded-2xl bg-white/10 px-4 py-2.5 text-[13px] leading-[18px] text-white/85 ring-1 ring-white/15"
				>
					The quickest drive is <b class="nums">{hm(sel.t.minutes)} min</b>, but it uses a road with a worse
					or no UDOT report — this route is the best reported one.
				</p>
			{/if}

			{#if pick && pick.legs.length}
				<ol class="mt-5" aria-label="Roads on this route">
					{#each pick.legs as leg, i (leg.id)}
						{@const c = byId.get(leg.id)}
						<li class="relative flex items-start gap-3 pb-3">
							{#if i < pick.legs.length - 1}<span
									class="absolute top-6 bottom-0 left-[11px] w-0.5 bg-white/25"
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
				</ol>
			{:else if note}
				<p class="mt-4 text-[14px] text-white/75">{note}</p>
			{/if}

			<div class="mt-4 grid grid-cols-2 gap-2.5">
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

			{#if sel.r.valley && sel.hint.results.length > 1}
				<details class="mt-3 rounded-2xl bg-white/10 ring-1 ring-white/15 backdrop-blur-xl">
					<summary
						class="flex h-11 cursor-pointer list-none items-center justify-between px-4 text-[14px] font-semibold"
					>
						Other routes <span class="text-white/60">{sel.hint.results.length - 1}</span>
					</summary>
					<ul class="space-y-2.5 px-4 pb-4">
						{#each sel.hint.results.filter((x) => x.approach.id !== pick?.approach.id) as a (a.approach.id)}
							{@const at = trip?.times?.[a.approach.id]}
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
		</div>

		<!-- All resorts, fastest first -->
		<div class="mt-6">
			<p class="text-[13px] font-semibold text-white/65">
				{location.point ? 'All ski areas · fastest first' : 'All ski areas'}
			</p>
			<ul
				class="mt-2 overflow-hidden rounded-[22px] bg-white/10 ring-1 ring-white/15 backdrop-blur-xl"
				aria-label="Choose a ski area"
			>
				{#each visible as x, i (x.r.id)}
					{@const s7 = snow7(x.r)}
					<li>
						<button
							class="flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors {x.r
								.id === dest
								? 'bg-white/20'
								: 'active:bg-white/10'} {i > 0 ? 'border-t border-white/10' : ''}"
							aria-pressed={x.r.id === dest}
							onclick={() => choose(x.r.id)}
						>
							<span class="nums w-5 shrink-0 text-[13px] font-semibold text-white/50">{i + 1}</span>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-[16px] font-bold">{x.r.name}</span>
								<span class="flex items-center gap-1.5 truncate text-[12px] font-semibold text-white/70">
									<span
										class="size-2 shrink-0 rounded-full"
										style="background:{x.pick ? onImg(x.pick.worst) : 'var(--unknown-on-img)'}"
									></span>
									{x.pick ? STATUS_META[x.pick.worst].word : 'No full report'} · {x.r.area}{s7
										? ` · ${s7}″ next 7 d`
										: ''}
								</span>
							</span>
							<span class="nums shrink-0 text-right text-[16px] font-bold whitespace-nowrap">
								{#if x.t}{hm(x.t.minutes)}<span class="text-[12px] text-white/60"> min</span>{:else}<span
										class="text-white/40"
									>
										—
									</span>{/if}
							</span>
						</button>
					</li>
				{/each}
			</ul>
			{#if rows.length > 6}
				<button
					class="mt-2 h-11 w-full rounded-2xl text-[14px] font-semibold text-white/80"
					onclick={() => (showAll = !showAll)}
				>
					{showAll ? 'Show fewer' : `Show all ${rows.length}`}
				</button>
			{/if}
		</div>

		<p class="mt-3 text-[12px] leading-[16px] text-white/55">
			{#if !location.point}Set your location to rank by drive time.{:else if eta?.state === 'error'}Drive
				times unavailable right now.{:else}Ranked by typical no-traffic drive time from {location.label} (OpenStreetMap
				routing). Road status from UDOT; times don't reflect closures, weather or chain laws.{/if}
		</p>
	</div>
</section>
