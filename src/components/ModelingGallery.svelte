<script>
	import { onDestroy, onMount } from 'svelte';
	import { pieces, spots, startHeading, startSpotId } from '../data/modelingGallery';
	import { mountGallery } from '../lib/modelingGallery/gallery';
	import LabelCard from './ModelingGalleryLabelCard.svelte';
	import Magazine from './ModelingGalleryMagazine.svelte';

	let rootEl;
	let canvasEl;
	let gallery = null;
	let reducedMotion = false;
	/** The open overlay: { kind: 'label' | 'magazine', piece, returnFocus } */
	let overlay = null;

	function open(target, id) {
		const piece = pieces.find((p) => p.id === id);
		if (!piece) return;
		const active = document.activeElement;
		// Opened from the 3D room, focus goes back to the room itself.
		const returnFocus = active && active !== document.body ? active : rootEl;
		overlay = { kind: target === 'label' ? 'label' : 'magazine', piece, returnFocus };
		gallery?.setInputEnabled(false);
		gallery?.setPaused(true);
		setPageInert(true);
	}

	function close() {
		overlay = null;
		setPageInert(false);
		gallery?.setInputEnabled(true);
		gallery?.setPaused(false);
	}

	// The site header sits outside this island; keep it out of reach while a dialog is open.
	function setPageInert(value) {
		const header = document.querySelector('body > header');
		if (header) header.inert = value;
	}

	onMount(() => {
		reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		// ?quality=high|low forces a tier for testing; otherwise the gallery measures and picks.
		const param = new URLSearchParams(window.location.search).get('quality');
		const quality = param === 'high' || param === 'low' ? param : undefined;
		gallery = mountGallery(canvasEl, {
			spots,
			pieces,
			startSpotId,
			startHeading,
			quality,
			onOpen: open,
		});
	});

	// No View Transitions on this site, so unmount (and full navigation) is the only teardown needed.
	onDestroy(() => {
		gallery?.dispose();
		gallery = null;
		if (typeof document !== 'undefined') setPageInert(false);
	});
</script>

<div class="gallery" bind:this={rootEl} tabindex="-1">
	<canvas bind:this={canvasEl} aria-label="Gallery room" inert={overlay !== null}></canvas>
</div>

{#if overlay?.kind === 'label'}
	<LabelCard piece={overlay.piece} returnFocus={overlay.returnFocus} onClose={close} />
{:else if overlay?.kind === 'magazine'}
	<Magazine piece={overlay.piece} {reducedMotion} returnFocus={overlay.returnFocus} onClose={close} />
{/if}

<style>
	.gallery {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
		background: #0b0b0b;
		outline: none;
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
