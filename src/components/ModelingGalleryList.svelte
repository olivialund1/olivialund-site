<script>
	import { onMount } from 'svelte';
	import { openLabel } from '../lib/modelingGallery/media';

	export let pieces;
	/** false when the 3D room can't run here, so there's nothing to go back to */
	export let canReturn = true;
	export let onOpen = () => {};
	export let onBack = () => {};

	let headingEl;
	const ordered = [...pieces].sort((a, b) => a.slot - b.slot);
	const meta = (piece) => [piece.date, piece.location].filter(Boolean).join(' · ');

	onMount(() => headingEl?.focus({ preventScroll: true }));
</script>

<section class="list" aria-labelledby="gallery-list-title">
	<div class="inner">
		<header>
			<h2 id="gallery-list-title" tabindex="-1" bind:this={headingEl}>The gallery, as a list</h2>
			{#if canReturn}
				<button class="link" on:click={onBack}>Back to the room</button>
			{:else}
				<p class="note">This browser can't show the 3D room, so here is everything in it as a list.</p>
			{/if}
		</header>
		<ol>
			{#each ordered as piece (piece.id)}
				<li>
					<h3>{piece.title}</h3>
					{#if meta(piece)}<p class="meta">{meta(piece)}</p>{/if}
					<p>{piece.labelShort}</p>
					<div class="actions">
						<button class="link" on:click={() => onOpen('piece', piece.id)}>
							{openLabel(piece.media)}
						</button>
						<button class="link" on:click={() => onOpen('label', piece.id)}>Read the label</button>
					</div>
				</li>
			{/each}
		</ol>
	</div>
</section>

<style>
	.list {
		position: absolute;
		inset: 0;
		overflow-y: auto;
		background: var(--bg);
		color: var(--text-primary);
	}
	.inner {
		width: 720px;
		max-width: calc(100% - 2em);
		margin: 0 auto;
		padding: 2.5em 1em 4em;
		box-sizing: border-box;
	}
	header {
		margin-bottom: 2em;
	}
	h2 {
		margin: 0 0 0.4em;
		font-size: 2rem;
		outline: none;
	}
	.note {
		margin: 0;
		opacity: 0.7;
	}
	ol {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		padding: 1.25em 0;
		border-top: 1px solid rgb(var(--gray-light));
	}
	h3 {
		margin: 0 0 0.15em;
		font-size: 1.4rem;
	}
	li p {
		margin: 0 0 0.5em;
	}
	.meta {
		opacity: 0.5;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25em 1.5em;
	}
	.link {
		padding: 0;
		border: none;
		background: none;
		color: var(--accent);
		font: inherit;
		text-decoration: underline;
		cursor: pointer;
	}
	.link:hover {
		color: var(--accent-dark);
	}
	.link:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
		border-radius: 2px;
	}
</style>
