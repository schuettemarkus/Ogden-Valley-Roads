<script lang="ts">
	import { setZone, tz } from '#lib/tz.ts';
	import { AREAS } from '#lib/regions.ts';
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { afterNavigate, goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import Freshness from '#lib/components/Freshness.svelte';
	import { region } from '#lib/app/region.svelte.ts';
	import { location } from '#lib/app/location.svelte.ts';
	import RegionPicker from '#lib/components/RegionPicker.svelte';
	import LocationChip from '#lib/components/LocationChip.svelte';
	import NavConditions from '#lib/components/NavConditions.svelte';
	import AlertBanner from '#lib/components/AlertBanner.svelte';
	import StormBanner from '#lib/components/StormBanner.svelte';
	import SiteFooter from '#lib/components/SiteFooter.svelte';
	import Onboarding from '#lib/components/Onboarding.svelte';
	import StartGuide from '#lib/components/StartGuide.svelte';
	import { onboarding } from '#lib/app/onboarding.svelte.ts';
	import { install } from '#lib/app/install.svelte.ts';
	import { push } from '#lib/app/push.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Show times in the timezone of the region's area (Utah: Mountain; Tahoe, BC: Pacific).
	// Set while deriving, so the zone is in place before the keyed page below renders.
	const area = $derived.by(() => {
		const a = AREAS[region.current.area];
		setZone(a.tz);
		return a;
	});

	// Home top bar: date, title and the road summary (seasonal closures excluded).
	const today = $derived(
		new Date(clockStore.now).toLocaleDateString('en-US', {
			weekday: 'long',
			month: 'long',
			day: 'numeric',
			timeZone: tz()
		})
	);
	const onOverview = $derived(page.url.pathname === '/');

	// Pages where the tour never pops up on its own (the welcome page `/` neither).
	const QUIET = ['/about', '/privacy', '/terms'];
	onMount(() => {
		document.getElementById('seo')?.remove(); // crawler-only content (see scripts/seo.ts)
		snapshot.start();
		clockStore.start();
		onboarding.start();
		install.start();
		// Location is detected right away, first visit included (the browser asks once).
		location.start();
		push.init();
		// A reload restores the old scroll position before the banners above the page
		// (storm, road alerts, start guide) load and push it down, which left page
		// headings under the top bar. A reload without an #anchor starts at the top.
		const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
		if (nav?.type === 'reload' && !window.location.hash) {
			history.scrollRestoration = 'manual';
			requestAnimationFrame(() => window.scrollTo(0, 0));
		}
		// The home-screen app opens straight into Resorts, not the welcome page.
		if (install.standalone && page.url.pathname === '/') goto('/resorts', { replaceState: true });
	});
	// Cookie-less page count for the public /analytics page: path only, plus the
	// referring site on the first page of a visit. Skipped with Global Privacy Control
	// or Do Not Track (the Worker drops those too).
	let firstHit = true;
	afterNavigate(({ to }) => {
		if (!to) return;
		const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
		if (nav.globalPrivacyControl || nav.doNotTrack === '1') return;
		let ref: string | null = null;
		if (firstHit && document.referrer) {
			try {
				ref = new URL(document.referrer).hostname;
			} catch {
				/* ignore */
			}
		}
		firstHit = false;
		fetch('/api/hit', {
			method: 'POST',
			keepalive: true,
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ path: to.url.pathname, ref, app: install.standalone })
		}).catch(() => {});
	});
	// Keep push notifications pointed at your current region.
	$effect(() => {
		void region.id;
		push.syncRegion();
	});

	const tabs = [
		{ href: '/resorts', label: 'Resorts', icon: 'M2 20 9 8l4 6 3-4 6 10H2ZM9 8l2 3' },
		{
			href: '/backcountry',
			label: 'Backcountry',
			icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM15.5 8.5l-2 5-5 2 2-5 5-2Z'
		},
		{ href: '/roads', label: 'Roads', icon: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2ZM9 4v14M15 6v14' },
		{
			href: '/cameras',
			label: 'Cameras',
			icon: 'M3 7h3l2-3h8l2 3h3v12H3V7ZM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z'
		},
		{ href: '/about', label: 'About', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v6M12 7.5v.5' }
	];
	const active = (href: string) =>
		href === '/resorts'
			? page.url.pathname === '/resorts' || page.url.pathname.startsWith('/corridor')
			: page.url.pathname.startsWith(href);

	// Links to other sites always open in a new tab, with a short notice, so the app
	// stays open behind them. Directions links (Apple Maps / geo:) hand off to the maps app.
	let leaving = $state<string | null>(null);
	let leavingTimer: ReturnType<typeof setTimeout> | undefined;
	function onLinkClick(e: MouseEvent) {
		const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
		if (!a || e.defaultPrevented) return;
		const href = a.getAttribute('href') ?? '';
		let host: string;
		if (/^geo:/i.test(href)) host = 'your maps app';
		else {
			let u: URL;
			try {
				u = new URL(href, window.location.href);
			} catch {
				return;
			}
			if (!/^https?:$/.test(u.protocol) || u.origin === window.location.origin) return;
			a.target = '_blank';
			a.rel = 'noopener noreferrer';
			host = u.hostname === 'maps.apple.com' ? 'Apple Maps' : u.hostname.replace(/^www\./, '');
		}
		leaving = `Opening ${host}${host === 'your maps app' || host === 'Apple Maps' ? '' : ' in a new tab'}`;
		clearTimeout(leavingTimer);
		leavingTimer = setTimeout(() => (leaving = null), 2600);
	}

	// Touch gestures on every page:
	//  • pull down at the top → refresh live data (not on the map, where dragging pans);
	//  • swipe right from the left edge → go back (like iOS), or home if there's no history.
	const EDGE = 28;
	let pull = $state(0);
	let swipe = $state(0);
	let refreshing = $state(false);
	let start: { x: number; y: number; mode: 'pull' | 'back' | null } | null = null;
	function onTouchStart(e: TouchEvent) {
		const t = e.touches[0];
		if (e.touches.length !== 1) return (start = null);
		// Not when the finger lands on a sideways-scrolling row (zone chips, filters).
		const inRow = [...e.composedPath()].some(
			(n) =>
				n instanceof HTMLElement &&
				n.scrollWidth > n.clientWidth + 1 &&
				/auto|scroll/.test(getComputedStyle(n).overflowX)
		);
		const back = t.clientX <= EDGE && page.url.pathname !== '/resorts' && !inRow;
		// Not on the map, where dragging pans.
		const onMap = !!(e.target as Element | null)?.closest?.('.maplibregl-map');
		const top = scrollY <= 0 && !onMap;
		start = back || top ? { x: t.clientX, y: t.clientY, mode: null } : null;
		if (start && back) start.mode = 'back';
	}
	function onTouchMove(e: TouchEvent) {
		if (!start) return;
		const t = e.touches[0];
		const dx = t.clientX - start.x;
		const dy = t.clientY - start.y;
		if (start.mode === 'back') {
			if (Math.abs(dy) > 60 && Math.abs(dy) > dx) return ((start = null), (swipe = 0));
			swipe = Math.max(0, Math.min(140, dx));
		} else {
			if (start.mode === null && Math.abs(dx) > Math.abs(dy) + 8) return (start = null);
			start.mode = 'pull';
			pull = Math.max(0, Math.min(96, dy * 0.5));
		}
	}
	async function refresh() {
		if (refreshing) return;
		refreshing = true;
		try {
			await snapshot.refresh();
		} finally {
			refreshing = false;
		}
	}
	async function onTouchEnd() {
		if (start?.mode === 'back' && swipe >= 90) {
			if (history.length > 1) history.back();
			else goto('/resorts');
		}
		if (start?.mode === 'pull' && pull >= 60) await refresh();
		pull = 0;
		swipe = 0;
		start = null;
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<svelte:document onclickcapture={onLinkClick} />

<svelte:window
	ontouchstart={onTouchStart}
	ontouchmove={onTouchMove}
	ontouchend={onTouchEnd}
	ontouchcancel={onTouchEnd}
/>

<!-- Gesture feedback -->
{#if pull > 0 || refreshing}
	<div
		class="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+64px)] z-50 flex justify-center"
		aria-live="polite"
	>
		<span
			class="glass flex size-10 items-center justify-center rounded-full shadow-[var(--shadow-lg)]"
			style="transform: translateY({refreshing ? 8 : pull - 40}px); opacity:{refreshing
				? 1
				: Math.min(1, pull / 60)}"
		>
			<svg
				viewBox="0 0 24 24"
				class="size-5 {refreshing ? 'animate-spin' : ''}"
				style={refreshing ? '' : `transform: rotate(${pull * 3}deg)`}
				fill="none"
				stroke={pull >= 60 || refreshing ? 'var(--brand)' : 'currentColor'}
				stroke-width="2.4"
				stroke-linecap="round"
				aria-hidden="true"
			>
				<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4" />
			</svg>
			<span class="sr-only">
				{refreshing ? 'Refreshing' : pull >= 60 ? 'Release to refresh' : 'Pull to refresh'}
			</span>
		</span>
	</div>
{/if}
{#if swipe > 0}
	<div
		class="pointer-events-none fixed top-1/2 left-0 z-50 -translate-y-1/2"
		style="transform: translate({Math.min(swipe, 90) / 2 - 20}px, -50%); opacity:{Math.min(1, swipe / 90)}"
		aria-hidden="true"
	>
		<span
			class="glass flex size-11 items-center justify-center rounded-full shadow-[var(--shadow-lg)]"
			style={swipe >= 90 ? 'color:var(--brand)' : ''}
		>
			<svg
				viewBox="0 0 24 24"
				class="size-5"
				fill="none"
				stroke="currentColor"
				stroke-width="2.6"
				stroke-linecap="round"
			>
				<path d="m15 5-7 7 7 7" />
			</svg>
		</span>
	</div>
{/if}

<a
	href="#main"
	class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-surface focus:p-3"
>
	Skip to content
</a>

{#snippet updated(cls: string)}
	<button
		class="{cls} transition-colors disabled:opacity-60"
		onclick={refresh}
		disabled={refreshing}
		title="{today} · tap to refresh"
	>
		{#if refreshing}<span class="text-[11px] text-ink-3">Refreshing…</span>{:else}<Freshness
				snap={snapshot.data}
				offline={snapshot.offline}
				compact
				title={today}
			/><span class="sr-only">, tap to refresh</span>{/if}
	</button>
{/snippet}

{#snippet sideLink(t: (typeof tabs)[number])}
	<a
		href={t.href}
		class="flex h-12 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition-colors {active(
			t.href
		)
			? 'bg-surface-2 text-ink'
			: 'text-ink-2 hover:bg-surface-2'}"
		aria-current={active(t.href) ? 'page' : undefined}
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
			<path d={t.icon} />
		</svg>
		{t.label}
	</a>
{/snippet}

<div class="mx-auto flex min-h-dvh max-w-6xl">
	<!-- Desktop sidebar -->
	<nav
		class="sticky top-0 z-40 hidden h-dvh w-60 shrink-0 flex-col gap-1 border-r border-line px-4 py-6 lg:flex"
		aria-label="Main"
	>
		<div class="mb-6 px-3">
			<RegionPicker size={26} heading={page.url.pathname === '/resorts'} />
		</div>
		{#each tabs.filter((t) => t.href !== '/about') as t (t.href)}
			{@render sideLink(t)}
		{/each}
		<!-- About sits with the independence notice at the foot of the sidebar. -->
		<div class="mt-auto">
			{@render sideLink(tabs.find((t) => t.href === '/about')!)}
			<p class="mt-2 px-3 text-[12px] leading-[17px] text-ink-3">
				Independent app. Not affiliated with or endorsed by UDOT, Caltrans or any road agency. Always obey
				posted signs.
			</p>
		</div>
	</nav>

	<div class="min-w-0 flex-1">
		<!-- One top bar on every page: logo = region menu (with the UT Roads overview),
		     avalanche, new snow, 7-day snow; on the right last update and your location. -->
		<header class="glass sticky top-0 z-30 !border-x-0 !border-t-0 pt-[env(safe-area-inset-top)] text-ink">
			<div class="flex h-14 items-center gap-0.5 px-3 max-[380px]:px-2.5 sm:gap-1.5 sm:px-4 lg:px-8">
				<div class="shrink-0 lg:hidden">
					<RegionPicker size={17} heading={page.url.pathname === '/resorts'} />
				</div>
				{#if snapshot.data && !onOverview}
					<NavConditions snap={snapshot.data} region={region.current} />
				{/if}
				<span class="ml-auto"></span>
				<LocationChip />
			</div>
		</header>

		<main id="main" class="px-4 pt-4 pb-[calc(112px+env(safe-area-inset-bottom))] lg:px-8 lg:pb-12">
			{#if !onboarding.done && !onboarding.open && !QUIET.includes(page.url.pathname)}
				<StartGuide />
			{/if}
			{#if snapshot.data && page.url.pathname !== '/roads' && !QUIET.includes(page.url.pathname)}
				<StormBanner snap={snapshot.data} region={region.current} />
				<AlertBanner snap={snapshot.data} region={region.current} />
			{/if}
			<!-- Re-mount the page when the area (and so the timezone) changes. -->
			{#key area.id}{@render children()}{/key}
			<!-- Every page ends with the data age (tap to refresh) and the site links. -->
			<SiteFooter>{@render updated('rounded-full px-3 py-1.5 hover:bg-ink/5')}</SiteFooter>
		</main>
	</div>
</div>

{#if onboarding.open}<Onboarding />{/if}

{#if leaving}
	<div
		class="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+92px)] z-50 flex justify-center lg:bottom-6"
	>
		<p
			class="rounded-full bg-[#0b1c3d] px-4 py-2 text-[13px] font-semibold text-white shadow-[var(--shadow-lg)]"
		>
			{leaving} ↗
		</p>
	</div>
{/if}
<p class="sr-only" aria-live="polite">{leaving ?? ''}</p>

<!-- Mobile tab bar: floating glass capsule -->
<nav class="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+10px)] z-40 lg:hidden" aria-label="Main">
	<div class="tabbar mx-auto flex max-w-xl gap-1 rounded-[30px] p-1.5">
		<!-- About lives in the logo menu on phones. -->
		{#each tabs.filter((t) => t.href !== '/about') as t (t.href)}
			<a
				href={t.href}
				class="flex h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[24px] px-1 text-[11.5px] font-semibold whitespace-nowrap transition-colors duration-150 {active(
					t.href
				)
					? 'tab-on'
					: 'text-ink-2'}"
				aria-current={active(t.href) ? 'page' : undefined}
			>
				<svg
					viewBox="0 0 24 24"
					class="size-6"
					fill="none"
					stroke="currentColor"
					stroke-width={active(t.href) ? 2.4 : 2}
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d={t.icon} />
				</svg>
				{t.label}
			</a>
		{/each}
	</div>
</nav>

<style>
	/* The tab bar floats over every page: nearly opaque, outlined and lifted so it reads
	   on white pages as well as over the dark Heading to card. */
	.tabbar {
		background: color-mix(in srgb, var(--surface) 94%, transparent);
		backdrop-filter: blur(20px) saturate(1.6);
		-webkit-backdrop-filter: blur(20px) saturate(1.6);
		box-shadow:
			0 0 0 1px color-mix(in srgb, var(--color-ink) 12%, transparent),
			0 10px 30px -6px rgb(15 23 42 / 0.28),
			0 2px 6px rgb(15 23 42 / 0.1);
	}
	.tab-on {
		background: color-mix(in srgb, var(--brand) 14%, transparent);
		/* Darkened toward ink so 11.5 px labels keep AA contrast on the tint. */
		color: color-mix(in srgb, var(--brand) 78%, var(--color-ink));
	}
</style>
