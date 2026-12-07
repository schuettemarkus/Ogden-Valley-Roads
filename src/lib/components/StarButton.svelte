<script lang="ts">
	let {
		on,
		label,
		onclick,
		tone = 'plain'
	}: { on: boolean; label: string; onclick: () => void; tone?: 'plain' | 'glass' | 'dark' } = $props();
</script>

<button
	type="button"
	class="flex size-11 shrink-0 items-center justify-center rounded-full transition-transform duration-150 active:scale-90 {tone ===
	'glass'
		? 'bg-black/35 text-white backdrop-blur-md'
		: tone === 'dark'
			? 'text-white/45 hover:bg-white/10'
			: 'text-ink-3 hover:bg-surface-2'}"
	aria-pressed={on}
	aria-label={label}
	onclick={(e) => {
		e.preventDefault();
		e.stopPropagation();
		onclick();
	}}
>
	<svg
		viewBox="0 0 24 24"
		class="size-[22px]"
		fill={on ? 'currentColor' : 'none'}
		stroke="currentColor"
		stroke-width="2"
		stroke-linejoin="round"
		aria-hidden="true"
		style={on && tone !== 'glass' ? 'color:var(--star)' : ''}
	>
		<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z" />
	</svg>
</button>
