<script lang="ts">
	// The app mark in the top bar / sidebar: a link to the all-regions overview.
	// On the Resorts page it is the page's h1, naming the region for screen readers.
	// (The region menu opens from your location on the right: LocationChip.)
	import { page } from '$app/state';
	import AppMark from './AppMark.svelte';
	import { region } from '#lib/app/region.svelte.ts';

	let { heading = false, size = 36 }: { heading?: boolean; size?: number } = $props();
	const onOverview = $derived(page.url.pathname === '/');
</script>

<svelte:element this={heading ? 'h1' : 'div'} class="min-w-0">
	<a
		href="/"
		class="-ml-1 flex h-11 items-center rounded-2xl px-1 hover:bg-ink/5"
		aria-label="UT Roads — all regions{region.known && !onOverview
			? `. Now showing ${region.current.name}`
			: ''}"
	>
		<AppMark {size} />
		<span class="sr-only">{region.known && !onOverview ? region.current.name : 'Choose region'}</span>
	</a>
</svelte:element>
