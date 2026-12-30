<script lang="ts">
	import { shortReason } from '#lib/app/status-meta.ts';
	import { agencyName } from '#lib/shared/agency.ts';
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	// UDOT closures, delays and chain / traction restrictions on the roads of your region,
	// as a card at the top of the page styled like a row of the road list. Swipe it
	// sideways (or tap ×) to dismiss; more alerts wait underneath as a stack. Seasonal
	// winter closures (Monte Cristo) are left out: they're expected, not news. A
	// dismissed alert stays hidden until UDOT reports something different for that road.
	import { roadAlerts } from '#lib/shared/alerts.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { timeAgo } from '#lib/app/format.ts';
	import Swipeable from './Swipeable.svelte';
	import type { Region } from '#lib/regions.ts';
	import type { Snapshot } from '#lib/shared/types.ts';

	let { snap, region }: { snap: Snapshot; region: Region } = $props();

	const KEY = 'ovroads:dismissed-alerts:v1';

	let dismissed = $state<string[]>([]);
	$effect(() => {
		try {
			dismissed = JSON.parse(localStorage.getItem(KEY) ?? '[]');
		} catch {
			/* ignore */
		}
	});

	const alerts = $derived(roadAlerts(snap, region).filter((a) => !dismissed.includes(a.key)));
	const top = $derived(alerts[0] ?? null);
	const m = $derived(top ? STATUS_META[top.status] : null);

	function dismiss(keys: string[]) {
		// Keep only keys that are still live, so the list never grows without bound.
		const live = new Set(roadAlerts(snap, region).map((a) => a.key));
		dismissed = [...new Set([...dismissed, ...keys])].filter((k) => live.has(k));
		try {
			localStorage.setItem(KEY, JSON.stringify(dismissed));
		} catch {
			/* ignore */
		}
	}
</script>

{#if top && m}
	<section
		class="relative mb-4 {alerts.length > 1 ? 'pb-2' : ''}"
		aria-label="UDOT road alerts near you"
		aria-live="polite"
	>
		<!-- The stack: the next alerts peek out underneath -->
		{#if alerts.length > 2}<div
				class="card absolute inset-x-6 bottom-0 h-10 rounded-3xl opacity-50"
				aria-hidden="true"
			></div>{/if}
		{#if alerts.length > 1}<div
				class="card absolute inset-x-3 bottom-1 h-10 rounded-3xl opacity-80"
				aria-hidden="true"
			></div>{/if}

		{#key top.key}
			<Swipeable ondismiss={() => dismiss([top.key])}>
				{#snippet children(fly)}
					<div class="card flex items-center gap-3 rounded-3xl py-3 pr-1.5 pl-3.5">
						<span
							class="flex size-10 shrink-0 items-center justify-center self-start rounded-2xl"
							style="background:{m.bg};color:{m.color}"
							aria-hidden="true"
						>
							<svg
								viewBox="0 0 24 24"
								class="size-[22px]"
								fill="none"
								stroke="currentColor"
								stroke-width="2.2"
								stroke-linecap="round"
								stroke-linejoin="round"
							>
								<path d={m.icon} />
							</svg>
						</span>
						<a href="/corridor/{top.id}" class="min-w-0 flex-1" draggable="false">
							<span class="block truncate">
								<span class="tight text-[17px] leading-[22px] font-bold text-ink">{top.name}</span>
								<span class="ml-1 text-[13px] text-ink-3">{top.route}</span>
							</span>
							<span class="mt-0.5 line-clamp-2 text-[14px] leading-[20px]">
								<b style="color:{m.color}">{m.word}</b>
								<span class="text-ink-2"> · {shortReason(top.reason)}</span>
							</span>
							<span class="nums mt-0.5 block text-[12px] text-ink-3">
								{agencyName(CORRIDOR_BY_ID[top.id] ?? {})}{top.lastUpdated
									? ` · ${timeAgo(top.lastUpdated, clockStore.now)}`
									: ''}{alerts.length > 1 ? ` · 1 of ${alerts.length}` : ''}
							</span>
						</a>
						<div class="flex shrink-0 flex-col items-end self-start">
							<button
								class="flex size-9 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-ink/5 hover:text-ink"
								aria-label="Dismiss alert for {top.name}"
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
				{/snippet}
			</Swipeable>
		{/key}
	</section>
{/if}
