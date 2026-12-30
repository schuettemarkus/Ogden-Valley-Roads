<script lang="ts">
	import { forecastBy, forecastTime } from '#lib/wx-source.ts';
	import { snow, deg } from '#lib/app/units.svelte.ts';
	// Backcountry morning report: today's Utah Avalanche Center rating for a zone,
	// what the snow stations saw overnight, the NWS mountain forecast, daylight,
	// and the roads to the trailheads. Every figure names its source and time.
	import WxIcon from '#lib/components/WxIcon.svelte';
	import { formatIsoDate } from '#lib/tz.ts';
	import { AREAS } from '#lib/regions.ts';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { region } from '#lib/app/region.svelte.ts';
	import { freshness } from '#lib/shared/freshness.ts';
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { daylight } from '#lib/sun.ts';
	import {
		densityWord,
		issueOf,
		mtDate,
		overnight,
		regionForZone,
		todayPeriods,
		windSentence
	} from '#lib/backcountry.ts';
	import StatusInfo from '#lib/components/StatusInfo.svelte';
	import AvalancheRose from '#lib/components/AvalancheRose.svelte';

	const snap = $derived(snapshot.data);
	const now = $derived(clockStore.now);
	const stale = $derived(freshness(snap, now) === 'unavailable');

	const AREA = $derived(AREAS[region.current.area]);
	const TZ = $derived(AREA.tz);
	const hm = (t: number | null | undefined) =>
		t ? new Date(t).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }) : '—';
	const dayName = (t: number) =>
		new Date(t).toLocaleDateString('en-US', {
			timeZone: TZ,
			weekday: 'short',
			month: 'short',
			day: 'numeric'
		});
	/** "5:56 AM today", "6:10 AM yesterday", "Dec 21, 6:10 AM" */
	const when = (t: number) => {
		const d = mtDate(t);
		if (d === mtDate(now)) return `${hm(t)} today`;
		if (d === mtDate(now - 86_400_000)) return `${hm(t)} yesterday`;
		if (d === mtDate(now + 86_400_000)) return `${hm(t)} tomorrow`;
		return `${new Date(t).toLocaleDateString('en-US', { timeZone: TZ, month: 'short', day: 'numeric' })}, ${hm(t)}`;
	};
	const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '±0');

	// "Before you go": ticks are kept per Mountain-time day, so they reset each morning.
	const CHECKS = [
		'Read the whole forecast, not just the rating',
		'Beacon, shovel and probe, and practice',
		'A partner, and someone who knows your plan',
		'A turnaround time before last light'
	];
	const CHECK_KEY = 'ovroads:bc-checks:v1';
	let checked = $state<number[]>([]);
	const today = $derived(mtDate(now));
	$effect(() => {
		const day = today;
		try {
			const v = JSON.parse(localStorage.getItem(CHECK_KEY) ?? 'null');
			checked = v?.day === day && Array.isArray(v.ticks) ? v.ticks : [];
		} catch {
			checked = [];
		}
	});
	function toggleCheck(i: number) {
		checked = checked.includes(i) ? checked.filter((x) => x !== i) : [...checked, i];
		try {
			localStorage.setItem(CHECK_KEY, JSON.stringify({ day: today, ticks: checked }));
		} catch {
			/* ignore */
		}
	}

	// North American danger scale colours (as used by avalanche.org).
	const SCALE = [
		{ n: 1, word: 'Low', bg: '#50B848', fg: '#111' },
		{ n: 2, word: 'Moderate', bg: '#FFF200', fg: '#111' },
		{ n: 3, word: 'Considerable', bg: '#F7941E', fg: '#111' },
		{ n: 4, word: 'High', bg: '#ED1C24', fg: '#fff' },
		{ n: 5, word: 'Extreme', bg: '#231F20', fg: '#fff' }
	];

	// Zones: yours first, then rated zones, then those without a rating.
	const zones = $derived(
		(snap?.avalanche ?? [])
			.filter((z) => (z.center ?? 'UAC') === AREA.avalancheCenterId)
			.sort(
				(a, b) =>
					Number(b.name === region.current.avalanche) - Number(a.name === region.current.avalanche) ||
					Number(b.level >= 0) - Number(a.level >= 0) ||
					a.name.localeCompare(b.name)
			)
	);
	const ZONE_KEY = 'ovroads:bc-zone:v1';
	let picked = $state<string | null>(null);
	$effect(() => {
		try {
			picked = localStorage.getItem(ZONE_KEY);
		} catch {
			/* ignore */
		}
	});
	function pick(name: string) {
		picked = name;
		try {
			localStorage.setItem(ZONE_KEY, name);
		} catch {
			/* ignore */
		}
	}
	// A remembered zone that no longer exists in the feed falls back to your region's.
	const zoneName = $derived(
		picked && zones.some((z) => z.name === picked) ? picked : region.current.avalanche
	);
	const zone = $derived(zones.find((z) => z.name === zoneName) ?? null);
	const zr = $derived(regionForZone(zoneName, region.current));
	const issue = $derived(issueOf(zone, now));
	const level = $derived(zone && zone.level >= 1 ? SCALE[zone.level - 1] : null);

	const night = $derived(snap && zr ? overnight(snap.snow ?? [], zr.snotel) : null);
	const wx = $derived(snap && zr ? snap.weather[zr.weather] : null);
	const periods = $derived(wx?.forecast ? todayPeriods(wx.forecast.periods, now) : null);
	const wind = $derived(periods?.day ? windSentence(periods.day.detailedForecast) : null);
	const snowDays = $derived.by(() => {
		if (!snap || !zr) return null;
		const pts = zr.storm.map((k) => snap.weather[k]).filter((w) => w?.snow7d?.days?.length);
		if (!pts.length) return null;
		const top = pts.sort((a, b) => b!.snow7d!.inches - a!.snow7d!.inches)[0]!;
		const days = top.snow7d!.days!.slice(0, 7);
		return {
			name: top.name,
			days,
			total: top.snow7d!.inches,
			max: Math.max(1, ...days.map((d) => d.inches))
		};
	});
	const alerts = $derived(
		snap && zr
			? [
					...new Map(
						[zr.weather, ...zr.storm].flatMap((k) => snap.weather[k]?.alerts ?? []).map((a) => [a.event, a])
					).values()
				]
			: []
	);
	const sun = $derived(wx ? daylight(now, wx.lat, wx.lon) : null);
	/** "Wed 5 AM" in the region's time zone. */
	const untilText = (iso: string) =>
		new Date(iso).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', timeZone: TZ });
	const roads = $derived(
		snap && zr
			? zr.access
					.map((a) => ({ a, c: snap.corridors.find((x) => x.id === a.id) }))
					.filter((x) => x.c && CORRIDOR_BY_ID[x.a.id])
			: []
	);
	// UDOT road weather stations on those roads, freshest reading within 3 h.
	const rwis = $derived(
		snap && zr
			? snap.stations
					.filter(
						(s) =>
							zr.access.some((a) => a.id === s.corridorId) &&
							s.lastUpdated !== null &&
							now - s.lastUpdated < 3 * 3_600_000 &&
							(s.airTemp !== null || s.windSpeed !== null)
					)
					.slice(0, 3)
			: []
	);
