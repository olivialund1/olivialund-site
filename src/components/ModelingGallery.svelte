<script>
	import { onDestroy, onMount, tick } from 'svelte';
	import { intro, pieces, spots, startHeading, startSpotId } from '../data/modelingGallery';
	import { applyGalleryVariant } from '../lib/modelingGallery/config';
	import { mountGallery } from '../lib/modelingGallery/gallery';
	import Entry from './ModelingGalleryEntry.svelte';
	import LabelCard from './ModelingGalleryLabelCard.svelte';
	import GalleryList from './ModelingGalleryList.svelte';
	import MediaOverlay from './ModelingGalleryMediaOverlay.svelte';

	/** 'dark' (the gallery) or 'light' (DEMO: a white, modern room). Read once, before anything is built. */
	export let variant = 'dark';
	applyGalleryVariant(variant);

	let rootEl;
	let canvasEl;
	let gallery = null;
	let reducedMotion = false;
	let touch = false;
	let webgl = true;
	/** 'entry' (the black title screen), 'room', or 'list' */
	let mode = 'entry';
	/** The open overlay: { kind: 'label' | 'media', piece, returnFocus } */
	let overlay = null;

	$: hint = touch
		? 'Tap a circle to move · Drag to look around · Tap a piece to open'
		: 'Click a circle to move · Arrow keys or drag to look around · Click a piece to open';

	// The room only takes input while it's showing with nothing over it, and stops rendering while
	// the entry screen, the list or an overlay covers it.
	$: if (gallery) {
		gallery.setInputEnabled(mode === 'room' && !overlay);
		gallery.setPaused(mode !== 'room' || overlay !== null);
	}
	$: if (typeof document !== 'undefined') setPageInert(overlay !== null);

	function open(target, id) {
		const piece = pieces.find((p) => p.id === id);
		if (!piece) return;
		const active = document.activeElement;
		// Opened from the 3D room, focus goes back to the room itself.
		const returnFocus = active && active !== document.body ? active : rootEl;
		overlay = { kind: target === 'label' ? 'label' : 'media', piece, returnFocus };
	}

	function close() {
		overlay = null;
	}

	async function enterRoom() {
		mode = 'room';
		await tick();
		rootEl?.focus({ preventScroll: true });
	}

	function showList() {
		mode = 'list';
	}

	// The site header sits outside this island; keep it out of reach while a dialog is open.
	function setPageInert(value) {
		const header = document.querySelector('body > header');
		if (header) header.inert = value;
	}

	function hasWebGL2() {
		try {
			const gl = document.createElement('canvas').getContext('webgl2');
			gl?.getExtension('WEBGL_lose_context')?.loseContext();
			return !!gl;
		} catch {
			return false;
		}
	}

	onMount(() => {
		reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		touch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
		if (!hasWebGL2()) {
			webgl = false;
			mode = 'list';
			return;
		}
		// ?quality=high|low forces a tier for testing; otherwise the gallery measures and picks.
		const param = new URLSearchParams(window.location.search).get('quality');
		const quality = param === 'high' || param === 'low' ? param : undefined;
		try {
			gallery = mountGallery(canvasEl, { spots, pieces, startSpotId, startHeading, quality, onOpen: open });
		} catch (err) {
			console.warn('[gallery] 3D room unavailable, showing the list', err);
			webgl = false;
			mode = 'list';
		}
	});

	// No View Transitions on this site, so unmount (and full navigation) is the only teardown needed.
	onDestroy(() => {
		gallery?.dispose();
		gallery = null;
		if (typeof document !== 'undefined') setPageInert(false);
	});
</script>

<div class="gallery" bind:this={rootEl} tabindex="-1">
	{#if webgl}
		<canvas
			bind:this={canvasEl}
			role="img"
			aria-label="A 3D gallery room. Use “View as list” for the same pieces as a list."
			inert={mode !== 'room' || overlay !== null}
		></canvas>
	{/if}

	{#if mode === 'entry'}
		<Entry title={intro.title} line={intro.line} {hint} {reducedMotion} onEnter={enterRoom} onList={showList} />
	{:else if mode === 'room'}
		<button class="link as-list" on:click={showList}>View as list</button>
	{:else}
		<GalleryList {pieces} canReturn={webgl} onOpen={open} onBack={enterRoom} />
	{/if}
</div>

{#if overlay?.kind === 'label'}
	<LabelCard piece={overlay.piece} returnFocus={overlay.returnFocus} onClose={close} />
{:else if overlay?.kind === 'media'}
	<MediaOverlay piece={overlay.piece} {reducedMotion} returnFocus={overlay.returnFocus} onClose={close} />
{/if}

<style>
	.gallery {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
		background: var(--gallery-bg, #0b0b0b);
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
	.link {
		padding: 0;
		border: none;
		background: none;
		color: var(--accent);
		font: inherit;
		font-size: 0.9rem;
		text-decoration: underline;
		cursor: pointer;
	}
	.link:hover {
		color: var(--accent-dark);
	}
	.link:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}
	.as-list {
		position: absolute;
		bottom: max(1rem, env(safe-area-inset-bottom));
		left: max(1rem, env(safe-area-inset-left));
	}
</style>
