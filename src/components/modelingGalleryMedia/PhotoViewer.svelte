<script>
	import { fade } from 'svelte/transition';

	// media type "photo": one standalone photograph, shown whole on the stage.
	export let piece;
	export let titleId;
	export let reducedMotion = false;

	const meta = [piece.date, piece.location].filter(Boolean).join(' · ');
	let loaded = false;
</script>

<div class="photo" data-backdrop>
	<header class="bar" data-backdrop>
		<h2 id={titleId}>{piece.title}</h2>
		{#if meta}<p>{meta}</p>{/if}
	</header>

	<div class="stage" data-backdrop>
		{#if !loaded}<p class="loading" out:fade={{ duration: reducedMotion ? 0 : 150 }}>Opening…</p>{/if}
		<img
			src={piece.media.src}
			alt={piece.media.alt}
			class:loaded
			class:instant={reducedMotion}
			on:load={() => (loaded = true)}
		/>
	</div>
</div>

<style>
	.photo {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		padding: max(0.75rem, env(safe-area-inset-top)) max(0.75rem, env(safe-area-inset-right))
			max(1.25rem, env(safe-area-inset-bottom)) max(0.75rem, env(safe-area-inset-left));
		box-sizing: border-box;
		color: var(--text-primary);
	}
	.bar {
		padding: 0 3rem 0.6rem 0.25rem;
		line-height: 1.3;
	}
	.bar h2 {
		margin: 0;
		font-size: 1.2rem;
	}
	.bar p {
		margin: 0.1rem 0 0;
		font-size: 0.9rem;
		opacity: 0.5;
	}
	.stage {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 0;
	}
	img {
		display: block;
		max-width: 100%;
		max-height: 100%;
		width: auto;
		height: auto;
		box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5);
		opacity: 0;
		transition: opacity 300ms ease-out;
	}
	img.loaded {
		opacity: 1;
	}
	img.instant {
		transition: none;
	}
	.loading {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		margin: 0;
		opacity: 0.6;
	}
</style>
