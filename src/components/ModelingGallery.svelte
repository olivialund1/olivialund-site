<script>
	import { onDestroy, onMount } from 'svelte';
	import { pieces, spots, startHeading, startSpotId } from '../data/modelingGallery';
	import { GALLERY } from '../lib/modelingGallery/config';
	import { mountGallery } from '../lib/modelingGallery/gallery';

	let canvasEl;
	let gallery = null;
	let grainUrl = '';

	// A small tile of random gray noise for the film-grain layer.
	function makeGrain(size = 160) {
		const c = document.createElement('canvas');
		c.width = c.height = size;
		const ctx = c.getContext('2d');
		const img = ctx.createImageData(size, size);
		for (let i = 0; i < img.data.length; i += 4) {
			const v = Math.random() * 255;
			img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
			img.data[i + 3] = 255;
		}
		ctx.putImageData(img, 0, 0);
		return c.toDataURL('image/png');
	}

	onMount(() => {
		grainUrl = makeGrain();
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
	<!-- Finish: a faint film grain hides banding in the dark gradients; the vignette adds depth. -->
	<div
		class="vignette"
		aria-hidden="true"
		style="--vignette: {GALLERY.finish.vignette}"
	></div>
	{#if grainUrl}
		<div
			class="grain"
			aria-hidden="true"
			style="background-image: url({grainUrl}); opacity: {GALLERY.finish.grainOpacity}"
		></div>
	{/if}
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
	.vignette,
	.grain {
		position: absolute;
		pointer-events: none;
	}
	.vignette {
		inset: 0;
		background: radial-gradient(
			ellipse 90% 80% at 50% 45%,
			transparent 55%,
			rgba(0, 0, 0, var(--vignette)) 100%
		);
	}
	.grain {
		inset: -50%;
		background-size: 160px 160px;
		mix-blend-mode: soft-light;
		animation: grain 0.8s steps(1) infinite;
	}
	/* Jump the tile around so the grain flickers like film; transforms only, so it stays cheap. */
	@keyframes grain {
		0% { transform: translate(0, 0); }
		12% { transform: translate(-7%, 4%); }
		25% { transform: translate(5%, -9%); }
		37% { transform: translate(-11%, -3%); }
		50% { transform: translate(8%, 7%); }
		62% { transform: translate(-3%, 11%); }
		75% { transform: translate(10%, -5%); }
		87% { transform: translate(-6%, -10%); }
	}
	@media (prefers-reduced-motion: reduce) {
		.grain {
			animation: none;
		}
	}
</style>
