<script lang="ts">
	// Mountain is now part of the home page.
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	onMount(() => goto('/#resorts', { replaceState: true }));
</script>
