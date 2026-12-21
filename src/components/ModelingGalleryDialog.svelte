<script>
	import { onDestroy, onMount } from 'svelte';

	/** id of the element that titles the dialog */
	export let labelledby;
	/**
	 * 'card' (a centered card), 'stage' (fills the screen over a dark backdrop; the magazine draws its
	 * own book), or 'screen' (fills the screen with no backdrop; the viewer paints its own page)
	 */
	export let variant = 'card';
	/** where focus goes back to on close */
	export let returnFocus = null;
	export let onClose = () => {};
	/** Offered every key first (e.g. arrows); return true if it was used. */
	export let onKey = (e) => false;
	/** Asked before closing (close button, Esc, backdrop); return true to stay open, e.g. after
	 * stepping back a level inside the viewer. */
	export let onBeforeClose = () => false;

	function requestClose() {
		if (!onBeforeClose()) onClose();
	}

	let dialogEl;
	let closeEl;
	// A backdrop click only closes if it also started on the backdrop, so dragging a page off the
	// edge of the book doesn't close the magazine.
	let pressedBackdrop = false;

	const FOCUSABLE =
		'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

	function isBackdrop(target) {
		return target instanceof Element && target.hasAttribute('data-backdrop');
	}

	function onPointerDown(e) {
		pressedBackdrop = isBackdrop(e.target);
	}

	function onClick(e) {
		if (pressedBackdrop && isBackdrop(e.target)) requestClose();
		pressedBackdrop = false;
	}

	function onKeydown(e) {
		if (onKey(e)) {
			e.preventDefault();
			return;
		}
		if (e.key === 'Escape') {
			e.preventDefault();
			requestClose();
		} else if (e.key === 'Tab') {
			// Keep focus inside the dialog.
			const items = [...dialogEl.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
			if (!items.length) {
				e.preventDefault();
				return;
			}
			const first = items[0];
			const last = items[items.length - 1];
			if (e.shiftKey && (document.activeElement === first || !dialogEl.contains(document.activeElement))) {
				e.preventDefault();
				last.focus();
			} else if (!e.shiftKey && (document.activeElement === last || !dialogEl.contains(document.activeElement))) {
				e.preventDefault();
				first.focus();
			}
		}
	}

	onMount(() => {
		closeEl?.focus();
	});

	onDestroy(() => {
		if (returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
	});
</script>

<!-- Esc and the close button are the keyboard equivalents of clicking the backdrop. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
	class="backdrop {variant}"
	data-backdrop
	on:pointerdown={onPointerDown}
	on:click={onClick}
	on:keydown={onKeydown}
>
	<div
		class="dialog {variant}"
		role="dialog"
		aria-modal="true"
		aria-labelledby={labelledby}
		tabindex="-1"
		bind:this={dialogEl}
		data-backdrop={variant === 'stage' ? '' : undefined}
	>
		<button class="close" bind:this={closeEl} on:click={requestClose} aria-label="Close">&times;</button>
		<slot />
	</div>
</div>

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 100;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--gallery-scrim, rgba(0, 0, 0, 0.6));
		font-family: 'Times New Roman', Times, Georgia, serif;
	}
	/* Near-opaque across the top, so the site header doesn't show through behind the title. */
	.backdrop.stage {
		background: var(--gallery-stage, linear-gradient(to bottom, rgba(0, 0, 0, 0.97) 6rem, rgba(0, 0, 0, 0.88) 10rem));
	}
	.dialog {
		position: relative;
		outline: none;
		color: var(--text-primary);
	}
	.dialog.card {
		width: 90vw;
		max-width: 640px;
		max-height: 85vh;
		max-height: 85dvh;
		overflow-y: auto;
		padding: 2.5em 2.5em 2em;
		box-sizing: border-box;
		background: var(--modal-bg);
		border-radius: 24px;
		box-shadow:
			0 8px 24px rgba(0, 0, 0, 0.35),
			0 24px 64px rgba(0, 0, 0, 0.45);
	}
	.dialog.stage,
	.dialog.screen {
		width: 100%;
		height: 100%;
	}
	.backdrop.screen {
		background: none;
	}
	.close {
		position: absolute;
		top: 0.4em;
		right: 0.6em;
		z-index: 2;
		padding: 0.1em 0.3em;
		border: none;
		background: none;
		color: var(--text-primary);
		font: inherit;
		font-size: 2rem;
		line-height: 1;
		cursor: pointer;
		opacity: 0.75;
	}
	.close:hover,
	.close:focus-visible {
		opacity: 1;
	}
	.close:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
		border-radius: 4px;
	}
	.dialog.screen .close {
		color: #111111;
	}
	.dialog.stage .close,
	.dialog.screen .close {
		top: max(0.5em, env(safe-area-inset-top));
		right: max(0.75em, env(safe-area-inset-right));
	}
</style>
