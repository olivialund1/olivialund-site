<script>
	import { renderMarkdown } from '../lib/modelingGallery/markdown';
	import Dialog from './ModelingGalleryDialog.svelte';

	export let piece;
	export let returnFocus = null;
	export let onClose = () => {};

	const titleId = `label-${piece.id}`;
	$: meta = [piece.date, piece.location].filter(Boolean).join(' · ');
	$: body = renderMarkdown(piece.labelBody ?? piece.labelShort);
</script>

<Dialog labelledby={titleId} {returnFocus} {onClose}>
	<!-- Also picks up the site's .label (mono capitals): the look we want for the card. -->
	<article class="label">
		<h2 id={titleId}>{piece.title}</h2>
		{#if meta}<p class="meta">{meta}</p>{/if}
		{#if piece.credits?.length}
			<dl class="credits">
				{#each piece.credits as credit}
					<div>
						<dt>{credit.role}</dt>
						<dd>{credit.name}</dd>
					</div>
				{/each}
			</dl>
		{/if}
		<div class="body">{@html body}</div>
	</article>
</Dialog>

<style>
	.label {
		font-size: 1.05rem;
		line-height: 1.6;
	}
	h2 {
		margin: 0 1.5em 0.25em 0;
		font-size: 2rem;
	}
	.meta {
		margin: 0 0 1.25em;
		opacity: 0.5;
	}
	.credits {
		display: grid;
		gap: 0.15em;
		margin: 0 0 1.5em;
		font-size: 0.95em;
	}
	.credits div {
		display: flex;
		gap: 0.5em;
	}
	dt {
		opacity: 0.6;
	}
	dt::after {
		content: ':';
	}
	dd {
		margin: 0;
	}
	.body :global(p) {
		margin: 0 0 1em;
	}
	.body :global(blockquote) {
		margin: 0 0 1em;
		padding-left: 1em;
		border-left: 2px solid var(--accent);
		font-style: italic;
	}
</style>
