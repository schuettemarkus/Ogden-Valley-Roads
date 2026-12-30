<script lang="ts">
	// The app mark (same mountain as the Resorts tab and the app icon), for the top bar.
	let { size = 32 }: { size?: number } = $props();
</script>

<!-- Solid fill, no gradient: the top bar renders twice (phone / desktop) and a gradient
	defined inside the hidden copy doesn't paint in the visible one. -->
<svg viewBox="0 0 64 64" width={size} height={size} class="shrink-0" aria-hidden="true">
	<rect width="64" height="64" rx="16" fill="#2f6fed" />
	<path
		d="M2 20 9 8l4 6 3-4 6 10H2ZM9 8l2 3"
		transform="translate(4.4 -1.12) scale(2.3)"
		fill="none"
		stroke="#fff"
		stroke-width="2"
		stroke-linejoin="round"
		stroke-linecap="round"
	/>
</svg>
