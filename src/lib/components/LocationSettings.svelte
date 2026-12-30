<script lang="ts">
	// Settings: where drive times start. Your current location, or a town you pick
	// (for when location is off). Region switching is in the top-right menu.
	import { location, PLACES } from '#lib/app/location.svelte.ts';
	import { region } from '#lib/app/region.svelte.ts';
	import { REGIONS } from '#lib/regions.ts';

	const groups = REGIONS.map((r) => ({ r, towns: PLACES.filter((p) => p.region === r.id) })).filter(
		(g) => g.towns.length
	);
	function onPick(e: Event) {
		const id = (e.currentTarget as HTMLSelectElement).value;
		if (id === '') {
			location.detect();
		} else location.choose(id);
		region.choose(null);
	}
</script>

<section class="card rounded-3xl p-5" aria-labelledby="loc-settings">
	<h2 id="loc-settings" class="tight text-[21px] font-bold">Your location</h2>
	<p class="mt-1 text-[14px] text-ink-2">Drive times start here. Now: {location.label ?? 'not set'}.</p>
	<label class="mt-3 block text-[14px] font-semibold" for="loc-town">Drive times from</label>
	<select
		id="loc-town"
		class="mt-1.5 h-11 w-full rounded-xl bg-surface-2 px-3 text-[15px] ring-1 ring-line"
		value={location.manual?.id ?? ''}
		onchange={onPick}
	>
		<option value="">My current location</option>
		{#each groups as g (g.r.id)}
			<optgroup label={g.r.name}>
				{#each g.towns as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
			</optgroup>
		{/each}
	</select>
	{#if location.state === 'denied' && !location.manual}
		<p class="mt-2 text-[13px] text-ink-2">Location permission is off. Pick a town instead.</p>
	{/if}
	<p class="mt-2 text-[12px] leading-[16px] text-ink-3">
		Rounded to about 100 m and used only to estimate drive times (via our server and OpenStreetMap routing).
		Never stored.
	</p>
</section>
