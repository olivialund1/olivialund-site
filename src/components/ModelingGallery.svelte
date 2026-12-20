<script>
	import { onDestroy, onMount } from 'svelte';
	import { mountGallery } from '../lib/modelingGallery/gallery';

	let canvasEl;
	let gallery = null;

	function teardown() {
		gallery?.dispose();
		gallery = null;
	}

	onMount(() => {
		gallery = mountGallery(canvasEl, { startHeading: 0 });
		window.addEventListener('pagehide', teardown);
	});

	onDestroy(() => {
		if (typeof window !== 'undefined') window.removeEventListener('pagehide', teardown);
		teardown();
	});
</script>

<div class="gallery">
	<canvas bind:this={canvasEl} aria-label="Gallery room"></canvas>
</div>

<style>
	.gallery {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
		background: #0b0b0b;
	}
	canvas {
		display: block;
		width: 100%;
		height: 100%;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-tap-highlight-color: transparent;
	}
</style>
