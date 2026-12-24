<script lang="ts">
	// Welcome / landing page: every region at a glance, statewide road updates, where the
	// snow is coming and avalanche danger by zone. All from the live snapshot.
	import { goto } from '$app/navigation';
	import { REGIONS, type RegionId } from '#lib/regions.ts';
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { RESORTS } from '#lib/resorts.ts';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { region } from '#lib/app/region.svelte.ts';
	import { location } from '#lib/app/location.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { freshness } from '#lib/shared/freshness.ts';
	import { isSeasonallyClosed, summarize } from '#lib/shared/status.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';
	import type { CorridorStatus, Status } from '#lib/shared/types.ts';
	import { install } from '#lib/app/install.svelte.ts';
	import { onboarding } from '#lib/app/onboarding.svelte.ts';

	const snap = $derived(snapshot.data);
	const stale = $derived(freshness(snap, clockStore.now) === 'unavailable');
	const color = (s: Status) => (stale ? 'var(--unknown)' : STATUS_META[s].color);
	const byId = $derived(new Map<string, CorridorStatus>((snap?.corridors ?? []).map((c) => [c.id, c])));
	const live = (id: string) => {
		const c = byId.get(id);
		return c && !isSeasonallyClosed(c, CORRIDOR_BY_ID[id]) ? c : null;
	};

	const cards = $derived(
		REGIONS.map((r) => {
			const roads = r.corridorIds.map((id) => ({ id, c: byId.get(id) ?? null }));
			const statuses = r.corridorIds.map(live).filter((c): c is CorridorStatus => !!c);
			const avy = snap?.avalanche?.find((z) => z.name === r.avalanche) ?? null;
			const snow = Math.max(
				-1,
				...r.storm.map((k) => snap?.weather[k]?.snow7d?.inches ?? -1).filter((x) => x >= 0)
			);
			const wx = snap?.weather[r.weather]?.forecast?.periods[0] ?? null;
			return { r, roads, statuses, avy, snow, wx };
		})
	);

	// Every road covered (each once), with its region.
	const allIds = $derived([...new Set(REGIONS.flatMap((r) => r.corridorIds))]);
	const overall = $derived(
		summarize(
			allIds
				.map(live)
				.filter((c): c is CorridorStatus => !!c)
				.map((c) => c.status)
		)
	);
	const ISSUE: Status[] = ['CLOSED', 'RESTRICTED', 'DELAYS', 'CAUTION'];
	const issues = $derived(
		allIds
			.map(live)
			.filter((c): c is CorridorStatus => !!c && ISSUE.includes(c.status))
			.sort((a, b) => ISSUE.indexOf(a.status) - ISSUE.indexOf(b.status))
			.map((c) => ({ c, region: REGIONS.find((r) => r.corridorIds.includes(c.id))! }))
	);
	const snowiest = $derived(
		RESORTS.map((x) => ({
			x,
			inches: snap?.weather[x.nws]?.snow7d?.inches ?? null,
			region: REGIONS.find((r) => r.resortIds.includes(x.id)) ?? null
		}))
			.filter((y): y is typeof y & { inches: number } => y.inches !== null)
			.sort((a, b) => b.inches - a.inches)
			.slice(0, 5)
	);

	function open(id: RegionId) {
		region.choose(id);
		goto('/resorts');
	}
	let email = $state('');
	let signup = $state<'idle' | 'working' | 'done'>('idle');
	let signupError = $state<string | null>(null);
	async function join(e: SubmitEvent) {
		e.preventDefault();
		signup = 'working';
		signupError = null;
		try {
			const r = await fetch('/api/signup', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email, source: 'welcome' })
			});
			if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? 'Something went wrong.');
			signup = 'done';
		} catch (err) {
			signupError = err instanceof Error ? err.message : 'Something went wrong.';
			signup = 'idle';
		}
	}

	function useLocation() {
		region.choose(null);
		location.detect();
		goto('/resorts');
	}
</script>

