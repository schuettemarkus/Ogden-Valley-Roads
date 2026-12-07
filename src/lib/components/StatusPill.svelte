<script lang="ts">
	import { STATUS_META } from '#lib/app/status-meta.ts';
	import type { Status } from '#lib/shared/types.ts';

	let {
		status,
		size = 'md',
		stale = false
	}: { status: Status; size?: 'md' | 'lg'; stale?: boolean } = $props();
	const m = $derived(STATUS_META[status]);
	const color = $derived(stale ? 'var(--unknown)' : m.color);
	const bg = $derived(stale ? 'var(--unknown-bg)' : m.bg);
</script>

<span
	class="inline-flex items-center gap-2 rounded-full font-bold whitespace-nowrap tight {size === 'lg'
		? 'h-11 pr-5 pl-3.5 text-[20px]'
		: 'h-8 pr-3.5 pl-2.5 text-[15px]'}"
	style="color:{color};background:{bg}"
>
	<svg
		viewBox="0 0 24 24"
		class={size === 'lg' ? 'size-6' : 'size-[18px]'}
		fill="none"
		stroke="currentColor"
		stroke-width="2.2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path d={m.icon} />
	</svg>
	{m.word}{#if stale}<span class="font-medium opacity-80">&nbsp;· stale</span>{/if}
</span>
