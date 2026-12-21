<script>
	import { onDestroy, onMount, tick } from 'svelte';
	import { intro, pieces, spots, startHeading, startSpotId } from '../data/modelingGallery';
	import { mountGallery } from '../lib/modelingGallery/gallery';
	import LabelCard from './ModelingGalleryLabelCard.svelte';
	import GalleryList from './ModelingGalleryList.svelte';
	import Magazine from './ModelingGalleryMagazine.svelte';

	let rootEl;
	let canvasEl;
	let gallery = null;
	let reducedMotion = false;
	let touch = false;
	let webgl = true;
	/** 'entry' (title card over the dimmed room), 'room', or 'list' */
	let mode = 'entry';
	/** The open overlay: { kind: 'label' | 'magazine', piece, returnFocus } */
	let overlay = null;

	$: hint = touch
		? 'Tap a circle to move · Drag to look around · Tap a piece to open'
		: 'Click a circle to move · Arrow keys or drag to look around · Click a piece to open';

	// The room only takes input while it's showing with nothing over it, and stops rendering while
	// the list or an overlay hides it. (Behind the entry card it keeps animating, dimmed.)
	$: if (gallery) {
		gallery.setInputEnabled(mode === 'room' && !overlay);
		gallery.setPaused(mode === 'list' || overlay !== null);
	}
	$: if (typeof document !== 'undefined') setPageInert(overlay !== null);

	function open(target, id) {
		const piece = pieces.find((p) => p.id === id);
		if (!piece) return;
		const active = document.activeElement;
		// Opened from the 3D room, focus goes back to the room itself.
		const returnFocus = active && active !== document.body ? active : rootEl;
		overlay = { kind: target === 'label' ? 'label' : 'magazine', piece, returnFocus };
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
		<div class="entry">
			<div class="entry-card">
				<h2>{intro.title}</h2>
				<p class="line">{intro.line}</p>
				<p class="hint">{hint}</p>
				<button class="enter" on:click={enterRoom}>Enter</button>
				<button class="link" on:click={showList}>View as list</button>
			</div>
		</div>
	{:else if mode === 'room'}
		<button class="link as-list" on:click={showList}>View as list</button>
	{:else}
		<GalleryList {pieces} canReturn={webgl} onOpen={open} onBack={enterRoom} />
	{/if}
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
	.entry {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		padding: 1.5em;
		background: rgba(11, 11, 11, 0.62);
		color: var(--text-primary);
		text-align: center;
	}
	.entry-card {
		max-width: 34em;
	}
	.entry h2 {
		margin: 0 0 0.35em;
		font-size: clamp(2rem, 6vw, 3.2rem);
	}
	.line {
		margin: 0 0 1.5em;
		opacity: 0.85;
	}
	.hint {
		margin: 0 0 2em;
		font-size: 0.85rem;
		opacity: 0.6;
	}
	.enter {
		display: block;
		margin: 0 auto 1.1em;
		padding: 0.45em 2.2em;
		border: 1px solid currentColor;
		border-radius: 999px;
		background: none;
		color: var(--text-primary);
		font: inherit;
		cursor: pointer;
	}
	.enter:hover {
		background: rgba(255, 255, 255, 0.08);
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
	.enter:focus-visible,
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
