<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { initParticles } from '$lib/particles';

	let { children } = $props();
	let canvas: HTMLCanvasElement;

	onMount(() => {
		const cleanup = initParticles(canvas);
		return cleanup;
	});
</script>

<canvas bind:this={canvas} id="bg-canvas"></canvas>

{@render children()}
