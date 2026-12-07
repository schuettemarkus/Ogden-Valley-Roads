<script lang="ts">
	import { STATUS_META } from '#lib/app/status-meta.ts';
	import type { Status } from '#lib/shared/types.ts';

	let {
		status,
		size = 'md',
		stale = false,
		solid = false
	}: { status: Status; size?: 'md' | 'lg'; stale?: boolean; solid?: boolean } = $props();
	const m = $derived(STATUS_META[status]);
	const key = $derived(stale ? 'unknown' : status.toLowerCase());
	// `solid` = on top of a photo: dark glass pill with bright status colour.
	const color = $derived(solid ? `var(--${key}-on-img)` : `var(--${key})`);
	const bg = $derived(solid ? 'rgb(0 0 0 / 0.55)' : `var(--${key}-bg)`);
</script>

<span
	class="inline-flex items-center gap-2 rounded-full font-bold whitespace-nowrap tight {solid
		? 'backdrop-blur-md'
		: ''} {size === 'lg' ? 'h-11 pr-5 pl-3.5 text-[20px]' : 'h-8 pr-3.5 pl-2.5 text-[15px]'}"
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
