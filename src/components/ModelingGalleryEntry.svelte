<script>
	import { onDestroy, onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import { GALLERY } from '../lib/modelingGallery/config';
	import { createTextGlitter } from '../lib/modelingGallery/textGlitter';

	export let title;
	export let line;
	export let hint;
	export let reducedMotion = false;
	export let onEnter = () => {};
	export let onList = () => {};

	// Worked out once: the fade-out runs after the props are torn down, so it mustn't read them.
	const fadeMs = reducedMotion ? 0 : GALLERY.entry.fadeMs;

	let canvasEl;
	let titleEl;
	let lineEl;
	let glitter = null;

	onMount(() => {
		const { sparkles } = GALLERY.entry;
		glitter = createTextGlitter(
			canvasEl,
			[
				{ el: titleEl, count: sparkles.title },
				{ el: lineEl, count: sparkles.line },
			],
			!reducedMotion,
		);
	});

	onDestroy(() => glitter?.dispose());
</script>

<div class="entry" out:fade|global={{ duration: fadeMs }}>
	<canvas class="glitter" bind:this={canvasEl} aria-hidden="true"></canvas>
	<div class="card">
		<h2 bind:this={titleEl}>{title}</h2>
		<p class="line" bind:this={lineEl}>{line}</p>
		<p class="hint">{hint}</p>
		<button class="enter" on:click={onEnter}>Enter</button>
		<button class="link" on:click={onList}>View as list</button>
	</div>
</div>

<style>
	.entry {
		position: absolute;
		inset: 0;
		z-index: 2;
		display: grid;
		place-items: center;
		padding: 1.5em;
		background: var(--gallery-bg, #0b0b0b);
		color: var(--text-primary);
		text-align: center;
	}
	.glitter {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
	.card {
		position: relative;
		max-width: 34em;
	}
	h2 {
		margin: 0 0 0.3em;
		font-size: clamp(2.4rem, 8vw, 4rem);
		text-shadow: 0 0 22px rgba(201, 152, 223, 0.35);
	}
	.line {
		margin: 0 0 2em;
		font-size: clamp(1.1rem, 3.4vw, 1.4rem);
		font-style: italic;
		text-shadow: 0 0 14px rgba(244, 182, 237, 0.3);
		opacity: 0.9;
	}
	.hint {
		margin: 0 0 2em;
		font-size: 0.85rem;
		text-wrap: balance;
		opacity: 0.55;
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
		background: rgba(var(--black), 0.08);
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
</style>
