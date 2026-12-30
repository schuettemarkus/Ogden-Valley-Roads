<script lang="ts">
	// Full-screen viewer: swipe between cameras (scroll-snap), pinch or double-tap to zoom.
	import { cameraAgency } from '#lib/shared/agency.ts';
	import { camTick, camUrl } from '#lib/app/camtick.svelte.ts';
	import type { Camera } from '#lib/shared/types.ts';
	import { onMount, tick } from 'svelte';

	let { cams, start, onclose }: { cams: Camera[]; start: number; onclose: () => void } = $props();
	let track: HTMLDivElement;
	let index = $state(0);
	let scale = $state(1);
	let tx = $state(0);
	let ty = $state(0);
	const pointers = new Map<number, { x: number; y: number }>();
	let pinchStart: { d: number; scale: number } | null = null;
	let lastTap = 0;

	onMount(() => {
		index = start;
		tick().then(() =>
			track?.scrollTo({ left: start * track.clientWidth, behavior: 'instant' as ScrollBehavior })
		);
		const release = camTick.acquire();
		const prev = document.activeElement as HTMLElement | null;
		document.body.style.overflow = 'hidden';
		return () => {
			release();
			document.body.style.overflow = '';
			prev?.focus();
		};
	});

	function onScroll() {
		const i = Math.round(track.scrollLeft / track.clientWidth);
		if (i !== index) {
			index = i;
			reset();
		}
	}
	function reset() {
		scale = 1;
		tx = ty = 0;
	}
	function go(d: number) {
		const i = Math.max(0, Math.min(cams.length - 1, index + d));
		track.scrollTo({ left: i * track.clientWidth, behavior: 'smooth' });
	}
	const dist = () => {
		const [a, b] = [...pointers.values()];
		return Math.hypot(a.x - b.x, a.y - b.y);
	};
	function down(e: PointerEvent) {
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (pointers.size === 2) pinchStart = { d: dist(), scale };
		if (pointers.size === 1) {
			const now = Date.now();
			if (now - lastTap < 300) scale > 1 ? reset() : (scale = 2.5);
			lastTap = now;
		}
	}
	function move(e: PointerEvent) {
		const p = pointers.get(e.pointerId);
		if (!p) return;
		const dx = e.clientX - p.x;
		const dy = e.clientY - p.y;
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (pointers.size === 2 && pinchStart) {
			scale = Math.max(1, Math.min(5, (pinchStart.scale * dist()) / pinchStart.d));
		} else if (scale > 1) {
			tx += dx / scale;
			ty += dy / scale;
		}
	}
	function up(e: PointerEvent) {
		pointers.delete(e.pointerId);
		if (pointers.size < 2) pinchStart = null;
		if (scale <= 1.02) reset();
	}
	function key(e: KeyboardEvent) {
		if (e.key === 'Escape') onclose();
		if (e.key === 'ArrowRight') go(1);
		if (e.key === 'ArrowLeft') go(-1);
	}
</script>

<svelte:window onkeydown={key} />

<div
	class="fixed inset-0 z-50 flex flex-col bg-black text-white"
	role="dialog"
	aria-modal="true"
	aria-label="Camera viewer"
>
	<div class="flex items-center justify-between gap-3 px-3 pt-[calc(env(safe-area-inset-top)+8px)] pb-2">
		<p class="min-w-0 truncate text-[15px] font-semibold">{cams[index]?.name}</p>
		<!-- svelte-ignore a11y_autofocus -->
		<button
			class="flex size-12 shrink-0 items-center justify-center rounded-full bg-white/15"
			onclick={onclose}
			aria-label="Close"
			autofocus
		>
			<svg
				viewBox="0 0 24 24"
				class="size-6"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				stroke-linecap="round"
				aria-hidden="true"
			>
				<path d="M6 6l12 12M18 6 6 18" />
			</svg>
		</button>
	</div>
	<div
		bind:this={track}
		onscroll={onScroll}
		class="flex flex-1 snap-x snap-mandatory overflow-x-auto overscroll-contain [scrollbar-width:none]"
		style="overflow-x:{scale > 1 ? 'hidden' : 'auto'}"
	>
		{#each cams as cam, i (cam.id)}
			<div class="flex w-full shrink-0 snap-center items-center justify-center overflow-hidden">
				{#if Math.abs(i - index) <= 1 && cam.views[0]}
					<img
						src={camUrl(cam.views[0].url, camTick.value)}
						alt="{cameraAgency(cam.key)} camera: {cam.name}"
						class="max-h-full max-w-full touch-none select-none"
						style={i === index ? `transform:scale(${scale}) translate(${tx}px,${ty}px)` : ''}
						draggable="false"
						onpointerdown={down}
						onpointermove={move}
						onpointerup={up}
						onpointercancel={up}
					/>
				{/if}
			</div>
		{/each}
	</div>
	<div
		class="flex items-center justify-between px-3 pt-2 pb-[calc(env(safe-area-inset-bottom)+12px)] text-[13px]"
	>
		<button
			class="h-12 rounded-full bg-white/15 px-5 font-semibold disabled:opacity-30"
			onclick={() => go(-1)}
			disabled={index === 0}
		>
			Previous
		</button>
		<span class="nums">{index + 1} / {cams.length} · refreshes every 60 s</span>
		<button
			class="h-12 rounded-full bg-white/15 px-5 font-semibold disabled:opacity-30"
			onclick={() => go(1)}
			disabled={index === cams.length - 1}
		>
			Next
		</button>
	</div>
</div>
