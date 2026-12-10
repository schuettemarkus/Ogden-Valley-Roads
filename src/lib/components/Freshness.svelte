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
	// Compact: the dot says live; text is just the age ("now", "3m", "2h").
	const short = $derived.by(() => {
		if (!snap) return '—';
		const m = Math.max(0, Math.floor((clockStore.now - snap.generatedAt) / 60_000));
		const age =
			m < 1 ? 'now' : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`;
		if (offline) return `Offline ${age}`;
		if (level === 'fresh') return age;
		if (level === 'delayed') return `Delayed ${age}`;
		return level === 'failing' ? 'Feed down' : 'No data';
	});
</script>

<span
	class="inline-flex items-center gap-2 text-[13px] whitespace-nowrap text-ink-2"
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
	<span class="nums {compact ? 'max-sm:sr-only' : ''}">{compact ? short : text}</span>{#if compact}<span
			class="sr-only"
		>
			{text}
		</span>{/if}
</span>
