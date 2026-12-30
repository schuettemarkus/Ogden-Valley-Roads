<script lang="ts">
	// Minimal site footer: data age (tap to refresh), links, the independence notice.
	import type { Snippet } from 'svelte';
	let { children }: { children?: Snippet } = $props();
	const year = new Date().getFullYear();
	const app = [
		['Resorts', '/resorts'],
		['Backcountry', '/backcountry'],
		['Roads', '/roads'],
		['Cameras', '/cameras']
	];
	const info = [
		['Welcome', '/'],
		['About & sources', '/about'],
		['Privacy', '/privacy'],
		['Terms', '/terms'],
		['Analytics', '/analytics'],
		['Status', '/status'],
		['Get the app', '/#app']
	];
</script>

<footer class="mt-12 border-t border-line pt-6 pb-2 text-[13px] text-ink-3">
	{#if children}<div class="mb-4 flex justify-center">{@render children()}</div>{/if}
	<nav aria-label="Footer" class="flex flex-col items-center gap-2">
		<ul class="flex flex-wrap justify-center gap-x-4 gap-y-1">
			{#each app as [label, href] (href)}<li>
					<a {href} class="font-semibold text-ink-2 hover:text-ink">{label}</a>
				</li>{/each}
		</ul>
		<ul class="flex flex-wrap justify-center gap-x-4 gap-y-1">
			{#each info as [label, href] (href)}<li><a {href} class="hover:text-ink">{label}</a></li>{/each}
		</ul>
	</nav>
	<p class="mx-auto mt-4 max-w-md text-center text-[12px] leading-[17px]">
		UT Roads is an independent app, not affiliated with or endorsed by UDOT, Caltrans or any road agency.
		Always obey posted signs and check your local avalanche center before backcountry travel. © {year} UT Roads.
	</p>
</footer>
