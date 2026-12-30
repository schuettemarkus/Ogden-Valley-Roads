<script lang="ts">
	// Swipe sideways to dismiss: the card follows the finger, and past 90 px (or a quick
	// flick) it flies off and calls ondismiss. Vertical drags scroll the page as usual.
	// Children get `fly` so a × button can play the same exit.
	import type { Snippet } from 'svelte';

	let {
		ondismiss,
		class: cls = '',
		children
	}: { ondismiss: () => void; class?: string; children: Snippet<[fly: (dir?: number) => void]> } = $props();

	let dx = $state(0);
	let leaving = $state(0); // -1 / 1 while animating out
	let drag = $state<{ x: number; y: number; t: number; id: number; horizontal: boolean | null } | null>(null);
	let dragged = false;

	function down(e: PointerEvent) {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		dragged = false;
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
		dragged = !!drag.horizontal && Math.abs(dx) > 4;
		if (drag.horizontal && (Math.abs(dx) > 90 || (fast && Math.abs(dx) > 30))) fly(dx > 0 ? 1 : -1);
		else dx = 0;
		drag = null;
	}
	function fly(dir = 1) {
		if (leaving) return;
		leaving = dir;
		setTimeout(() => {
			ondismiss();
			leaving = 0;
			dx = 0;
		}, 200);
	}
	const offset = $derived(leaving ? leaving * 480 : dx);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div
	class="relative touch-pan-y select-none {cls}"
	style="transform:translateX({offset}px) rotate({offset / 60}deg);opacity:{1 -
		Math.min(0.7, Math.abs(offset) / 300)};transition:{drag && !leaving
		? 'none'
		: 'transform 200ms ease, opacity 200ms ease'}"
	onpointerdown={down}
	onpointermove={move}
	onpointerup={up}
	onpointercancel={() => ((drag = null), (dx = 0))}
	ontouchstart={(e) => e.stopPropagation()}
	onclickcapture={(e) => {
		// A swipe that ends over a link or button isn't a tap.
		if (dragged) {
			e.preventDefault();
			e.stopPropagation();
			dragged = false;
		}
	}}
>
	{@render children(fly)}
</div>
