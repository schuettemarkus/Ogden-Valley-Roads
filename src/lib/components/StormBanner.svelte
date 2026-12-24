<script lang="ts">
	// Big storm alert: 12″+ of NWS forecast snow in the next 7 days at one of your
	// region's ski areas. Meant to get you stoked — and to plan the powder day.
	import { goto } from '$app/navigation';
	import { stormFor } from '#lib/shared/alerts.ts';
	import type { Region } from '#lib/regions.ts';
	import type { Snapshot } from '#lib/shared/types.ts';

	let { snap, region }: { snap: Snapshot; region: Region } = $props();
	const KEY = 'ovroads:dismissed-storm:v1';
	let dismissed = $state<string | null>(null);
	$effect(() => {
		try {
			dismissed = localStorage.getItem(KEY);
		} catch {
			/* ignore */
		}
	});
	const storm = $derived(stormFor(snap, region));
	const shown = $derived(storm && storm.key !== dismissed ? storm : null);
	const max = $derived(Math.max(1, ...(shown?.days.map((d) => d.inches) ?? [1])));
	const day = (iso: string, long = false) =>
		new Date(`${iso}T12:00:00-07:00`).toLocaleDateString('en-US', {
			weekday: long ? 'long' : 'short',
			timeZone: 'America/Denver'
		});

	function dismiss() {
		if (!storm) return;
		dismissed = storm.key;
		try {
			localStorage.setItem(KEY, storm.key);
		} catch {
			/* ignore */
		}
	}
	function plan() {
		try {
			localStorage.setItem('ovroads:sort:v1', 'snow'); // Resorts opens on "Most snow"
		} catch {
			/* ignore */
		}
		goto('/resorts');
	}
</script>

{#if shown}
	<section
		class="storm relative mb-4 overflow-hidden rounded-3xl p-5 text-white shadow-[var(--shadow-lg)]"
		aria-label="Big storm alert"
	>
		<!-- falling snow -->
		<div class="flakes pointer-events-none absolute inset-0" aria-hidden="true">
			{#each Array.from({ length: 14 }, (_, i) => i) as i (i)}
				<span
					style="left:{(i * 37) % 100}%;animation-delay:{(i * 0.43) % 4}s;animation-duration:{5 +
						(i % 4)}s;font-size:{9 + (i % 3) * 4}px"
				>
					❄
				</span>
			{/each}
		</div>
		<div class="relative">
			<div class="flex items-start justify-between gap-3">
				<p class="text-[13px] font-bold tracking-wide text-white/80 uppercase">Big storm incoming</p>
				<button
					class="-mt-1.5 -mr-2 flex size-9 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
					aria-label="Dismiss storm alert"
					onclick={dismiss}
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
			</div>
			<p class="tight mt-1 text-[30px] leading-[34px] font-extrabold">
				<span class="nums">{shown.inches}″</span> of fresh snow is on the way 🙌
			</p>
			<p class="mt-1.5 text-[15px] leading-[21px] text-white/85">
				Forecast for {shown.name} over the next 7 days{shown.peak && shown.peak.inches >= 1
					? ` — the most lands ${day(shown.peak.date, true)}`
					: ''}. Wax the skis.
			</p>
			{#if shown.days.length}
				<div class="mt-4 flex h-16 items-end gap-1.5" aria-hidden="true">
					{#each shown.days as d (d.date)}
						<div class="flex flex-1 flex-col items-center gap-1">
							<span class="nums text-[11px] font-bold text-white/90">
								{d.inches >= 1 ? `${Math.round(d.inches)}″` : ''}
							</span>
							<span
								class="w-full rounded-t-md bg-white/85"
								style="height:{Math.max(3, (d.inches / max) * 38)}px"
							></span>
							<span class="text-[10px] text-white/70">{day(d.date)}</span>
						</div>
					{/each}
				</div>
			{/if}
			<div class="mt-4 flex items-center justify-between gap-3">
				<button
					class="h-10 rounded-full bg-white/15 px-4 text-[14px] font-bold ring-1 ring-white/30 hover:bg-white/25"
					onclick={plan}
				>
					See where it's dumping →
				</button>
				<span class="text-[11px] text-white/65">National Weather Service</span>
			</div>
		</div>
	</section>
{/if}

<style>
	.storm {
		background:
			radial-gradient(120% 140% at 100% 0%, #7c9cff 0%, transparent 55%),
			linear-gradient(140deg, #1d4ed8 0%, #4f46e5 55%, #7c3aed 100%);
	}
	.flakes span {
		position: absolute;
		top: -12px;
		opacity: 0.55;
		animation: fall linear infinite;
	}
	@keyframes fall {
		to {
			transform: translateY(240px) rotate(140deg);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.flakes {
			display: none;
		}
	}
</style>
