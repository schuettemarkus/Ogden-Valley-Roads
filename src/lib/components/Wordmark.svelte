<script lang="ts">
	import { region } from '#lib/app/region.svelte.ts';
	let { size = 22, ut = false }: { size?: number; ut?: boolean } = $props();
	const prefix = $derived(!ut && region.known ? region.current.short : 'UT');
</script>

<span class="tight leading-none select-none" style="font-size:{size}px" aria-label="{prefix} Roads">
	<span class="font-extrabold" style="color:var(--brand)">{prefix}</span><span
		class="ml-[0.16em] font-semibold text-ink"
	>
		Roads
	</span>
</span>
