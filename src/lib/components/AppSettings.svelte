<script lang="ts">
	// Notifications and "add to home screen", any time after onboarding.
	import { push, type Topic } from '#lib/app/push.svelte.ts';
	import { install } from '#lib/app/install.svelte.ts';
	import { onboarding } from '#lib/app/onboarding.svelte.ts';
	import { region } from '#lib/app/region.svelte.ts';

	const TOPICS: [Topic, string, string][] = [
		['roads', 'Road updates', 'Closures, chain laws and delays near you'],
		['storm', 'Storm watch', '12″+ of snow forecast in your region']
	];
	async function flip(t: Topic) {
		const next = push.topics.includes(t) ? push.topics.filter((x) => x !== t) : [...push.topics, t];
		if (push.state === 'on') await push.setTopics(next);
		else push.topics = next;
	}
</script>

<section class="card rounded-3xl p-5" aria-labelledby="settings">
	<h2 id="settings" class="tight text-[21px] font-bold">Notifications &amp; app</h2>
	<p class="mt-1 text-[14px] text-ink-2">
		For {region.current.name}. Change region from your location at the top right.
	</p>
	<ul class="mt-3 divide-y divide-line">
		{#each TOPICS as [t, label, sub] (t)}
			<li>
				<label class="flex cursor-pointer items-center justify-between gap-3 py-3">
					<span>
						<b class="block text-[16px]">{label}</b><span class="text-[13px] text-ink-2">{sub}</span>
					</span>
					<input
						type="checkbox"
						class="size-5 accent-[var(--brand)]"
						checked={push.topics.includes(t)}
						onchange={() => flip(t)}
						disabled={push.state === 'unsupported' || push.state === 'working'}
					/>
				</label>
			</li>
		{/each}
	</ul>
	<div class="mt-2 flex flex-wrap items-center gap-3">
		{#if push.state === 'on'}
			<span class="text-[14px] font-semibold" style="color:var(--open)">✓ On</span>
			<button
				class="rounded-full px-4 py-2 text-[14px] font-semibold ring-1 ring-line hover:bg-ink/5"
				onclick={() => push.disable()}
			>
				Turn off
			</button>
		{:else if push.state === 'unsupported'}
			<p class="text-[14px] text-ink-2">
				{install.ios
					? 'On iPhone and iPad, add UT Roads to your Home Screen and open it from there to turn on notifications.'
					: "This browser doesn't support notifications."}
			</p>
		{:else if push.state === 'denied'}
			<p class="text-[14px] text-ink-2">Notifications are blocked for this site in your browser settings.</p>
		{:else}
			<button
				class="rounded-full px-5 py-2.5 text-[15px] font-semibold ring-1 ring-line hover:bg-ink/5 disabled:opacity-50"
				disabled={!push.topics.length || push.state === 'working'}
				onclick={() => push.enable()}
			>
				{push.state === 'working' ? 'Turning on…' : 'Turn on notifications'}
			</button>
		{/if}
		{#if push.error}<p class="w-full text-[13px]" style="color:var(--closed)">{push.error}</p>{/if}
	</div>

	<div class="mt-4 border-t border-line pt-4">
		{#if install.installed}
			<p class="text-[14px] font-semibold">✓ UT Roads is on your home screen</p>
		{:else if install.canPrompt}
			<button
				class="rounded-full px-5 py-2.5 text-[15px] font-semibold ring-1 ring-line hover:bg-ink/5"
				onclick={() => install.prompt()}
			>
				Add to Home Screen
			</button>
		{:else if install.ios}
			<p class="text-[14px] text-ink-2">To use it like an app: tap Share, then <b>Add to Home Screen</b>.</p>
		{:else}
			<p class="text-[14px] text-ink-2">
				To use it like an app: your browser's menu → <b>Install</b> / <b>Add to Home screen</b>.
			</p>
		{/if}
		<button class="mt-3 text-[14px] font-semibold underline" onclick={() => onboarding.show()}>
			Replay the welcome tour
		</button>
	</div>
</section>
