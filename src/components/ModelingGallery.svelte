<script>
	import { onDestroy, onMount, tick } from 'svelte';
	import { intro, pieces, spots, startHeading, startSpotId } from '../data/modelingGallery';
	import { applyGalleryVariant } from '../lib/modelingGallery/config';
	import { mountGallery } from '../lib/modelingGallery/gallery';
	import Entry from './ModelingGalleryEntry.svelte';
	import LabelCard from './ModelingGalleryLabelCard.svelte';
	import GalleryList from './ModelingGalleryList.svelte';
	import MediaOverlay from './ModelingGalleryMediaOverlay.svelte';

	/** Follows the site theme ('dark' or 'light'); switching it rebuilds the room in the other palette. */
	const readTheme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
	let theme = readTheme();
	applyGalleryVariant(theme);
	let themeObserver;
	/** The old room's last frame, laid over the rebuilt one and faded out like the lights changing. */
	let veilEl;
	/** null, or { dir: 'on' | 'off', run } while the veil is up; run starts its fade. */
	let veil = null;

	let rootEl;
	let canvasEl;
	let gallery = null;
	let reducedMotion = false;
	let touch = false;
	let forcedQuality;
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
		forcedQuality = param === 'high' || param === 'low' ? param : undefined;
		// The plaques are drawn in the site's fonts, so wait for them (briefly) before building.
		loadFonts().then(() => {
			if (destroyed) return;
			build({ spotId: startSpotId, heading: startHeading });
			themeObserver = new MutationObserver(onThemeChange);
			themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
		});
	});

	let destroyed = false;
	function loadFonts() {
		const fonts = ['600 48px "Inter Tight"', '25px "Geist Mono"'].map((f) => document.fonts?.load(f));
		const timeout = new Promise((r) => setTimeout(r, 2000));
		return Promise.race([Promise.all(fonts), timeout]).catch(() => {});
	}

	function build(view) {
		try {
			gallery = mountGallery(canvasEl, {
				spots,
				pieces,
				startSpotId: view.spotId,
				startHeading: view.heading,
				startPitch: view.pitch,
				quality: forcedQuality,
				onOpen: open,
			});
		} catch (err) {
			console.warn('[gallery] 3D room unavailable, showing the list', err);
			gallery = null;
			webgl = false;
			mode = 'list';
		}
	}

	// The room's palette is baked into its materials, so a theme switch rebuilds it from where the
	// visitor stands. Disposing drops the WebGL context, so the {#key} gives it a fresh canvas.
	// In the room, the old frame stays on top and fades out: the lights dim to dark, or flicker
	// on to light. Behind the entry screen, the list or an overlay, nobody sees the room, so no veil.
	async function onThemeChange() {
		const next = readTheme();
		if (next === theme) return;
		const view = gallery?.view;
		if (gallery && mode === 'room' && !overlay && veilEl) {
			gallery.snapshot(veilEl);
			veil = { dir: next === 'light' ? 'on' : 'off', run: false };
		}
		gallery?.dispose();
		gallery = null;
		theme = next;
		applyGalleryVariant(theme);
		if (!webgl || !view) {
			veil = null;
			return;
		}
		await tick();
		// Building takes a moment; paint the page in its new theme first, the veil holding the room.
		if (veil) await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
		build(view);
		if (!veil) return;
		// Let the new room draw its first frame (and compile its shaders) under the veil.
		await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
		if (veil) veil = { ...veil, run: true };
	}

	// No View Transitions on this site, so unmount (and full navigation) is the only teardown needed.
	onDestroy(() => {
		destroyed = true;
		themeObserver?.disconnect();
		gallery?.dispose();
		gallery = null;
		if (typeof document !== 'undefined') setPageInert(false);
	});
</script>

<div class="gallery" bind:this={rootEl} tabindex="-1">
	{#if webgl}
		{#key theme}
			<canvas
				bind:this={canvasEl}
				role="img"
				aria-label="A 3D gallery room. Use “View as list” for the same pieces as a list."
				inert={mode !== 'room' || overlay !== null}
			></canvas>
		{/key}
		<canvas
			class="veil"
			class:up={veil}
			class:on={veil?.run && veil.dir === 'on'}
			class:off={veil?.run && veil.dir === 'off'}
			bind:this={veilEl}
			aria-hidden="true"
			on:animationend={() => (veil = null)}
		></canvas>
	{/if}

	{#if mode === 'entry'}
		<!-- The glitter reads its colours when it starts, so it restarts on a theme switch. -->
		{#key theme}
			<Entry title={intro.title} line={intro.line} {hint} {reducedMotion} onEnter={enterRoom} onList={showList} />
		{/key}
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
	.veil {
		position: absolute;
		inset: 0;
		display: none;
		pointer-events: none;
	}
	.veil.up {
		display: block;
	}
	/* Lights off: the white room dims away, slow at first, like a dimmer turned down. */
	.veil.off {
		animation: lights-off 700ms cubic-bezier(0.45, 0, 0.75, 1) forwards;
	}
	/* Lights on: the dark room gives way with two soft flickers, like gallery lights warming up.
	   Two dips within a second, and never down to black: well under flash thresholds. */
	.veil.on {
		animation: lights-on 950ms linear forwards;
	}
	@keyframes lights-off {
		to {
			opacity: 0;
		}
	}
	@keyframes lights-on {
		0% {
			opacity: 1;
		}
		10% {
			opacity: 0.55;
		}
		18% {
			opacity: 0.95;
		}
		32% {
			opacity: 0.4;
		}
		40% {
			opacity: 0.75;
			animation-timing-function: ease-in-out; /* then settles fully on */
		}
		100% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.veil.on,
		.veil.off {
			animation: lights-off 250ms linear forwards;
		}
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
		/* Sits on the floor, which is mid-grey in the light room: the page accent is too faint there. */
		color: var(--gallery-link, var(--accent));
		position: absolute;
		bottom: max(1rem, env(safe-area-inset-bottom));
		left: max(1rem, env(safe-area-inset-left));
	}
</style>
