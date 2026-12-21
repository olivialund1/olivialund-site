<script>
	import { onDestroy, onMount } from 'svelte';
	import { pieces, spots, startHeading, startSpotId } from '../data/modelingGallery';
	import { mountGallery } from '../lib/modelingGallery/gallery';

	let canvasEl;
	let gallery = null;

	onMount(() => {
		// ?quality=high|low forces a tier for testing; otherwise the gallery measures and picks.
		const param = new URLSearchParams(window.location.search).get('quality');
		const quality = param === 'high' || param === 'low' ? param : undefined;
		gallery = mountGallery(canvasEl, {
			spots,
			pieces,
			startSpotId,
			startHeading,
			quality,
			// Overlays arrive in the next step; until then, clicks are just logged.
			onOpen: (target, id) => console.info(`[gallery] open ${target}: ${id}`),
		});
	});

	// No View Transitions on this site, so unmount (and full navigation) is the only teardown needed.
	onDestroy(() => {
		gallery?.dispose();
		gallery = null;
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
