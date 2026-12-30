<script lang="ts">
	import { agencyName } from '#lib/shared/agency.ts';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';
	import { clock, eventTypeLabel, timeAgo } from '#lib/app/format.ts';
	import { CORRIDOR_BY_ID } from '#lib/corridors.ts';
	import StatusPill from './StatusPill.svelte';
	import CameraTile from './CameraTile.svelte';

	let { selected, onclose }: { selected: { kind: string; id: string | number }; onclose: () => void } =
		$props();
	const s = $derived(snapshot.data);
	const id = $derived(selected.id);
	const corridor = $derived(selected.kind === 'corridor' ? s?.corridors.find((c) => c.id === id) : undefined);
	const event = $derived(
		selected.kind === 'event' || selected.kind === 'detour'
			? s?.events.find((e) => e.id === Number(id))
			: undefined
	);
	const cam = $derived(selected.kind === 'camera' ? s?.cameras.find((c) => c.id === Number(id)) : undefined);
	const sign = $derived(selected.kind === 'sign' ? s?.signs.find((x) => x.id === id) : undefined);
	const station = $derived(
		selected.kind === 'station' ? s?.stations.find((x) => x.id === Number(id)) : undefined
	);
	const plow = $derived(selected.kind === 'plow' ? s?.plows.find((x) => x.id === String(id)) : undefined);
	const t = (v: number | null) => (v === null ? '—' : `${Math.round(v)}°F`);
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onclose()} />

<div
	class="absolute inset-x-0 bottom-0 z-10 max-h-[70%] overflow-y-auto rounded-t-3xl glass p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] shadow-[0_-8px_32px_rgb(0_0_0/0.18)] lg:inset-x-auto lg:right-4 lg:bottom-4 lg:w-96 lg:rounded-3xl lg:border"
	role="dialog"
	aria-label="Details"
>
	<div class="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line lg:hidden" aria-hidden="true"></div>
	<button
		class="absolute top-3 right-3 flex size-11 items-center justify-center rounded-full hover:bg-surface-2"
		onclick={onclose}
		aria-label="Close details"
	>
		<svg
			viewBox="0 0 24 24"
			class="size-5"
			fill="none"
			stroke="currentColor"
			stroke-width="2.2"
			stroke-linecap="round"
			aria-hidden="true"
		>
			<path d="M6 6l12 12M18 6 6 18" />
		</svg>
	</button>

	{#if corridor}
		{@const cfg = CORRIDOR_BY_ID[corridor.id]}
		<p class="tight pr-10 text-[20px] font-semibold">
			{cfg.name} <span class="nums text-[13px] font-normal text-ink-3">{cfg.route}</span>
		</p>
		<div class="mt-2"><StatusPill status={corridor.status} /></div>
		<p class="mt-2">{corridor.reason}</p>
		<a
			class="mt-3 inline-flex h-11 items-center rounded-full border border-line px-4 font-semibold"
			href="/corridor/{corridor.id}"
		>
			Details & sources
		</a>
	{:else if event}
		<p class="tight pr-10 text-[20px] font-semibold">
			{eventTypeLabel(event.type)}{event.isFullClosure ? ' — full closure' : ''}{selected.kind === 'detour'
				? ' (detour route)'
				: ''}
		</p>
		<p class="mt-2 whitespace-pre-line">{event.description}</p>
		{#if event.detourInstructions}<p class="mt-2"><b>Detour:</b> {event.detourInstructions}</p>{/if}
		<p class="nums mt-2 text-[12px] text-ink-3">
			{event.location ?? event.roadway} · {agencyName(CORRIDOR_BY_ID[event.corridorId] ?? {})} report · updated
			{clock(event.lastUpdated)}
		</p>
	{:else if cam}
		<p class="tight pr-10 text-[17px] font-semibold">Camera</p>
		<div class="mt-2"><CameraTile {cam} /></div>
	{:else if sign}
		<p class="pr-10 text-[13px] text-ink-2">{sign.name}</p>
		{#if sign.messages.length}
			{#each sign.messages as m, i (i)}<p
					class="nums mt-2 rounded-lg bg-[#111] px-3 py-2 text-[14px] whitespace-pre-line text-[#ffb547] uppercase"
				>
					{m}
				</p>{/each}
		{:else}<p class="mt-2 text-ink-2">Sign is blank.</p>{/if}
		<p class="nums mt-2 text-[12px] text-ink-3">UDOT message sign · {clock(sign.lastUpdated)}</p>
	{:else if station}
		<p class="tight pr-10 text-[17px] font-semibold">{station.name}</p>
		<dl class="mt-2 grid grid-cols-2 gap-2 text-[15px]">
			<div>
				<dt class="text-[13px] text-ink-2">Air</dt>
				<dd class="nums">{t(station.airTemp)}</dd>
			</div>
			<div>
				<dt class="text-[13px] text-ink-2">Surface</dt>
				<dd class="nums">
					{t(station.surfaceTemp)}{station.surfaceStatus ? ` · ${station.surfaceStatus}` : ''}
				</dd>
			</div>
			<div>
				<dt class="text-[13px] text-ink-2">Wind</dt>
				<dd class="nums">
					{station.windSpeed ?? '—'} mph{station.windGust ? `, gust ${station.windGust}` : ''}
				</dd>
			</div>
		</dl>
		<p class="nums mt-2 text-[12px] text-ink-3">
			UDOT weather station · fetched {timeAgo(
				s?.sources['udot-weatherstations']?.fetchedAt ?? null,
				clockStore.now
			)}
		</p>
	{:else if plow}
		<p class="tight pr-10 text-[17px] font-semibold">UDOT snow plow</p>
		<p class="mt-1">
			{plow.heading !== null ? `Heading ${Math.round(plow.heading)}°` : 'Heading not reported'}
		</p>
		<p class="nums mt-2 text-[12px] text-ink-3">
			Position reported {timeAgo(plow.lastUpdated, clockStore.now)}
		</p>
	{:else}
		<p class="pr-10 text-ink-2">This item is no longer in the latest data.</p>
	{/if}
</div>
