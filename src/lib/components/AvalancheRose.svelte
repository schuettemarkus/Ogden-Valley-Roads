<script lang="ts">
	// Avalanche danger rose: 8 aspects (N, NE … NW) × 3 elevation bands (inner ring =
	// upper elevations, outer = lower), each coloured by its danger rating. Rendered only
	// from real per-aspect ratings (UAC's forecast feed); never inferred from the
	// overall rating.
	let { rose, label }: { rose: Record<string, number>; label: string } = $props();

	const ASPECTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
	const BANDS = ['upper', 'middle', 'lower'] as const;
	const SCALE = ['#cfd6df', '#50B848', '#FFF200', '#F7941E', '#ED1C24', '#231F20'];
	const WORD = ['No rating', 'Low', 'Moderate', 'Considerable', 'High', 'Extreme'];
	const R = [26, 52, 78]; // ring outer radii, upper → lower
	const C = 100;

	function wedge(i: number, r0: number, r1: number) {
		const a0 = ((i * 45 - 22.5 - 90) * Math.PI) / 180;
		const a1 = ((i * 45 + 22.5 - 90) * Math.PI) / 180;
		const p = (r: number, a: number) =>
			`${(C + r * Math.cos(a)).toFixed(2)},${(C + r * Math.sin(a)).toFixed(2)}`;
		return `M${p(r0, a0)}L${p(r1, a0)}A${r1},${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}${r0 ? `A${r0},${r0} 0 0 0 ${p(r0, a0)}` : ''}Z`;
	}
	const desc = $derived(
		BANDS.map(
			(b) => `${b} elevations: ${ASPECTS.map((a) => `${a} ${WORD[rose[`${a}-${b}`] ?? 0]}`).join(', ')}`
		).join('; ')
	);
</script>

<figure class="flex items-center gap-4">
	<svg
		viewBox="0 0 200 200"
		class="size-40 shrink-0"
		role="img"
		aria-label="Danger by aspect and elevation, {label}. {desc}"
	>
		{#each BANDS as b, bi (b)}
			{#each ASPECTS as a, i (a)}
				{@const lv = rose[`${a}-${b}`] ?? 0}
				<path d={wedge(i, bi ? R[bi - 1] : 0, R[bi])} fill={SCALE[lv]} stroke="#071226" stroke-width="1.5">
					<title>{a} · {b} elevations: {WORD[lv]}</title>
				</path>
			{/each}
		{/each}
		{#each ASPECTS as a, i (a)}
			{@const ang = ((i * 45 - 90) * Math.PI) / 180}
			<text
				x={C + 92 * Math.cos(ang)}
				y={C + 92 * Math.sin(ang) + 4}
				text-anchor="middle"
				class="fill-white/70 text-[11px] font-bold"
			>
				{a}
			</text>
		{/each}
	</svg>
	<figcaption class="text-[13px] leading-[19px] text-white/70">
		<b class="block text-white">Danger by aspect</b>
		Inner ring: upper elevations · middle · outer: lower elevations. Each slice is a slope facing that way.
	</figcaption>
</figure>
