<script lang="ts">
	// First visit: an invitation to the tour, never a pop-up over the page.
	// Taking the tour or tapping "Not now" both hide it for good on this device.
	import { onboarding } from '#lib/app/onboarding.svelte.ts';
</script>

<section
	class="mb-4 flex items-center gap-3 rounded-3xl bg-[var(--brand)] p-4 text-white shadow-[var(--shadow-lg)]"
	aria-label="Start guide"
>
	<div class="min-w-0 flex-1">
		<p class="text-[17px] leading-[22px] font-extrabold">New here? Take the 30-second tour</p>
		<p class="mt-0.5 text-[13px] leading-[18px] text-white/85">
			Drive times, snow, avalanche danger, roads and cameras.
		</p>
		<button
			class="mt-1 text-[13px] font-semibold text-white/80 underline"
			onclick={() => onboarding.finish()}
		>
			Not now
		</button>
	</div>
	<button
		class="h-12 shrink-0 rounded-full bg-white px-5 text-[15px] font-extrabold text-[#0b1c3d] shadow-sm"
		onclick={() => onboarding.show()}
	>
		Start guide
	</button>
</section>
