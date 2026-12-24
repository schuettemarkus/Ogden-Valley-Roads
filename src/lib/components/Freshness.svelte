<script lang="ts">
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { timeAgo } from '#lib/app/format.ts';
	import { freshness } from '#lib/shared/freshness.ts';
	import type { Snapshot } from '#lib/shared/types.ts';

	let {
		snap,
		offline,
		compact = false,
		title = '',
		onDark = false
	}: {
		snap: Snapshot | null;
		offline: boolean;
		compact?: boolean;
		title?: string;
		onDark?: boolean;
	} = $props();
	// compact: a quiet "● Last updated 4:51 PM" line under the top bar.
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
	// Compact (top bar): the dot shows freshness; the text is the snapshot's clock time.
	const stamp = $derived.by(() => {
		if (!snap) return '—';
		const d = new Date(snap.generatedAt);
		const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
		const sameDay = d.toDateString() === new Date(clockStore.now).toDateString();
		return sameDay ? time : `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${time}`;
	});
</script>

<span
	class="inline-flex items-center whitespace-nowrap {compact
		? `gap-1.5 text-[11px] ${onDark ? 'text-white/50' : 'text-ink-3'}`
		: 'gap-2 text-[13px] text-ink-2'}"
	role="status"
	aria-live="polite"
	title={[title, text].filter(Boolean).join(' · ')}
>
	<span class="relative flex {compact ? 'size-1.5' : 'size-2.5'}">
		{#if level === 'fresh' && !offline}<span
				class="absolute inline-flex h-full w-full animate-ping rounded-full opacity-40"
				style="background:{dot}"
			></span>{/if}
		<span
			class="relative inline-flex {compact ? 'size-1.5' : 'size-2.5'} rounded-full"
			style="background:{offline ? 'var(--unknown)' : dot}"
		></span>
	</span>
	{#if compact}
		<span class="nums">{offline ? 'Offline · last updated' : 'Last updated'} {stamp}</span><span
			class="sr-only"
		>
			{text}
		</span>
	{:else}
		<span class="nums">{text}</span>
	{/if}
</span>
