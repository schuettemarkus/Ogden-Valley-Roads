<script lang="ts">
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { timeAgo } from '#lib/app/format.ts';
	import { freshness } from '#lib/shared/freshness.ts';
	import type { Snapshot } from '#lib/shared/types.ts';

	let {
		snap,
		offline,
		compact = false,
		title = ''
	}: { snap: Snapshot | null; offline: boolean; compact?: boolean; title?: string } = $props();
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
	// Phones: "4:51" today, "Dec 7" on an older snapshot.
	const stampShort = $derived.by(() => {
		if (!snap) return '—';
		const d = new Date(snap.generatedAt);
		return d.toDateString() === new Date(clockStore.now).toDateString()
			? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/, '')
			: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
	});
</script>

<span
	class="inline-flex items-center gap-1.5 text-[13px] sm:gap-2 whitespace-nowrap text-ink-2"
	role="status"
	aria-live="polite"
	title={[title, text].filter(Boolean).join(' · ')}
>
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
	{#if compact}
		<span class="nums">
			<span class="max-sm:hidden">{offline ? 'Offline · ' : 'Last updated '}{stamp}</span><span
				class="sm:hidden"
			>
				{stampShort}
			</span>
		</span><span class="sr-only">{text}</span>
	{:else}
		<span class="nums">{text}</span>
	{/if}
</span>