<svelte:head>
	<title>UT Roads — live Utah canyon & ski-area road status, snow and avalanche danger</title>
</svelte:head>

<!-- Hero -->
<section
	class="relative overflow-hidden rounded-[32px] px-5 pt-7 pb-6 text-white shadow-[var(--shadow-lg)] lg:px-8"
	style="background:var(--band)"
	aria-labelledby="ut-title"
>
	<svg
		viewBox="0 0 1200 300"
		class="pointer-events-none absolute inset-x-0 bottom-0 w-full opacity-15"
		preserveAspectRatio="none"
		aria-hidden="true"
	>
		<path d="M0 300 180 120l120 110 160-190 200 180 140-110 200 160 200-170v200Z" fill="#fff" />
	</svg>
	<div class="relative">
		<h1 id="ut-title" class="tight text-[40px] leading-[44px] font-extrabold">
			UT <span class="font-semibold">Roads</span>
		</h1>
		<p class="mt-2 max-w-xl text-[17px] leading-[24px] text-white/85">
			Live status of Utah's canyon and ski-area roads — closures, traction law, delays and conditions from
			UDOT — with snow, avalanche danger and drive times.
		</p>
		{#if snap}
			<p class="mt-4 text-[15px] font-semibold">
				{stale ? 'Data is out of date — check udottraffic.utah.gov' : `${allIds.length} roads · ${overall}`}
			</p>
		{/if}
		<div class="mt-5 flex flex-wrap gap-2.5">
			<button
				class="flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-bold text-[#0b1c3d] active:scale-[0.98]"
				onclick={useLocation}
			>
				<svg viewBox="0 0 24 24" class="size-[18px]" fill="currentColor" aria-hidden="true">
					<path
						d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"
					/>
				</svg>
				Roads near me
			</button>
			<a
				href="/resorts"
				onclick={(e) => {
					if (!onboarding.done) {
						e.preventDefault();
						onboarding.show();
					}
				}}
				class="flex h-11 items-center rounded-full bg-white/15 px-5 text-[15px] font-bold ring-1 ring-white/25"
			>
				Open UT Roads
			</a>
			<a
				href="#app"
				class="flex h-11 items-center rounded-full px-4 text-[15px] font-bold text-white/85 hover:text-white"
			>
				Get the app ↓
			</a>
		</div>
	</div>
</section>

{#if !snap && snapshot.loading}
	<div class="mt-6 grid gap-3 lg:grid-cols-2" aria-busy="true">
		{#each REGIONS as r (r.id)}<div class="skeleton h-44 rounded-3xl"></div>{/each}
	</div>
{:else}
	<!-- Regions -->
	<section class="mt-8" aria-labelledby="regions">
		<h2 id="regions" class="tight text-[22px] font-bold">Regions</h2>
		<p class="mt-1 text-[14px] text-ink-2">Tap a region for its roads, ski areas and backcountry.</p>
		<ul class="mt-3 grid gap-3 lg:grid-cols-2">
			{#each cards as { r, roads, statuses, avy, snow, wx } (r.id)}
				{@const here = region.detected === r.id}
				<li>
					<button
						class="card block h-full w-full rounded-3xl p-5 text-left transition-transform active:scale-[0.99]"
						onclick={() => open(r.id)}
					>
						<span class="flex items-start justify-between gap-3">
							<span class="min-w-0">
								<span class="block text-[13px] font-bold" style="color:var(--brand)">{r.short} Roads</span>
								<span class="tight block text-[24px] leading-[28px] font-bold">{r.name}</span>
							</span>
							{#if here}
								<span
									class="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold"
									style="background:var(--open-bg);color:var(--open)"
								>
									You're here
								</span>
							{/if}
						</span>
						<span class="mt-1 block text-[14px] text-ink-2">
							{snap ? (stale ? 'Data out of date' : summarize(statuses.map((c) => c.status))) : ''}
						</span>
						<span class="mt-3 flex flex-wrap gap-1.5">
							{#each roads as { id, c } (id)}
								{#if c}
									<span
										class="chip flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold"
										title="{CORRIDOR_BY_ID[id].name}: {STATUS_META[c.status].word}"
									>
										<span class="size-2 rounded-full" style="background:{color(c.status)}"></span>
										{CORRIDOR_BY_ID[id].name}
										<span class="sr-only">— {STATUS_META[c.status].word}</span>
									</span>
								{/if}
							{/each}
						</span>
						<span
							class="mt-4 grid grid-cols-3 gap-2 border-t border-[var(--border)] pt-3 text-[12px] text-ink-3"
						>
							<span>
								<span class="block">Avalanche</span>
								{#if avy && avy.level >= 0}
									<span class="mt-0.5 flex items-center gap-1.5 text-[15px] font-bold text-ink capitalize">
										<span
											class="nums flex size-5 items-center justify-center rounded-md text-[11px] font-extrabold"
											style="background:{avy.color ?? 'var(--unknown)'};color:{avy.level >= 4
												? '#fff'
												: '#111'}"
										>
											{avy.level}
										</span>
										{avy.danger}
									</span>
								{:else}<span class="mt-0.5 block text-[15px] font-bold text-ink">—</span>{/if}
							</span>
							<span>
								<span class="block">Snow, 7 d</span>
								<span class="nums mt-0.5 block text-[15px] font-bold text-ink">
									{snow >= 0 ? `${Math.round(snow)}″` : '—'}
								</span>
							</span>
							<span>
								<span class="block truncate">{r.weatherName}</span>
								<span class="nums mt-0.5 block truncate text-[15px] font-bold text-ink">
									{wx ? `${wx.temperature}° ${wx.shortForecast}` : '—'}
								</span>
							</span>
						</span>
					</button>
				</li>
			{/each}
		</ul>
	</section>

	{#if snap}
		<!-- Statewide issues -->
		<section class="mt-8" aria-labelledby="issues">
			<h2 id="issues" class="tight text-[22px] font-bold">Road updates</h2>
			{#if stale}
				<p class="card mt-3 rounded-3xl p-5 text-ink-2">
					Our data feed is behind — check udottraffic.utah.gov before you go.
				</p>
			{:else if issues.length}
				<ul class="card mt-3 divide-y divide-line rounded-3xl">
					{#each issues as { c, region: rg } (c.id)}
						<li>
							<a href="/corridor/{c.id}" class="flex items-start gap-3 px-5 py-3.5">
								<span
									class="mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[12px] font-bold"
									style="background:{STATUS_META[c.status].bg};color:{STATUS_META[c.status].color}"
								>
									{STATUS_META[c.status].word}
								</span>
								<span class="min-w-0">
									<span class="block font-semibold">{CORRIDOR_BY_ID[c.id].name}</span>
									<span class="line-clamp-2 block text-[13px] text-ink-2">{rg.name} · {c.reason}</span>
								</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="card mt-3 rounded-3xl p-5 text-ink-2">
					No closures, restrictions, delays or slick conditions reported on the roads we cover.
				</p>
			{/if}
		</section>

		<div class="mt-8 grid gap-8 lg:grid-cols-2">
			<!-- Snow -->
			{#if snowiest.length}
				<section aria-labelledby="snowiest">
					<h2 id="snowiest" class="tight text-[22px] font-bold">Most snow coming</h2>
					<ol class="card mt-3 divide-y divide-line rounded-3xl">
						{#each snowiest as { x, inches, region: rg }, i (x.id)}
							<li class="flex items-center gap-3 px-5 py-3">
								<span class="nums w-4 text-[13px] font-semibold text-ink-3">{i + 1}</span>
								<span class="min-w-0 flex-1">
									<span class="block font-semibold">{x.name}</span>
									<span class="block text-[12px] text-ink-3">{rg?.name ?? x.area}</span>
								</span>
								<span class="nums text-[19px] font-extrabold" style="color:var(--brand)">
									{Math.round(inches)}″
								</span>
							</li>
						{/each}
					</ol>
					<p class="mt-2 text-[12px] text-ink-3">National Weather Service snowfall forecast, next 7 days.</p>
				</section>
			{/if}

			<!-- Avalanche lives on its own page -->
			<div class="grid gap-3">
				<a href="/backcountry" class="card rounded-3xl p-5">
					<p class="tight text-[17px] font-bold">Backcountry ›</p>
					<p class="mt-1 text-[13px] text-ink-2">Avalanche danger for every Utah zone</p>
				</a>
			</div>
		</div>
	{/if}

	<!-- The app: waitlist + use it now -->
	<section
		id="app"
		class="relative mt-8 scroll-mt-20 overflow-hidden rounded-[32px] bg-gradient-to-b from-[#0b1c3d] to-[#071226] p-6 text-white shadow-[var(--shadow-lg)] lg:p-8"
		aria-labelledby="app-title"
	>
		<div class="flex items-center gap-4">
			<img src="/icons/icon-192.png" alt="" class="size-14 rounded-[16px] shadow-lg" />
			<div>
				<p class="text-[13px] font-semibold tracking-wide text-[#9cc4ff] uppercase">
					Coming to iPhone &amp; Android
				</p>
				<h2 id="app-title" class="tight text-[26px] leading-[30px] font-extrabold">Get the UT Roads app</h2>
			</div>
		</div>
		<p class="mt-3 max-w-xl text-[15px] leading-[22px] text-white/75">
			Leave your email and we'll tell you the day it's in the App Store and Google Play. One email, nothing
			else.
		</p>
		{#if signup === 'done'}
			<p
				class="mt-4 rounded-2xl bg-[#34d399]/15 px-4 py-3 text-[15px] font-semibold text-[#6ee7b7]"
				role="status"
			>
				✓ You're on the list. See you on the mountain.
			</p>
		{:else}
			<form class="mt-4 flex max-w-lg flex-wrap gap-2" onsubmit={join}>
				<label for="waitlist-email" class="sr-only">Email address</label>
				<input
					id="waitlist-email"
					type="email"
					required
					autocomplete="email"
					bind:value={email}
					placeholder="you@example.com"
					class="h-12 min-w-0 flex-1 rounded-full bg-white/10 px-5 text-[16px] text-white ring-1 ring-white/20 placeholder:text-white/40 focus:ring-2 focus:ring-[#9cc4ff] focus:outline-none"
				/>
				<button
					class="h-12 rounded-full bg-white px-6 text-[16px] font-bold text-[#0b1c3d] active:scale-[0.98] disabled:opacity-60"
					disabled={signup === 'working'}
				>
					{signup === 'working' ? 'Adding…' : 'Notify me'}
				</button>
			</form>
			{#if signupError}<p class="mt-2 text-[14px] text-[#fca5a5]" role="alert">{signupError}</p>{/if}
		{/if}
		<p class="mt-5 text-[14px] text-white/70">
			Can't wait? It works like an app today:
			{#if install.canPrompt}
				<button class="font-semibold text-white underline" onclick={() => install.prompt()}>
					add it to your home screen
				</button>.
			{:else if install.ios}
				tap Share, then <b class="text-white">Add to Home Screen</b>.
			{:else}
				your browser's menu → <b class="text-white">Install</b>.
			{/if}
		</p>
		<p class="mt-3 text-[12px] text-white/45">
			We only use your email to announce the app. <a href="/privacy" class="underline">Privacy</a>
		</p>
	</section>

	<section class="mt-3 grid gap-3">
		<div class="card rounded-3xl p-5">
			<h2 class="tight text-[19px] font-bold">Real data only</h2>
			<p class="mt-1 text-[15px] text-ink-2">
				A road shows Open only with a fresh UDOT report. No report means "No UDOT report", never open.
				Independent app, not affiliated with UDOT. <a
					href="/about"
					class="font-semibold"
					style="color:var(--brand)"
				>
					Sources & privacy
				</a>
			</p>
		</div>
	</section>
{/if}
