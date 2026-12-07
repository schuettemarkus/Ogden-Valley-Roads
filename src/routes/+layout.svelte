<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import Wordmark from '#lib/components/Wordmark.svelte';
	import Freshness from '#lib/components/Freshness.svelte';
	import { freshness } from '#lib/shared/freshness.ts';
	import { isSeasonallyClosed, summarize } from '#lib/shared/status.ts';
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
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
	const headline = $derived.by(() => {
		const s = snapshot.data;
		if (!s) return '';
		if (freshness(s, clockStore.now) === 'unavailable')
			return 'Data is out of date — check udottraffic.utah.gov';
		const live = s.corridors.filter(
			(c) => !isSeasonallyClosed(c, CORRIDOR_BY_ID[c.id] ?? { seasonal: false })
		);
		const issues = live.filter((c) =>
			['CLOSED', 'RESTRICTED', 'DELAYS', 'CAUTION'].includes(c.status)
		).length;
		const text = summarize(live.map((c) => c.status));
		return issues === 0 ? `Roads look good · ${text}` : text;
	});

	onMount(() => {
		snapshot.start();
		clockStore.start();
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

	// Pull-to-refresh (touch, at top of page).
	let pull = $state(0);
	let startY: number | null = null;
	function onTouchStart(e: TouchEvent) {
		startY = scrollY <= 0 && page.url.pathname !== '/map' ? e.touches[0].clientY : null;
	}
	function onTouchMove(e: TouchEvent) {
		if (startY === null) return;
		pull = Math.max(0, Math.min(90, (e.touches[0].clientY - startY) * 0.5));
	}
	function onTouchEnd() {
		if (pull >= 60 && page.url.pathname !== '/map') snapshot.refresh();
		pull = 0;
		startY = null;
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<svelte:window ontouchstart={onTouchStart} ontouchmove={onTouchMove} ontouchend={onTouchEnd} />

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
		<a href="/" class="mb-6 px-3"><Wordmark size={26} /></a>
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
		<header class="glass sticky top-0 z-30 !border-x-0 !border-t-0 pt-[env(safe-area-inset-top)] text-ink">
			{#if page.url.pathname === '/'}
				<div class="flex items-start justify-between gap-3 px-4 py-2.5 lg:px-8">
					<div class="min-w-0">
						<p class="text-[12px] font-semibold tracking-wide text-ink-3 uppercase">{today}</p>
						<h1 class="tight text-[24px] leading-[28px] font-bold">Ogden Valley</h1>
						{#if headline}<p class="line-clamp-2 text-[14px] leading-[19px] text-ink-2">{headline}</p>{/if}
					</div>
					<div class="shrink-0 pt-0.5"><Freshness snap={snapshot.data} offline={snapshot.offline} /></div>
				</div>
			{:else}
				<div class="flex h-14 items-center justify-between gap-4 px-4 lg:px-8">
					<a href="/" class="lg:invisible" aria-label="OV Roads home"><Wordmark /></a>
					<Freshness snap={snapshot.data} offline={snapshot.offline} />
				</div>
			{/if}
		</header>

		{#if pull > 0}
			<div class="flex justify-center text-[13px] text-ink-2" style="height:{pull}px" aria-hidden="true">
				<span class="self-end pb-2">{pull >= 60 ? 'Release to refresh' : 'Pull to refresh'}</span>
			</div>
		{/if}

		<main
			id="main"
			class={page.url.pathname === '/map'
				? 'h-[calc(100dvh-56px-env(safe-area-inset-top))] lg:h-[calc(100dvh-56px)]'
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
