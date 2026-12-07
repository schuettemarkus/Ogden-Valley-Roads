<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import Wordmark from '#lib/components/Wordmark.svelte';
	import Freshness from '#lib/components/Freshness.svelte';
	import { freshness } from '#lib/shared/freshness.ts';
	import { isSeasonallyClosed, summarize } from '#lib/shared/status.ts';
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { region } from '#lib/app/region.svelte.ts';
	import { location } from '#lib/app/location.svelte.ts';
	import RegionPicker from '#lib/components/RegionPicker.svelte';
	import LocationChip from '#lib/components/LocationChip.svelte';
	import TodayStrip from '#lib/components/TodayStrip.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Home top bar: date, title and the road summary (seasonal closures excluded).
	const today = $derived(
		new Date(clockStore.now).toLocaleDateString('en-US', {
			weekday: 'long',
			month: 'long',
			day: 'numeric',
			timeZone: 'America/Denver'
		})
	);
	const onOverview = $derived(page.url.pathname === '/utah');
	// Dot colour for the road summary: the worst status among the region's live roads.
	const headlineTone = $derived.by(() => {
		const s = snapshot.data;
		if (!s || freshness(s, clockStore.now) === 'unavailable') return 'var(--unknown)';
		const ids = region.current.corridorIds;
		const st = s.corridors
			.filter(
				(c) => ids.includes(c.id) && !isSeasonallyClosed(c, CORRIDOR_BY_ID[c.id] ?? { seasonal: false })
			)
			.map((c) => c.status);
		const order = ['CLOSED', 'RESTRICTED', 'DELAYS', 'CAUTION', 'OPEN', 'UNKNOWN'] as const;
		const worst = order.find((o) => st.includes(o));
		return worst ? `var(--${worst.toLowerCase()})` : 'var(--unknown)';
	});
	const headline = $derived.by(() => {
		const s = snapshot.data;
		if (!s) return '';
		if (freshness(s, clockStore.now) === 'unavailable')
			return 'Data is out of date — check udottraffic.utah.gov';
		const ids = region.current.corridorIds;
		const live = s.corridors.filter(
			(c) => ids.includes(c.id) && !isSeasonallyClosed(c, CORRIDOR_BY_ID[c.id] ?? { seasonal: false })
		);
		const issues = live.filter((c) =>
			['CLOSED', 'RESTRICTED', 'DELAYS', 'CAUTION'].includes(c.status)
		).length;
		const text = summarize(live.map((c) => c.status));
		return issues === 0 ? `Roads look good · ${text}` : text;
	});

	onMount(() => {
		document.getElementById('seo')?.remove(); // crawler-only content (see scripts/seo.ts)
		snapshot.start();
		clockStore.start();
		location.start();
	});

	const tabs = [
		{ href: '/', label: 'Mountain', icon: 'M2 20 9 8l4 6 3-4 6 10H2ZM9 8l2 3' },
		{ href: '/map', label: 'Map', icon: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2ZM9 4v14M15 6v14' },
		{
			href: '/cameras',
			label: 'Cameras',
			icon: 'M3 7h3l2-3h8l2 3h3v12H3V7ZM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z'
		},
		{ href: '/about', label: 'About', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v6M12 7.5v.5' }
	];
	const active = (href: string) =>
		href === '/'
			? page.url.pathname === '/' || page.url.pathname.startsWith('/corridor')
			: page.url.pathname.startsWith(href);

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
		const back = t.clientX <= EDGE && page.url.pathname !== '/';
		const top = scrollY <= 0 && page.url.pathname !== '/map';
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
	async function onTouchEnd() {
		if (start?.mode === 'back' && swipe >= 90) {
			if (history.length > 1) history.back();
			else goto('/');
		}
		if (start?.mode === 'pull' && pull >= 60 && !refreshing) {
			refreshing = true;
			try {
				await snapshot.refresh();
			} finally {
				refreshing = false;
			}
		}
		pull = 0;
		swipe = 0;
		start = null;
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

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

<div class="mx-auto flex min-h-dvh max-w-6xl">
	<!-- Desktop sidebar -->
	<nav
		class="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-1 border-r border-line px-4 py-6 lg:flex"
		aria-label="Main"
	>
		<a href="/utah" class="mb-6 px-3" aria-label="UT Roads overview">
			<Wordmark size={26} ut={onOverview} />
		</a>
		{#each tabs as t (t.href)}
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
		{/each}
		<p class="mt-auto px-3 text-[12px] leading-[17px] text-ink-3">
			Independent app. Not affiliated with or endorsed by UDOT. Always obey posted signs.
		</p>
	</nav>

	<div class="min-w-0 flex-1">
		<!-- One top bar on every page: logo (→ UT Roads overview), region, live status,
		     and a line of today's conditions for the region. -->
		<header class="glass sticky top-0 z-30 !border-x-0 !border-t-0 pt-[env(safe-area-inset-top)] text-ink">
			<div class="flex h-14 items-center gap-1.5 px-4 lg:px-8">
				<a href="/utah" class="shrink-0 lg:hidden" aria-label="UT Roads overview">
					<Wordmark size={20} ut={onOverview} />
				</a>
				{#if !onOverview}
					<span class="h-5 w-px shrink-0 bg-[var(--border)] lg:hidden" aria-hidden="true"></span>
					<RegionPicker heading={page.url.pathname === '/'} />
				{/if}
				<span class="ml-auto shrink-0 pl-2">
					<Freshness snap={snapshot.data} offline={snapshot.offline} compact title={today} />
				</span>
			</div>
			<!-- Second line: your location, then today's conditions for the region. -->
			<div class="flex h-10 items-start gap-1.5 px-4 lg:px-8">
				<div class="shrink-0"><LocationChip /></div>
				{#if snapshot.data && !onOverview && page.url.pathname !== '/map'}
					<div class="min-w-0 flex-1">
						<TodayStrip snap={snapshot.data} region={region.current} {headline} tone={headlineTone} />
					</div>
				{/if}
			</div>
		</header>

		<main
			id="main"
			class={page.url.pathname === '/map'
				? 'h-[calc(100dvh-96px-env(safe-area-inset-top))] lg:h-[calc(100dvh-96px)]'
				: 'px-4 pt-4 pb-[calc(112px+env(safe-area-inset-bottom))] lg:px-8 lg:pb-12'}
		>
			{@render children()}
		</main>
	</div>
</div>

<!-- Mobile tab bar: floating glass capsule -->
<nav class="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+10px)] z-40 lg:hidden" aria-label="Main">
	<div class="glass mx-auto flex max-w-xl rounded-[30px] p-1.5 shadow-[var(--shadow-lg)]">
		{#each tabs as t (t.href)}
			<a
				href={t.href}
				class="flex h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[24px] text-[11px] font-semibold transition-colors duration-150 {active(
					t.href
				)
					? 'bg-ink/10 text-ink'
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