</script>

<svelte:head>
	<title>{AREA.name} backcountry morning report — avalanche danger, overnight snow — UT Roads</title>
</svelte:head>

<h1 class="tight mt-4 text-[32px] leading-[36px] font-bold">Backcountry</h1>

{#if !snap}
	<div class="mt-6 space-y-3" aria-busy="true" aria-label="Loading">
		<div class="skeleton h-72 w-full rounded-[32px]"></div>
		{#each [0, 1] as i (i)}<div class="skeleton h-36 w-full rounded-3xl"></div>{/each}
	</div>
{:else}
	<!-- Morning report hero -->
	<section
		data-tour="backcountry"
		class="relative mt-4 overflow-hidden rounded-[32px] bg-gradient-to-b from-[#0b1c3d] to-[#071226] p-5 text-white shadow-[var(--shadow-lg)] lg:p-7"
		aria-labelledby="report-title"
	>
		<div class="flex items-baseline justify-between gap-3">
			<h2 id="report-title" class="text-[13px] font-semibold tracking-wide text-white/60 uppercase">
				Morning report
			</h2>
			<p class="nums text-[13px] text-white/60">{dayName(now)}</p>
		</div>

		<div
			class="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 lg:-mx-7 lg:px-7"
			role="group"
			aria-label="Avalanche zone"
		>
			{#each zones as z (z.name)}
				<button
					class="flex h-9 shrink-0 items-center gap-2 rounded-full pr-3.5 pl-1.5 text-[14px] font-semibold transition-colors {z.name ===
					zoneName
						? 'bg-white text-[#0b1c3d]'
						: 'bg-white/10 text-white/85 hover:bg-white/15'}"
					aria-pressed={z.name === zoneName}
					onclick={() => pick(z.name)}
				>
					<span
						class="nums flex size-6 items-center justify-center rounded-full text-[12px] font-extrabold"
						style="background:{z.level >= 1
							? SCALE[z.level - 1].bg
							: 'rgb(255 255 255 / 0.18)'};color:{z.level >= 1 ? SCALE[z.level - 1].fg : 'currentColor'}"
						aria-hidden="true"
					>
						{z.level >= 1 ? z.level : '–'}
					</span>{z.name}
				</button>
			{/each}
		</div>

		{#if zone && level}
			<div class="mt-6 flex items-center gap-4">
				<span
					class="nums flex size-[84px] shrink-0 items-center justify-center rounded-[26px] text-[44px] font-extrabold shadow-[0_8px_30px_-6px_rgb(0_0_0_/_0.5)]"
					style="background:{level.bg};color:{level.fg}"
					aria-hidden="true"
				>
					{level.n}
				</span>
				<div class="min-w-0">
					<p class="tight text-[34px] leading-[38px] font-extrabold">{level.word}</p>
					<p class="mt-1 text-[14px] text-white/70">
						Avalanche danger · {zone.name} mountains
					</p>
				</div>
			</div>

			<!-- 1–5 scale with today's level marked -->
			<div class="mt-5" aria-label="Danger {level.n} of 5 on the North American scale">
				<div class="flex gap-1" aria-hidden="true">
					{#each SCALE as s (s.n)}
						<span
							class="h-2 flex-1 rounded-full transition-opacity"
							style="background:{s.bg};opacity:{s.n === level.n ? 1 : 0.28}"
						></span>
					{/each}
				</div>
				<div class="mt-1.5 flex justify-between text-[11px] text-white/65" aria-hidden="true">
					<span>Low</span><span>Moderate</span><span>Considerable</span><span>High</span><span>Extreme</span>
				</div>
			</div>
		{:else}
			<p class="tight mt-6 text-[28px] font-extrabold">No rating issued</p>
			<p class="mt-1 text-[14px] text-white/70">
				{zone?.name ?? zoneName} has no danger rating today. Watch for signs of unstable snow, and check the
				{AREA.avalancheCenter} before you go.
			</p>
		{/if}

		{#if issue.state === 'today'}
			<p class="mt-4 text-[13px] text-white/60">
				{AREA.avalancheCenter} · issued {when(issue.issuedAt)}{issue.until
					? ` · good until ${when(issue.until)}`
					: ''}
			</p>
		{:else if issue.state === 'earlier'}
			<p class="mt-4 rounded-2xl bg-[#f7c948]/15 px-4 py-3 text-[14px] leading-[19px] text-[#ffe08a]">
				<b>Today's forecast isn't out yet.</b> This is the rating issued {when(issue.issuedAt)}.
				{AREA.id === 'utah'
					? 'UAC usually posts the new one between 6 and 7:30 AM — we check every 10 minutes.'
					: 'The new one usually posts in the early morning — we check every 10 to 30 minutes.'}
			</p>
		{/if}

		{#if zone?.warning}
			<p class="mt-3 rounded-2xl bg-[#ED1C24]/20 px-4 py-3 text-[14px] font-semibold text-[#ffb3b3]">
				⚠ {zone.warning} in effect — read it before you go.
			</p>
		{/if}
		<!-- NWS alerts, one line each: what it is and when it ends (the full text is on weather.gov). -->
		{#each alerts as a (a.id)}
			<p
				class="mt-3 flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-2.5 text-[14px] leading-[19px]"
				title={a.headline ?? a.event}
			>
				<span aria-hidden="true">⚠</span>
				<b>{a.event}</b>
				{#if a.ends}<span class="nums text-white/70">· until {untilText(a.ends)}</span>{/if}
			</p>
		{/each}

		{#if zone?.rose && Object.keys(zone.rose).length}
			<div class="mt-5"><AvalancheRose rose={zone.rose} label="{zone.name} mountains" /></div>
		{/if}

		{#if zone?.travelAdvice}
			<p class="mt-4 text-[16px] leading-[23px] text-white/90">{zone.travelAdvice}</p>
		{/if}

		{#if zone}
			<a
				href={zone.link}
				data-plain
				class="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-white/12 px-5 text-[15px] font-semibold ring-1 ring-white/20 hover:bg-white/18"
			>
				Read the full forecast
				<svg
					viewBox="0 0 24 24"
					class="size-4"
					fill="none"
					stroke="currentColor"
					stroke-width="2.4"
					stroke-linecap="round"
					aria-hidden="true"
				>
					<path d="M7 17 17 7M9 7h8v8" />
				</svg>
				<span class="sr-only">(opens in new tab)</span>
			</a>
		{/if}
	</section>

	{#if zr}
		<div class="mt-4 grid gap-3 lg:grid-cols-2">
			<!-- Overnight -->
			{#if night && night.stations.length}
				<section class="card rounded-3xl p-5" aria-labelledby="overnight">
					<h2 id="overnight" class="tight text-[19px] font-bold">Overnight</h2>
					<div class="mt-3 grid grid-cols-3 gap-2.5">
						<div>
							<p class="text-[12px] font-semibold text-ink-3">New snow, 24 h</p>
							<p
								class="nums tight mt-0.5 text-[30px] leading-[34px] font-extrabold"
								style={night.newSnow ? 'color:var(--brand)' : ''}
							>
								{night.newSnow ? `${snow(night.newSnow.inches)}` : snow(0)}
							</p>
							<p class="truncate text-[12px] text-ink-2">
								{night.newSnow ? night.newSnow.station.name : 'none measured'}
							</p>
						</div>
						<div>
							<p class="text-[12px] font-semibold text-ink-3">Overnight low</p>
							<p class="nums tight mt-0.5 text-[30px] leading-[34px] font-extrabold">
								{night.low ? deg(night.low.f) : '—'}
							</p>
							<p class="truncate text-[12px] text-ink-2">
								{night.low
									? `${night.low.station.name}${night.low.at ? ` · ${hm(night.low.at)}` : ''}`
									: 'no reading'}
							</p>
						</div>
						<div>
							<p class="text-[12px] font-semibold text-ink-3">Up high now</p>
							<p class="nums tight mt-0.5 text-[30px] leading-[34px] font-extrabold">
								{night.upper ? deg(night.upper.f) : '—'}
							</p>
							<p class="truncate text-[12px] text-ink-2">
								{night.upper
									? `${night.upper.change !== null ? `${signed(night.upper.change)}° vs yesterday · ` : ''}${night.upper.station.elevationFt.toLocaleString()} ft`
									: 'no reading'}
							</p>
						</div>
					</div>
					{#if night.water}
						<p class="mt-3 rounded-2xl bg-[var(--unknown-bg)] px-3.5 py-2.5 text-[14px]">
							<b class="nums">{snow(night.water.inches)}</b> of new snow water{#if night.water.densityPct !== null}
								— <b class="nums">{night.water.densityPct}%</b> density, {densityWord(
									night.water.densityPct
								)}{/if}
						</p>
					{/if}

					<table class="mt-3 w-full text-[13px]">
						<caption class="sr-only">Snow stations</caption>
						<thead class="text-left text-[11px] text-ink-3">
							<tr>
								<th class="py-1 font-semibold">Station</th>
								<th class="py-1 text-right font-semibold">Depth</th>
								<th class="py-1 text-right font-semibold">24 h</th>
								<th class="py-1 text-right font-semibold">Temp</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-line">
							{#each night.stations as s (s.triplet)}
								{@const d = s.overnight?.depthChange24hIn ?? s.depthChange24h}
								<tr>
									<td class="py-1.5">
										{s.name} <span class="nums text-ink-3">{s.elevationFt.toLocaleString()} ft</span>
									</td>
									<td class="nums py-1.5 text-right font-semibold">
										{snow(s.depthIn)}
									</td>
									<td
										class="nums py-1.5 text-right"
										style={d && d >= 1 ? 'color:var(--brand);font-weight:700' : ''}
									>
										{d == null ? '—' : `${d > 0 ? '+' : d < 0 ? '−' : '±'}${snow(Math.abs(d))}`}
									</td>
									<td class="nums py-1.5 text-right">{s.tempF === null ? '—' : deg(Math.round(s.tempF))}</td>
								</tr>
							{/each}
						</tbody>
					</table>
					<p class="mt-2 text-[12px] text-ink-3">
						NRCS SNOTEL, hourly · latest reading {night.readAt ? when(night.readAt) : '—'}. Depth change isn't
						snowfall: new snow settles and sensors vary by about an inch.
					</p>
				</section>
			{/if}

			<!-- Today -->
			{#if periods?.day || periods?.night}
				<section class="card rounded-3xl p-5" aria-labelledby="today">
					<h2 id="today" class="tight text-[19px] font-bold">Today in the mountains</h2>
					{#if periods.day}
						<div class="mt-3 flex items-end justify-between gap-3">
							<div class="min-w-0">
								<WxIcon text={periods.day.shortForecast} size={52} />
								{#if wind}<p class="mt-1 text-[14px] text-ink-2">{wind}</p>{/if}
							</div>
							<div class="shrink-0 text-right">
								<p class="nums tight text-[34px] leading-[36px] font-extrabold">
									{deg(periods.day.temperature)}
								</p>
								<p class="text-[12px] text-ink-3">high</p>
							</div>
						</div>
						{#if periods.day.precipChance}
							<p class="mt-2 text-[13px] text-ink-2">
								<span class="nums font-semibold">{periods.day.precipChance}%</span> chance of precipitation
							</p>
						{/if}
					{/if}
					{#if periods.night}
						<p class="mt-3 border-t border-line pt-3 text-[14px]">
							<b>{periods.night.name}:</b>
							<WxIcon text={periods.night.shortForecast} night size={22} /> low
							<span class="nums">{deg(periods.night.temperature)}</span>
						</p>
					{/if}
					{#if snowDays}
						<div class="mt-4 rounded-2xl bg-[var(--unknown-bg)] px-3.5 pt-2.5 pb-2">
							<p class="text-[13px] text-ink-2">
								<b class="nums text-ink">{snow(Math.round(snowDays.total))}</b> of snow in the next 7 days
							</p>
							<table class="mt-2 w-full table-fixed">
								<caption class="sr-only">Forecast snow by day, {snowDays.name}</caption>
								<tbody>
									<tr class="h-14 align-bottom">
										{#each snowDays.days as d (d.date)}
											<td class="px-[3px]">
												<span class="nums block text-center text-[11px] font-bold text-ink-2">
													{d.inches >= 1 ? `${snow(Math.round(d.inches))}` : ''}
												</span>
												<span
													class="mt-0.5 block rounded-t-[4px]"
													style="height:{Math.max(
														3,
														(d.inches / snowDays.max) * 30
													)}px;background:{d.inches >= 1 ? 'var(--brand)' : 'var(--color-line)'}"
													aria-hidden="true"
												></span>
												<span class="sr-only">{Math.round(d.inches)} inches</span>
											</td>
										{/each}
									</tr>
									<tr>
										{#each snowDays.days as d (d.date)}
											<th scope="col" class="pt-1 text-center text-[11px] font-normal text-ink-3">
												{formatIsoDate(d.date, { weekday: 'short' })}
											</th>
										{/each}
									</tr>
								</tbody>
							</table>
						</div>
					{/if}
					<p class="mt-2 text-[12px] text-ink-3">
						{forecastBy(wx)}, {wx?.name}{forecastTime(wx)
							? ` · updated ${when(forecastTime(wx)!)}`
							: ''}{snowDays ? ` · snow totals for ${snowDays.name}` : ''}
					</p>
				</section>
			{/if}

			<!-- Daylight -->
			{#if sun?.sunrise && sun.sunset}
				<section class="card rounded-3xl p-5" aria-labelledby="daylight">
					<div class="flex items-baseline justify-between gap-3">
						<h2 id="daylight" class="tight text-[19px] font-bold">Daylight</h2>
						{#if sun.minutes}
							<p class="nums text-[13px] text-ink-2">
								{Math.floor(sun.minutes / 60)} h {sun.minutes % 60} m of sun
							</p>
						{/if}
					</div>
					<!-- Day bar: first light → last light, with sunrise and sunset marked -->
					{#if sun.firstLight && sun.lastLight}
						{@const span = sun.lastLight - sun.firstLight}
						{@const pos = (t: number) => Math.min(100, Math.max(0, ((t - sun.firstLight!) / span) * 100))}
						<div
							class="relative mt-4 h-3 rounded-full bg-gradient-to-r from-[#33415c] via-[#f9c74f] to-[#33415c]"
							aria-hidden="true"
						>
							{#if now > sun.firstLight && now < sun.lastLight}
								<span
									class="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 ring-[#f59e0b]"
									style="left:{pos(now)}%"
								></span>
							{/if}
						</div>
					{/if}
					<dl class="mt-3 grid grid-cols-4 gap-2 text-center">
						{#each [['First light', sun.firstLight], ['Sunrise', sun.sunrise], ['Sunset', sun.sunset], ['Last light', sun.lastLight]] as [k, v] (k)}
							<div>
								<dt class="text-[11px] text-ink-3">{k}</dt>
								<dd class="nums text-[15px] font-bold">{hm(v as number | null)}</dd>
							</div>
						{/each}
					</dl>
					<p class="mt-2 text-[12px] text-ink-3">
						Calculated for {wx?.name}. First and last light are civil twilight; ridgelines see the sun earlier
						than valleys.
					</p>
				</section>
			{/if}

			<!-- Getting there -->
			{#if roads.length}
				<section class="card rounded-3xl p-5" aria-labelledby="access">
					<h2 id="access" class="tight text-[19px] font-bold">Getting there</h2>
					<ul class="mt-2 divide-y divide-line">
						{#each roads as { a, c } (a.id)}
							<li class="relative flex items-center justify-between gap-3 py-3">
								<a href="/corridor/{a.id}" class="min-w-0 after:absolute after:inset-0 after:content-['']">
									<p class="font-semibold">{a.area}</p>
									<p class="text-[13px] text-ink-2">
										{CORRIDOR_BY_ID[a.id].name} · {CORRIDOR_BY_ID[a.id].route}
									</p>
								</a>
								<StatusInfo c={c!} {stale} />
							</li>
						{/each}
					</ul>
					{#if rwis.length}
						<div class="mt-2 grid gap-2 sm:grid-cols-2">
							{#each rwis as s (s.id)}
								<div class="rounded-2xl bg-[var(--unknown-bg)] px-3.5 py-2.5 text-[13px]">
									<p class="truncate font-semibold">{s.name}</p>
									<p class="nums text-ink-2">
										{s.airTemp !== null ? `${deg(s.airTemp)}` : ''}{s.windSpeed !== null
											? ` · wind ${Math.round(s.windSpeed)} mph${s.windDirection ? ` ${s.windDirection}` : ''}${s.windGust ? `, gusts ${Math.round(s.windGust)}` : ''}`
											: ''} · {hm(s.lastUpdated)}
									</p>
								</div>
							{/each}
						</div>
						<p class="mt-2 text-[12px] text-ink-3">UDOT road weather stations, at road level.</p>
					{/if}
					<p class="mt-2 text-[12px] text-ink-3">
						{AREA.roads} road status. {AREA.id === 'bc' ? 'Forest service' : 'Forest Service and county'} trailhead
						roads aren't covered.
					</p>
				</section>
			{/if}
		</div>
	{:else}
		<p class="card mt-4 rounded-3xl p-5 text-[14px] text-ink-2">
			Overnight snow, the mountain forecast and trailhead roads are shown for the zones that cover UT Roads
			regions: Ogden, Salt Lake, Provo and Logan.
		</p>
	{/if}

	<!-- Before you go -->
	<section class="card mt-3 rounded-3xl p-5" aria-labelledby="checklist">
		<h2 id="checklist" class="tight text-[19px] font-bold">Before you go</h2>
		<p class="mt-0.5 text-[13px] text-ink-3">Tap to check off. It resets every morning.</p>
		<ul class="mt-3 grid gap-2 sm:grid-cols-2">
			{#each CHECKS as c, i (c)}
				<li>
					<label
						class="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 text-[15px] ring-1 ring-line transition-colors has-[:checked]:bg-[var(--unknown-bg)] has-[:checked]:text-ink-2"
					>
						<input
							type="checkbox"
							class="size-5 shrink-0 accent-[var(--brand)]"
							checked={checked.includes(i)}
							onchange={() => toggleCheck(i)}
						/>
						{c}
					</label>
				</li>
			{/each}
		</ul>
		{#if checked.length === CHECKS.length}
			<p class="mt-3 text-[14px] font-semibold" role="status">All set. Have a good tour.</p>
		{/if}
	</section>

	<p class="mt-6 text-[12px] leading-[17px] text-ink-3">
		Danger ratings and travel advice: {AREA.avalancheCenter}{AREA.id === 'bc' ? '' : ' via avalanche.org'}.
		Snow: {AREA.id === 'bc' ? 'resort reports and the Open-Meteo model' : 'NRCS SNOTEL'}. Weather: {AREA.id ===
		'bc'
			? 'Open-Meteo model; warnings from Environment Canada'
			: 'National Weather Service'}. Roads: {AREA.roads}. UT Roads is an independent app — the forecast, not
		this summary, is the authority.
	</p>
{/if}
