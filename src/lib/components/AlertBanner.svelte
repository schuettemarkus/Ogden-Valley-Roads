<script lang="ts">
	// UDOT closures, delays and chain / traction restrictions on the roads of your region,
	// as a dismissable banner at the top of the page. Seasonal winter closures (Monte
	// Cristo) are left out: they're expected, not news. A dismissed alert stays hidden
	// until UDOT reports something different for that road.
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';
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
	let expanded = $state(false);
	const shown = $derived(expanded ? alerts : alerts.slice(0, 1));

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
</script>

{#if alerts.length}
	<section class="mb-3 space-y-2" aria-label="UDOT road alerts near you">
		{#each shown as a (a.key)}
			{@const m = STATUS_META[a.status]}
			<div
				class="flex items-start gap-3 rounded-2xl p-3 pr-2 ring-1"
				style="background:{m.bg};--tw-ring-color:color-mix(in srgb, {m.color} 35%, transparent)"
				role="status"
			>
				<svg
					viewBox="0 0 24 24"
					class="mt-0.5 size-5 shrink-0"
					fill="none"
					stroke={m.color}
					stroke-width="2.2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d={m.icon} />
				</svg>
				<a href="/corridor/{a.id}" class="min-w-0 flex-1 text-[14px] leading-[19px]">
					<b>{a.cfg.name}: {m.word}</b>
					<span class="text-ink-2">— {a.reason}</span>
					<span class="mt-0.5 block text-[12px] text-ink-3">UDOT · tap for details</span>
				</a>
				<button
					class="-my-1 flex size-9 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-ink/10"
					aria-label="Dismiss alert for {a.cfg.name}"
					onclick={() => dismiss([a.key])}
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
		{/each}
		{#if alerts.length > 1}
			<div class="flex gap-4 px-1 text-[13px] font-semibold text-ink-2">
				<button class="underline" aria-expanded={expanded} onclick={() => (expanded = !expanded)}>
					{expanded ? 'Show fewer' : `${alerts.length - 1} more alert${alerts.length === 2 ? '' : 's'}`}
				</button>
				<button class="underline" onclick={() => dismiss(alerts.map((a) => a.key))}>Dismiss all</button>
			</div>
		{/if}
	</section>
{/if}
