<script lang="ts">
	// App-style icons for the Maps hand-off buttons (simple drawings, not the official artwork).
	let { app, size = 22 }: { app: 'apple' | 'google'; size?: number } = $props();
</script>

{#if app === 'apple'}
	<svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
		<defs>
			<linearGradient id="am-bg" x1="0" y1="0" x2="1" y2="1">
				<stop offset="0" stop-color="#8fe08b" />
				<stop offset="0.55" stop-color="#5ec8f5" />
				<stop offset="1" stop-color="#3b8cf0" />
			</linearGradient>
			<clipPath id="am-clip"><rect width="24" height="24" rx="5.5" /></clipPath>
		</defs>
		<g clip-path="url(#am-clip)">
			<rect width="24" height="24" fill="url(#am-bg)" />
			<path d="M-1 17 25 6" stroke="#f6c544" stroke-width="3.2" />
			<path d="M-1 17 25 6" stroke="#fff" stroke-width="1" opacity="0.7" />
			<path d="M12 5.5 7.5 17l4.5-2.4 4.5 2.4L12 5.5Z" fill="#fff" />
		</g>
	</svg>
{:else}
	<svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
		<path
			d="M12 1.5a7.5 7.5 0 0 0-7.5 7.5c0 5.6 7.5 13.5 7.5 13.5s7.5-7.9 7.5-13.5A7.5 7.5 0 0 0 12 1.5Z"
			fill="#ea4335"
		/>
		<path d="M4.5 9A7.5 7.5 0 0 1 7 3.4l5 5.6-6.4 4.2A13 13 0 0 1 4.5 9Z" fill="#fbbc04" />
		<path d="M7 3.4A7.5 7.5 0 0 1 17.5 3.8L12 9Z" fill="#4285f4" />
		<path d="M5.6 13.2 12 9l2.3 2.6L8.8 18a40 40 0 0 1-3.2-4.8Z" fill="#34a853" />
		<circle cx="12" cy="9" r="2.8" fill="#fff" />
	</svg>
{/if}
