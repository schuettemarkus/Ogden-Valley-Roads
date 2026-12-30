<script lang="ts">
	// A status label that explains itself: hover (mouse) or tap (touch) opens a
	// card with what the status means, why this road has it, and its sources.
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { agencyName } from '#lib/shared/agency.ts';
	import type { CorridorStatus } from '#lib/shared/types.ts';
	import { SOURCE_LABELS } from '#lib/shared/types.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';
	import { clock } from '#lib/app/format.ts';
	import StatusPill from './StatusPill.svelte';
	import type { Snippet } from 'svelte';

	let {
		c,
		stale = false,
		size = 'md',
		solid = false,
		children
	}: {
		c: CorridorStatus;
		stale?: boolean;
		size?: 'md' | 'lg';
		solid?: boolean;
		children?: Snippet;
	} = $props();

	let open = $state(false);
	let btn: HTMLButtonElement;
	let pos = $state({ top: 0, left: 0, above: false });
	const m = $derived(STATUS_META[c.status]);
	const id = `si-${Math.random().toString(36).slice(2, 8)}`;
	let hoverTimer: ReturnType<typeof setTimeout> | null = null;
	let viaHover = false;

	function place() {
		const r = btn.getBoundingClientRect();
		const w = Math.min(340, innerWidth - 24);
		const left = Math.max(12, Math.min(r.left, innerWidth - w - 12));
		const above = r.bottom + 260 > innerHeight && r.top > 280;
		pos = { top: above ? r.top - 8 : r.bottom + 8, left, above };
	}
	let openedAtY = 0;
	function show() {
		place();
		openedAtY = scrollY;
		open = true;
	}
	function hide() {
		open = false;
		viaHover = false;
	}
	function toggle(e: Event) {
		e.preventDefault();
		e.stopPropagation();
		// A click after a hover-open pins it open instead of closing it.
		if (open && viaHover) {
			viaHover = false;
			return;
		}
		open ? hide() : show();
	}
	function onEnter(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		if (hoverTimer) clearTimeout(hoverTimer);
		if (!open) viaHover = true;
		show();
	}
	function onLeave(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		hoverTimer = setTimeout(hide, 150);
	}
</script>

<svelte:window
	onscroll={() => open && Math.abs(scrollY - openedAtY) > 40 && hide()}
	onresize={() => open && hide()}
	onkeydown={(e) => e.key === 'Escape' && hide()}
	onpointerdown={(e) => open && !(e.target as Element).closest?.(`#${id}, [aria-controls="${id}"]`) && hide()}
/>

<button
	bind:this={btn}
	type="button"
	class="relative z-10 rounded-full text-left"
	aria-expanded={open}
	aria-controls={id}
	aria-label="{m.label}: what this means"
	onclick={toggle}
	onpointerenter={onEnter}
	onpointerleave={onLeave}
>
	{#if children}{@render children()}{:else}<StatusPill status={c.status} {size} {stale} {solid} />{/if}
</button>

{#if open}
	<div
		{id}
		role="dialog"
		tabindex="-1"
		aria-label="{m.label} — details"
		class="fixed z-[60] w-[min(340px,calc(100vw-24px))] glass rounded-3xl p-5 text-ink shadow-[var(--shadow-lg)]"
		style="left:{pos.left}px;top:{pos.top}px;{pos.above ? 'transform:translateY(-100%)' : ''}"
		onpointerenter={(e) => e.pointerType === 'mouse' && hoverTimer && clearTimeout(hoverTimer)}
		onpointerleave={onLeave}
	>
		<div
			class="flex items-center gap-2 text-[17px] font-bold"
			style="color:{stale ? 'var(--unknown)' : m.color}"
		>
			<svg
				viewBox="0 0 24 24"
				class="size-5"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path d={m.icon} />
			</svg>
			{m.label}
		</div>
		<p class="mt-2 text-[14px] leading-[20px] text-ink-2">{m.means}</p>
		{#if stale}<p class="mt-2 text-[14px] leading-[20px] font-semibold" style="color:var(--closed)">
				This status is out of date — our data feed is behind.
			</p>{/if}
		<p class="mt-3 text-[15px] leading-[21px] font-semibold">
			Why: <span class="font-normal">{c.reason}</span>
		</p>
		{#if c.status === 'DELAYS'}
			<p class="mt-1 text-[15px] font-bold" style="color:var(--delays)">
				{c.delayNote
					? `Delay: ${c.delayNote} (${agencyName(CORRIDOR_BY_ID[c.id] ?? {})})`
					: `No delay estimate published by ${agencyName(CORRIDOR_BY_ID[c.id] ?? {})}`}
			</p>
		{/if}
		{#if c.condition}
			<p class="mt-1 text-[14px] text-ink-2">
				Road {c.condition.road || '—'} · Weather {c.condition.weather || '—'} · Restriction {c.condition
					.restriction || '—'}
			</p>
		{/if}
		<div class="mt-3 border-t border-line pt-3 text-[13px] leading-[18px] text-ink-2">
			{#if c.sources.length}
				{#each c.sources as s (s.source + s.id)}
					<p>{SOURCE_LABELS[s.source]} · {clock(s.timestamp)}</p>
				{/each}
			{:else}
				<p>No source reported anything for this road.</p>
			{/if}
		</div>
		<a
			href="/corridor/{c.id}"
			class="mt-3 inline-flex h-10 items-center text-[14px] font-semibold"
			style="color:var(--brand)"
			onclick={hide}
		>
			All details →
		</a>
	</div>
{/if}
