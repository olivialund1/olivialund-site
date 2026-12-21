<script>
	import { onMount } from 'svelte';
	import Dialog from './ModelingGalleryDialog.svelte';
	import { viewers } from './modelingGalleryMedia/registry';

	// The generic shell around every media viewer: it looks the viewer up by media type, loads it,
	// and routes keys to it. The dialog does the rest (focus trap, Esc, backdrop, close button), and
	// the gallery pauses while any overlay is open.
	export let piece;
	export let reducedMotion = false;
	export let returnFocus = null;
	export let onClose = () => {};

	const entry = viewers[piece.media.type];
	const titleId = `media-${piece.id}`;
	let Viewer = null;
	let viewer;

	function onKey(e) {
		return viewer?.handleKey?.(e) ?? false;
	}

	function onBeforeClose() {
		return viewer?.handleClose?.() ?? false;
	}

	onMount(async () => {
		if (!entry) {
			console.warn(`[gallery] no viewer registered for media type "${piece.media.type}"`);
			onClose();
			return;
		}
		Viewer = (await entry.load()).default;
	});
</script>

<Dialog labelledby={titleId} variant={entry?.variant ?? 'stage'} {returnFocus} {onClose} {onKey} {onBeforeClose}>
	{#if Viewer}
		<svelte:component this={Viewer} bind:this={viewer} {piece} {titleId} {reducedMotion} {onClose} />
	{:else}
		<h2 id={titleId} class="sr-only">{piece.title}</h2>
	{/if}
</Dialog>
