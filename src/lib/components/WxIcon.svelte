<script lang="ts">
	// Weather glyph picked from the NWS short forecast text ("Snow Showers Likely",
	// "Partly Sunny", …). It stands in for the words: screen readers get the forecast
	// text as the image label, and sighted users get it as a tooltip. Pass
	// `decorative` only where the words are already printed next to it.
	let {
		text,
		night = false,
		size = 28,
		decorative = false
	}: { text: string; night?: boolean; size?: number; decorative?: boolean } = $props();
	const t = $derived(text.toLowerCase());
	const kind = $derived(
		/thunder|t-storm/.test(t)
			? 'storm'
			: /snow|flurr|blizzard|sleet|ice/.test(t)
				? 'snow'
				: /rain|shower|drizzle/.test(t)
					? 'rain'
					: /fog|haze|smoke/.test(t)
						? 'fog'
						: /wind|breez|blustery/.test(t) && !/cloud|sun|clear/.test(t)
							? 'wind'
							: /partly|mostly sunny|mostly clear|few clouds/.test(t)
								? 'partly'
								: /cloud|overcast/.test(t)
									? 'cloud'
									: 'sun'
	);
</script>

<svg
	viewBox="0 0 32 32"
	width={size}
	height={size}
	class="inline-block shrink-0 align-middle"
	role={decorative ? undefined : 'img'}
	aria-hidden={decorative ? 'true' : undefined}
	aria-label={decorative ? undefined : text}
	fill="none"
	stroke-linecap="round"
>
	{#if !decorative}<title>{text}</title>{/if}
	{#if kind === 'sun'}
		{#if night}
			<path d="M20 6a10 10 0 1 0 6 16A11 11 0 0 1 20 6Z" fill="#c9d6ff" stroke="#6b7fb8" stroke-width="1.4" />
		{:else}
			<circle cx="16" cy="16" r="6" fill="#ffc83d" stroke="#d99a00" stroke-width="1.2" />
			<g stroke="#f0a800" stroke-width="2.2">
				<path
					d="M16 3v3M16 26v3M3 16h3M26 16h3M6.8 6.8l2.1 2.1M23.1 23.1l2.1 2.1M6.8 25.2l2.1-2.1M23.1 8.9l2.1-2.1"
				/>
			</g>
		{/if}
	{:else if kind === 'partly'}
		{#if night}
			<path d="M14 4a8 8 0 1 0 5 13A9 9 0 0 1 14 4Z" fill="#c9d6ff" stroke="#6b7fb8" stroke-width="1.4" />
		{:else}
			<circle cx="12" cy="12" r="5" fill="#ffc83d" />
			<g stroke="#f0a800" stroke-width="2"><path d="M12 3v2M3 12h2M5.6 5.6l1.4 1.4M18.4 5.6 17 7" /></g>
		{/if}
		<path
			d="M10 26h14a5 5 0 0 0 0-10 7 7 0 0 0-13.4 2A4 4 0 0 0 10 26Z"
			fill="#dfe6ef"
			stroke="#7b8ca0"
			stroke-width="1.4"
		/>
	{:else if kind === 'cloud' || kind === 'fog'}
		<path
			d="M8 22h16a6 6 0 0 0 0-12 8 8 0 0 0-15.3 2.5A5 5 0 0 0 8 22Z"
			fill="#c4cfdb"
			stroke="#7b8ca0"
			stroke-width="1.4"
		/>
		{#if kind === 'fog'}<g stroke="#7b8ca0" stroke-width="2"><path d="M6 26h20M9 29h14" /></g>{/if}
	{:else if kind === 'wind'}
		<g stroke="#7b8ca0" stroke-width="2.4">
			<path d="M4 12h16a4 4 0 1 0-4-4M4 18h22a4 4 0 1 1-4 4M4 24h10" />
		</g>
	{:else}
		<path
			d="M8 19h16a6 6 0 0 0 0-12 8 8 0 0 0-15.3 2.5A5 5 0 0 0 8 19Z"
			fill="#c4cfdb"
			stroke="#7b8ca0"
			stroke-width="1.4"
		/>
		{#if kind === 'rain'}
			<g stroke="#4aa3ff" stroke-width="2.2"><path d="M11 23l-1.5 4M17 23l-1.5 4M23 23l-1.5 4" /></g>
		{:else if kind === 'snow'}
			<g fill="#5ab4f0">
				<circle cx="10" cy="24" r="1.8" /><circle cx="16" cy="27" r="1.8" /><circle
					cx="22"
					cy="24"
					r="1.8"
				/><circle cx="13" cy="30" r="1.4" /><circle cx="19" cy="30" r="1.4" />
			</g>
		{:else}
			<path d="M17 20l-4 6h4l-2 5 6-8h-4l2-3Z" fill="#ffc83d" />
		{/if}
	{/if}
</svg>
