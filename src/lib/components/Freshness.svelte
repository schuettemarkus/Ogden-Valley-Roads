<script lang="ts">
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { timeAgo } from '#lib/app/format.ts';
	import { freshness } from '#lib/shared/freshness.ts';
	import type { Snapshot } from '#lib/shared/types.ts';

	let { snap, offline }: { snap: Snapshot | null; offline: boolean } = $props();
	const level = $derived(freshness(snap, clockStore.now));
	const dot = $derived(
		{
			fresh: 'var(--open)',
			delayed: 'var(--caution)',
			failing: 'var(--closed)',
			unavailable: 'var(--closed)'
		}[level]
	);
	const text = $derived.by(() => {
		if (!snap) return 'No data yet';
		const age = timeAgo(snap.generatedAt, clockStore.now);
		if (offline) return `Offline · data from ${age}`;
		if (level === 'fresh') return `Live · updated ${age}`;
		if (level === 'delayed') return `Data may be delayed · ${age}`;
		if (level === 'failing') return 'UDOT feed not responding';
		return 'Data unavailable';
	});
</script>

<span class="inline-flex items-center gap-2 text-[13px] text-ink-2" role="status" aria-live="polite">
	<span class="relative flex size-2.5">
		{#if level === 'fresh' && !offline}<span
				class="absolute inline-flex h-full w-full animate-ping rounded-full opacity-40"
				style="background:{dot}"
			></span>{/if}
		<span
			class="relative inline-flex size-2.5 rounded-full"
			style="background:{offline ? 'var(--unknown)' : dot}"
		></span>
	</span>
	<span class="nums">{text}</span>
</span>
