<script lang="ts">
	// UDOT closures, delays and chain / traction restrictions on the roads of your region,
	// as a card at the top of the page in the same style as the road list. Swipe it
	// sideways (or tap ×) to dismiss; more alerts wait underneath as a stack. Seasonal
	// winter closures (Monte Cristo) are left out: they're expected, not news. A
	// dismissed alert stays hidden until UDOT reports something different for that road.
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { timeAgo } from '#lib/app/format.ts';
	import type { Region } from '#lib/regions.ts';
	import type { Snapshot, Status } from '#lib/shared/types.ts';

	let { snap, region }: { snap: Snapshot; region: Region } = $props();

	const KEY = 'ovroads:dismissed-alerts:v1';
	const RANK: Partial<Record<Status, number>> = { CLOSED: 0, RESTRICTED: 1, DELAYS: 2 };

	let dismissed = $state<string[]>([]);
	$effect(() => {
		try {
			dismissed = JSON.parse(localStorage.getItem(KEY) ?? '[]');
		} catch {
			/* ignore */
		}
	});

	/** Same road + status + reason = same alert. */
	const keyOf = (id: string, status: string, reason: string) => `${id}|${status}|${reason}`;

	const alerts = $derived(
		snap.corridors
			.filter((c) => region.corridorIds.includes(c.id) && c.status in RANK)
			.filter((c) => !(c.status === 'CLOSED' && CORRIDOR_BY_ID[c.id]?.seasonal))
			.map((c) => ({ ...c, key: keyOf(c.id, c.status, c.reason), cfg: CORRIDOR_BY_ID[c.id] }))
			.filter((c) => c.cfg && !dismissed.includes(c.key))
			.sort((a, b) => RANK[a.status]! - RANK[b.status]!)
	);
	const top = $derived(alerts[0] ?? null);
	const m = $derived(top ? STATUS_META[top.status] : null);

	function dismiss(keys: string[]) {
		// Keep only keys that are still live, so the list never grows without bound.
		const live = new Set(snap.corridors.map((c) => keyOf(c.id, c.status, c.reason)));
		dismissed = [...new Set([...dismissed, ...keys])].filter((k) => live.has(k));
		try {
			localStorage.setItem(KEY, JSON.stringify(dismissed));
		} catch {
			/* ignore */
		}
	}

	// Swipe to dismiss: follow the finger sideways; past 90 px (or a quick flick) it flies off.
	let dx = $state(0);
	let leaving = $state(0); // -1 / 1 while animating out
	let drag = $state<{ x: number; y: number; t: number; id: number; horizontal: boolean | null } | null>(null);
	let suppressClick = false;
	function down(e: PointerEvent) {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		drag = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, horizontal: null };
	}
	function move(e: PointerEvent) {
		if (!drag || e.pointerId !== drag.id) return;
		const mx = e.clientX - drag.x;
		const my = e.clientY - drag.y;
		if (drag.horizontal === null && Math.hypot(mx, my) > 8) {
			drag.horizontal = Math.abs(mx) > Math.abs(my);
			if (drag.horizontal) (e.currentTarget as Element).setPointerCapture(e.pointerId);
		}
		if (drag.horizontal) dx = mx;
	}
	function up(e: PointerEvent) {
		if (!drag || e.pointerId !== drag.id) return;
		const fast = Math.abs(dx) / Math.max(1, e.timeStamp - drag.t) > 0.6;
		if (drag.horizontal && (Math.abs(dx) > 90 || (fast && Math.abs(dx) > 30))) fly(dx > 0 ? 1 : -1);
		else dx = 0;
		suppressClick = !!drag.horizontal && Math.abs(dx) > 4;
		drag = null;
	}
	function fly(dir: number) {
		if (!top) return;
		const k = top.key;
		leaving = dir;
		setTimeout(() => {
			dismiss([k]);
			leaving = 0;
			dx = 0;
		}, 200);
	}
	const offset = $derived(leaving ? leaving * 480 : dx);
</script>

{#if top && m}
	<section
		class="relative mb-4 {alerts.length > 1 ? 'pb-2.5' : ''}"
		aria-label="UDOT road alerts near you"
		aria-live="polite"
	>
		<!-- The stack: the next alerts peek out underneath -->
		{#if alerts.length > 2}<div
				class="card absolute inset-x-6 bottom-0 h-10 rounded-3xl opacity-50"
				aria-hidden="true"
			></div>{/if}
		{#if alerts.length > 1}<div
				class="card absolute inset-x-3 bottom-1.5 h-10 rounded-3xl opacity-80"
				aria-hidden="true"
			></div>{/if}

		{#key top.key}
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div
				class="card relative flex touch-pan-y items-start gap-3.5 overflow-hidden rounded-3xl py-4 pr-2 pl-4 select-none"
				style="transform:translateX({offset}px) rotate({offset / 60}deg);opacity:{1 -
					Math.min(0.7, Math.abs(offset) / 300)};transition:{drag && !leaving
					? 'none'
					: 'transform 200ms ease, opacity 200ms ease'}"
				onpointerdown={down}
				onpointermove={move}
				onpointerup={up}
				onpointercancel={() => ((drag = null), (dx = 0))}
				ontouchstart={(e) => e.stopPropagation()}
			>
				<span
					class="absolute inset-y-3 left-0 w-1 rounded-r-full"
					style="background:{m.color}"
					aria-hidden="true"
				></span>
				<span
					class="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-2xl"
					style="background:{m.bg};color:{m.color}"
				>
					<svg
						viewBox="0 0 24 24"
						class="size-6"
						fill="none"
						stroke="currentColor"
						stroke-width="2.2"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<path d={m.icon} />
					</svg>
				</span>
				<a
					href="/corridor/{top.id}"
					class="min-w-0 flex-1"
					draggable="false"
					onclick={(e) => {
						if (suppressClick) e.preventDefault();
						suppressClick = false;
					}}
				>
					<span class="block">
						<span class="tight text-[18px] leading-[23px] font-bold text-ink">{top.cfg.name}</span>
						<span class="ml-1.5 text-[13px] whitespace-nowrap text-ink-3">{top.cfg.route}</span>
					</span>
					<span class="mt-0.5 block text-[16px] leading-[22px] font-bold" style="color:{m.color}">
						{m.word}
					</span>
					<span class="mt-0.5 line-clamp-2 block text-[14px] leading-[20px] text-ink-2">{top.reason}</span>
					<span class="mt-1 block text-[12px] text-ink-3">
						UDOT{top.lastUpdated ? ` · ${timeAgo(top.lastUpdated, clockStore.now)}` : ''}{alerts.length > 1
							? ` · 1 of ${alerts.length}`
							: ''} · swipe to dismiss
					</span>
				</a>
				<div class="flex shrink-0 flex-col items-end gap-1">
					<button
						class="flex size-9 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-ink/5 hover:text-ink"
						aria-label="Dismiss alert for {top.cfg.name}"
						onclick={() => fly(1)}
					>
						<svg
							viewBox="0 0 24 24"
							class="size-4"
							fill="none"
							stroke="currentColor"
							stroke-width="2.4"
							stroke-linecap="round"
							aria-hidden="true"
						>
							<path d="M6 6l12 12M18 6 6 18" />
						</svg>
					</button>
					{#if alerts.length > 1}
						<button
							class="rounded-full px-2 py-1 text-[12px] font-semibold text-ink-3 hover:text-ink"
							onclick={() => dismiss(alerts.map((a) => a.key))}
						>
							Clear all
						</button>
					{/if}
				</div>
			</div>
		{/key}
	</section>
{/if}
