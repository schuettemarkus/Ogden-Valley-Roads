<script lang="ts">
	// "Heading to" — every Utah ski area ranked by the drive time of its
	// recommended route. The time opens the trip in the device's navigation app;
	// tap the name to expand forecast, snow outlook, parking and cameras.
	import { PASSES, RESORTS, RESORT_BY_ID, passesFor, type Pass } from '#lib/resorts.ts';
	import { inValley, pickTrip, routeHint, type ResortId } from '#lib/shared/routes.ts';
	import { location } from '#lib/app/location.svelte.ts';
	import { etas, trips } from '#lib/app/trip.svelte.ts';
	import { region } from '#lib/app/region.svelte.ts';
	import { favResorts } from '#lib/app/favorites.svelte.ts';
	import StarButton from './StarButton.svelte';
	import ResortDetail from './ResortDetail.svelte';
	import { frac, reportFor, snow3d, statusColor, statusWord } from '#lib/resort-report.ts';
	import type { Snapshot, Status } from '#lib/shared/types.ts';

	let { snap, stale }: { snap: Snapshot; stale: boolean } = $props();

	const SORT_KEY = 'ovroads:sort:v1';
	// Rank by drive time, or by NWS forecast snow over the next 7 days ("powder finder").
	let sortBy = $state<'time' | 'snow'>('time');
	$effect(() => {
		try {
			if (localStorage.getItem(SORT_KEY) === 'snow') sortBy = 'snow';
		} catch {
			/* ignore */
		}
		// The storm banner asks for "Most snow" even when this list is already on screen.
		const onSort = (e: Event) => {
			const v = (e as CustomEvent).detail;
			if (v === 'snow' || v === 'time') sortBy = v;
		};
		window.addEventListener('ovroads:sort', onSort);
		return () => window.removeEventListener('ovroads:sort', onSort);
	});
	function setSort(v: 'time' | 'snow') {
		sortBy = v;
		try {
			localStorage.setItem(SORT_KEY, v);
		} catch {
			/* ignore */
		}
	}
	// Pass filter: only the ski areas on your Epic or Ikon pass.
	const PASS_KEY = 'ovroads:pass:v1';
	let pass = $state<Pass | null>(null);
	$effect(() => {
		try {
			const v = localStorage.getItem(PASS_KEY);
			if (v === 'epic' || v === 'ikon') pass = v;
		} catch {
			/* ignore */
		}
	});
	function setPass(v: Pass | null) {
		pass = pass === v ? null : v;
		try {
			if (pass) localStorage.setItem(PASS_KEY, pass);
			else localStorage.removeItem(PASS_KEY);
		} catch {
			/* ignore */
		}
	}
	const snow7 = (id: ResortId) => snap.weather[RESORT_BY_ID[id].nws]?.snow7d?.inches ?? null;
	// Every ski area starts collapsed; tap one to open it.
	let open = $state<ResortId | null>(null);
	let showAll = $state(false);
	function toggle(id: ResortId) {
		open = open === id ? null : id;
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
			const trip = r.valley ? trips.get(location.point, r.id) : null;
			const hint = routeHint(r.id, snap.corridors, { inValley: valley, fastest: trip?.fastest });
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
	// Default list: starred ski areas plus everything within a 2-hour drive.
	// Before drive times load, show the first few (this region's first).
	const NEAR_MIN = 120;
	const timed = $derived(rows.some((x) => x.t));
	const near = $derived(
		timed
			? rows.filter((x) => favResorts.has(x.r.id) || (x.t && x.t.minutes <= NEAR_MIN))
			: rows.slice(0, Math.max(6, favResorts.ids.length + 3))
	);
	const onPass = $derived(pass ? rows.filter((x) => PASSES[pass!].resortIds.includes(x.r.id)) : null);
	const visible = $derived(
		onPass
			? onPass
			: showAll
				? rows
				: open && !near.some((x) => x.r.id === open)
					? rows.filter((x) => near.includes(x) || x.r.id === open)
					: near
	);
	const hiddenCount = $derived(onPass ? 0 : rows.length - near.length);

	// Header: "Heading to" + ski area names, rotating: your pass's ski areas when a
	// pass is picked, else your region's (in list order), else the nearest.
	// Short names in the rotor so every one fits on the line ("Woodward", not "Woodward Park City").
	const SHORT: Partial<Record<ResortId, string>> = { woodward: 'Woodward' };
	const names = $derived.by(() => {
		const mine = onPass ?? rows.filter((x) => region.current.resortIds.includes(x.r.id));
		return (mine.length ? mine : near).slice(0, 8).map((x) => SHORT[x.r.id] ?? x.r.name);
	});
	let tick = $state(0);
	let reduce = $state(false);
	$effect(() => {
		reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (reduce) return;
		const id = setInterval(() => tick++, 2600);
		return () => clearInterval(id);
	});
	const rotating = $derived(names.length ? names[tick % names.length] : '');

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

	/**
	 * Open the trip in the device's own navigation app: Apple Maps on iPhone, iPad
	 * and Mac, the default `geo:` handler on Android (Google Maps, Waze…), else
	 * Google Maps directions in the browser.
	 */
	function navUrl(r: (typeof RESORTS)[number]) {
		const from = location.point;
		const d = `${r.dest.lat},${r.dest.lon}`;
		const ua = navigator.userAgent;
		if (/iPhone|iPad|iPod|Macintosh/.test(ua))
			return `https://maps.apple.com/?daddr=${d}&dirflg=d${from ? `&saddr=${from.lat},${from.lon}` : ''}`;
		if (/Android/.test(ua)) return `geo:${d}?q=${d}(${encodeURIComponent(r.name)})`;
		const g = new URL('https://www.google.com/maps/dir/');
		g.searchParams.set('api', '1');
		if (from) g.searchParams.set('origin', `${from.lat},${from.lon}`);
		g.searchParams.set('destination', d);
		g.searchParams.set('travelmode', 'driving');
		return g.toString();
	}
</script>

<section
	data-tour="resorts"
	id="resorts"
	class="relative scroll-mt-24 overflow-hidden rounded-[32px] text-white shadow-[var(--shadow-lg)]"
	aria-labelledby="trip-title"
>
	<div class="absolute inset-0 bg-gradient-to-b from-[#0b1c3d] to-[#071226]" aria-hidden="true"></div>

	<div class="relative p-4 lg:p-6">
		<div class="@container flex items-center justify-between gap-3 px-1">
			<!-- One line at one size: the font scales with the card width so the longest
			     name ("Powder Mountain?") always fits, and nothing reflows as names rotate. -->
			<h2
				id="trip-title"
				class="tight min-w-0 flex-1 overflow-hidden leading-[1.2] font-bold whitespace-nowrap"
				style="font-size:min(28px, 100cqw / 14)"
			>
				Heading to{#if rotating}{' '}{#key rotating}<span
							class="rotor inline-block text-[#9cc4ff]"
							aria-hidden="true"
						>
							{rotating}?
						</span>{/key}{:else}?{/if}
			</h2>
		</div>
		<div class="mt-3 flex items-center justify-between gap-3 px-1">
			<p class="min-w-0 text-[13px] text-white/65">
				{pass ? `${PASSES[pass].name} Pass ski areas · ` : ''}{sortBy === 'snow'
					? 'Most 7-day snow first (NWS)'
					: location.exact
						? 'Fastest first, from your exact location'
						: location.point
							? `Fastest first, from ${location.label}`
							: 'Set your location (top bar) to rank by drive time'}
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

		<div class="mt-3 flex items-center gap-2 px-1" role="group" aria-label="Filter by pass">
			<span class="text-[12px] font-semibold text-white/55">Pass</span>
			{#each Object.entries(PASSES) as [k, p] (k)}
				<button
					class="h-8 rounded-full px-3.5 text-[13px] font-semibold ring-1 transition-colors {pass === k
						? 'bg-white text-[#0b1c3d] ring-white'
						: 'text-white/85 ring-white/20 hover:bg-white/10'}"
					aria-pressed={pass === k}
					onclick={() => setPass(k as Pass)}
				>
					{p.name}<span class="nums ml-1.5 opacity-60">{p.resortIds.length}</span>
				</button>
			{/each}
			{#if pass}
				<button
					class="h-8 px-2 text-[13px] font-semibold text-white/60 underline-offset-2 hover:underline"
					onclick={() => setPass(null)}
				>
					All ski areas
				</button>
			{/if}
		</div>

		<ul class="mt-4 space-y-2" aria-label="Ski areas">
			{#each visible as x (x.r.id)}
				{@const isOpen = open === x.r.id}
				{@const rep = reportFor(snap, x.r.id)}
				{@const s3 = snow3d(snap, x.r.id)}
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
								<!-- Resort (Ski Utah, resort-reported) -->
								<span class="mt-0.5 flex items-center gap-1.5 text-[12px] font-semibold text-white/85">
									<span class="size-2 shrink-0 rounded-full" style="background:{statusColor(rep)}"></span>
									<span class="truncate">
										{statusWord(rep)}{rep?.status === 'open' && rep.lifts
											? ` · ${frac(rep.lifts)} lifts`
											: ''}{rep?.status === 'open' && rep.runs ? ` · ${frac(rep.runs)} runs` : ''}
									</span>
								</span>
								<!-- Roads (UDOT) and snow -->
								<span class="mt-0.5 flex items-center gap-1.5 text-[12px] text-white/60">
									<svg
										viewBox="0 0 24 24"
										class="size-3.5 shrink-0"
										style="color:{x.pick ? onImg(x.pick.worst) : onImg('CLOSED')}"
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
										{ROAD[x.pick ? x.pick.worst : 'CLOSED']}{rep?.baseIn != null
											? ` · ${rep.baseIn}″ base`
											: ''}{s3 != null && s3 >= 1 ? ` · ❄ ${s3}″ next 3 d` : ''}
									</span>
								</span>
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
						<!-- Drive time = one tap to navigate in the phone's maps app. -->
						{#if x.t}
							<a
								href={navUrl(x.r)}
								data-plain
								target="_blank"
								rel="noopener"
								class="mr-3 flex shrink-0 items-center gap-2 rounded-2xl bg-white/12 py-1.5 pr-3 pl-2 ring-1 ring-white/20 hover:bg-white/18 active:scale-[0.97]"
								aria-label="Navigate to {x.r.name}: {hm(x.t.minutes)}, {x.t.miles} miles"
							>
								<!-- Road-sign "directions" mark: blue diamond, turn-right arrow. -->
								<svg viewBox="0 0 24 24" class="size-[26px] shrink-0" aria-hidden="true">
									<rect
										x="4.2"
										y="4.2"
										width="15.6"
										height="15.6"
										rx="3"
										transform="rotate(45 12 12)"
										fill="#3f86f5"
									/>
									<path
										d="M9 15.5v-3a1.5 1.5 0 0 1 1.5-1.5H15"
										fill="none"
										stroke="#fff"
										stroke-width="2"
										stroke-linecap="round"
										stroke-linejoin="round"
									/>
									<path
										d="m13 8.8 2.3 2.2-2.3 2.2"
										fill="none"
										stroke="#fff"
										stroke-width="2"
										stroke-linecap="round"
										stroke-linejoin="round"
									/>
								</svg>
								<span class="flex flex-col items-end">
									<span class="nums text-[17px] leading-[21px] font-extrabold">{hm(x.t.minutes)}</span>
									<span class="nums text-[11px] leading-[14px] text-white/65">
										{x.t.miles} mi{sortBy === 'snow' && snow7(x.r.id) !== null
											? ` · ❄ ${Math.round(snow7(x.r.id)!)}″`
											: ''}
									</span>
								</span>
							</a>
						{:else if sortBy === 'snow' && snow7(x.r.id) !== null}
							<span class="nums mr-4 text-[18px] font-extrabold text-[#9cc4ff]">
								❄ {Math.round(snow7(x.r.id)!)}″
							</span>
						{:else if location.point}
							<span class="mr-4 block h-5 w-12 animate-pulse rounded bg-white/15"></span>
						{/if}
					</div>

					{#if isOpen}
						<div class="border-t border-white/10 px-4 pt-4 pb-5">
							<ResortDetail r={x.r} {snap} />
						</div>
					{/if}
				</li>
			{/each}
		</ul>

		{#if hiddenCount > 0}
			<button
				class="mt-2 h-11 w-full rounded-2xl text-[14px] font-semibold text-white/80"
				aria-expanded={showAll}
				onclick={() => (showAll = !showAll)}
			>
				{showAll
					? 'Show fewer'
					: timed
						? `${hiddenCount} more ski area${hiddenCount === 1 ? '' : 's'} over 2 hours away`
						: `Show all ${rows.length} ski areas`}
			</button>
		{/if}

		<p class="mt-2 px-1 text-[11px] leading-[15px] text-white/50">
			{#if eta?.state === 'error'}Drive times unavailable right now.{:else}Times are the fastest no-traffic
				route from your location (OpenStreetMap routing). A slower canyon is suggested only when UDOT reports
				a closure or issue on the fast one. Times don't reflect weather or chain laws.{/if}
		</p>
	</div>
</section>

<style>
	.rotor {
		animation: rotor-in 420ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	@keyframes rotor-in {
		from {
			transform: translateY(70%);
			opacity: 0;
		}
		to {
			transform: none;
			opacity: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.rotor {
			animation: none;
		}
	}
</style>
