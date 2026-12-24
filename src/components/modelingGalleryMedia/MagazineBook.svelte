<script>
	import { onDestroy, onMount, tick } from 'svelte';
	import { fade } from 'svelte/transition';
	import { fitEssayFont } from '../../lib/modelingGallery/magazinePages';

	// The book shared by the photo and text magazines: page-flip spreads in landscape, single pages in
	// portrait, or a crossfade pager under reduced motion.
	export let piece;
	export let titleId;
	export let reducedMotion = false;
	/** Builds the page templates; gets a list to push blob-URL revokers onto. */
	export let buildPages = async (revokers) => [];
	/** Shrink the type so every authored text page fits. */
	export let fitText = false;

	const ASPECT = 0.77; // page width / height
	const meta = [piece.date, piece.location].filter(Boolean).join(' · ');

	let stageEl;
	let bookEl;
	let pages = [];
	let loading = true;
	let spread = true; // two-page spreads (landscape) or single pages (portrait)
	let pageW = 0;
	let pageH = 0;
	let fontPx = 16;
	let index = 0; // page index in page-flip mode, view index in pager mode
	let usePager = reducedMotion; // crossfade pager: reduced motion, or if page-flip fails
	let flip = null;
	let flipRoot = null;
	let PageFlip = null;
	let destroyed = false;
	const revokers = [];

	// Pager views: the cover and back cover stand alone; interior pages pair up on spreads.
	$: views = makeViews(pages.length, spread);
	$: last = usePager ? views.length - 1 : pages.length - 1;
	$: visible = usePager ? (views[index] ?? []) : flipVisible(index);
	$: status = visible.map((i) => pages[i]?.label).filter(Boolean).join('–');

	function makeViews(count, paired) {
		if (!count) return [];
		if (!paired) return Array.from({ length: count }, (_, i) => [i]);
		const out = [[0]];
		for (let i = 1; i < count - 1; i += 2) out.push(i + 1 < count - 1 ? [i, i + 1] : [i]);
		out.push([count - 1]);
		return out;
	}

	function flipVisible(i) {
		if (!spread || i === 0 || i >= pages.length - 1) return [i];
		const left = i % 2 === 1 ? i : i - 1;
		return [left, left + 1];
	}

	function layout() {
		const w = stageEl.clientWidth;
		const h = stageEl.clientHeight;
		const hSpread = Math.min(h, w / (2 * ASPECT));
		const hSingle = Math.min(h, w / ASPECT);
		spread = w > h && hSpread >= 0.6 * hSingle;
		pageH = Math.max(120, Math.floor(spread ? hSpread : hSingle));
		pageW = Math.floor(pageH * ASPECT);
	}

	function fitFont() {
		if (fitText) fontPx = fitEssayFont(bookEl, pages, pageW, pageH);
	}

	function mountFlip(start) {
		flip?.destroy();
		flipRoot?.remove();
		// page-flip removes its root on destroy, so each book gets a fresh one.
		flipRoot = document.createElement('div');
		bookEl.append(flipRoot);
		flip = new PageFlip(flipRoot, {
			width: pageW,
			height: pageH,
			size: 'fixed',
			showCover: true,
			usePortrait: !spread,
			startPage: start,
			maxShadowOpacity: 0.3,
			flippingTime: 800,
			mobileScrollSupport: true,
		});
		flip.loadFromHTML(pages.map((p) => p.el.cloneNode(true)));
		flip.on('flip', (e) => (index = e.data));
		index = flip.getCurrentPageIndex();
	}

	function onPagerClick(e) {
		if (!usePager || loading) return;
		const r = e.currentTarget.getBoundingClientRect();
		if (e.clientX < r.left + r.width / 2) prev();
		else next();
	}

	function next() {
		if (flip) flip.flipNext();
		else index = Math.min(index + 1, last);
	}

	function prev() {
		if (flip) flip.flipPrev();
		else index = Math.max(index - 1, 0);
	}

	/** Called by the overlay shell with every key; arrows turn pages. */
	export function handleKey(e) {
		if (e.key === 'ArrowRight') {
			next();
			return true;
		}
		if (e.key === 'ArrowLeft') {
			prev();
			return true;
		}
		return false;
	}

	// Re-lay out on resize or rotation, keeping the current page.
	let resizeTimer = 0;
	function onResize() {
		clearTimeout(resizeTimer);
		resizeTimer = window.setTimeout(() => {
			if (destroyed || loading) return;
			const before = [spread, pageW, pageH].join();
			const page = usePager ? (views[index]?.[0] ?? 0) : index;
			layout();
			if ([spread, pageW, pageH].join() === before) return;
			fitFont();
			if (flip) mountFlip(page);
			else index = makeViews(pages.length, spread).findIndex((v) => v.includes(page));
		}, 150);
	}

	/** Pager slots get their own clone of a page template. */
	function mountPage(node, i) {
		node.append(pages[i].el.cloneNode(true));
	}

	onMount(async () => {
		layout();
		pages = await buildPages(revokers);
		if (destroyed) return;
		loading = false;
		await tick();
		fitFont();
		if (!usePager) {
			try {
				({ PageFlip } = await import('page-flip/dist/js/page-flip.module.js'));
				if (!destroyed) mountFlip(0);
			} catch (err) {
				console.warn('[gallery] page-flip unavailable, using the crossfade pager', err);
				usePager = true;
				index = 0;
			}
		}
		window.addEventListener('resize', onResize);
	});

	onDestroy(() => {
		destroyed = true;
		clearTimeout(resizeTimer);
		if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
		flip?.destroy();
		revokers.forEach((revoke) => revoke());
	});
</script>

<div class="magazine" data-backdrop style="--paper: #FAFAF8; --ink: #111111;">
	<header class="bar" data-backdrop>
		<h2 id={titleId}>{piece.title}</h2>
		{#if meta}<p>{meta}</p>{/if}
	</header>

	<div class="stage" bind:this={stageEl} data-backdrop>
		<!-- No buttons: page-flip turns on a click or drag at the page corners, the arrow keys turn
		     pages, and the crossfade pager turns on a click on either half of the book. -->
		<div
			class="book"
			class:spread
			class:pager={usePager && !loading}
			bind:this={bookEl}
			style="width: {spread ? pageW * 2 : pageW}px; height: {pageH}px; --mg-unit: {pageH / 100}px; --mg-font: {fontPx}px;"
			on:click={onPagerClick}
			role="presentation"
		>
			{#if loading}
				<p class="loading">Opening</p>
			{:else if usePager}
				{#key index}
					<div class="spread-pages" in:fade={{ duration: 180 }} out:fade={{ duration: 180 }}>
						{#each views[index] ?? [] as i (i)}
							<div class="slot" style="width: {pageW}px; height: {pageH}px;" use:mountPage={i}></div>
						{/each}
					</div>
				{/key}
			{/if}
			{#if spread && !loading && visible.length === 2}<span class="spine" aria-hidden="true"></span>{/if}
		</div>
	</div>

	<p class="sr-only" aria-live="polite">{loading ? '' : `Page ${status}`}</p>
	<p class="sr-only">Use the left and right arrow keys to turn the pages.</p>
</div>

<style>
	.magazine {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		padding: max(1rem, env(safe-area-inset-top)) max(0.75rem, env(safe-area-inset-right))
			max(1.75rem, env(safe-area-inset-bottom)) max(0.75rem, env(safe-area-inset-left));
		box-sizing: border-box;
		color: var(--text-primary);
		font-family: var(--font-body);
	}
	/* Like the wall plaque: the title in the site's face, the rest in its mono, all capitals. */
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: center;
		gap: 0.25rem 0.9rem;
		padding: 0.15rem 3.25rem 1.1rem;
		text-align: center;
		text-transform: uppercase;
	}
	.bar h2 {
		margin: 0;
		font-family: var(--font-heading);
		font-size: 0.95rem;
		font-weight: var(--heading-weight);
		letter-spacing: 0.04em;
	}
	.bar p {
		margin: 0;
		font-family: var(--font-mono);
		font-size: var(--label-size);
		letter-spacing: var(--label-tracking);
		color: var(--text-secondary);
	}
	.stage {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 0;
	}
	.book {
		position: relative;
		flex: none;
	}
	/* A soft shadow on the floor under the book, wider than the pages, instead of a hard drop. */
	.book::before {
		content: '';
		position: absolute;
		left: 4%;
		right: 4%;
		bottom: -3.5%;
		height: 9%;
		background: radial-gradient(closest-side, rgba(0, 0, 0, 0.45), transparent);
		filter: blur(6px);
		pointer-events: none;
	}
	.book.pager {
		cursor: pointer;
	}
	/* The fold: a little shade either side of the spine on two-page spreads. */
	.spine {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 50%;
		width: 12%;
		transform: translateX(-50%);
		background: linear-gradient(
			to right,
			transparent,
			rgba(0, 0, 0, 0.07) 38%,
			rgba(0, 0, 0, 0.16) 50%,
			rgba(0, 0, 0, 0.07) 62%,
			transparent
		);
		mix-blend-mode: multiply;
		pointer-events: none;
		z-index: 5;
	}
	.loading {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		margin: 0;
		font-family: var(--font-mono);
		font-size: var(--label-size);
		letter-spacing: var(--label-tracking);
		text-transform: uppercase;
		color: var(--text-secondary);
	}
	.spread-pages {
		position: absolute;
		inset: 0;
		display: flex;
		justify-content: center;
	}
	.slot {
		flex: none;
	}

	/* Pages are plain DOM handed to page-flip, so their styles are global under .magazine. */
	.magazine :global(.mg-page) {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}
	/* page-flip sets display on .mg-page itself, so each page lays out in an inner box. */
	.magazine :global(.mg-inner) {
		position: absolute;
		inset: 0;
		box-sizing: border-box;
		overflow: hidden;
		background: var(--paper);
		color: var(--ink);
		font-family: 'Times New Roman', Times, Georgia, serif;
	}
	.magazine :global(.mg-paper) {
		display: flex;
		flex-direction: column;
		padding: 7% 7% 10%;
	}
	.magazine :global(.mg-paper.mg-bleed) {
		padding: 0;
		background: #ffffff; /* scans are on pure white */
	}
	.magazine :global(.mg-paper.mg-framed) {
		padding: 9%;
		background: #ffffff;
	}
	.magazine :global(.mg-folio) {
		position: absolute;
		right: 0;
		bottom: 3.5%;
		left: 0;
		font-family: var(--font-mono);
		font-size: calc(var(--mg-unit) * 1.5);
		letter-spacing: 0.08em;
		text-align: center;
		opacity: 0.55;
	}
	/* Photo pages */
	.magazine :global(.mg-figure) {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-height: 0;
		margin: 0;
	}
	.magazine :global(.mg-imgbox) {
		position: relative;
		flex: 1;
		min-height: 0;
	}
	.magazine :global(.mg-imgbox img),
	.magazine :global(.mg-cover-img) {
		position: absolute;
		inset: 0;
		width: 100%;
		max-width: none;
		height: 100%;
		border-radius: 0;
		object-fit: contain;
	}
	.magazine :global(.mg-fit-cover .mg-imgbox img),
	.magazine :global(.mg-cover-img) {
		object-fit: cover;
	}
	.magazine :global(.mg-caption) {
		margin-top: 0.8em;
		font-size: calc(var(--mg-unit) * 2.1);
		font-style: italic;
		line-height: 1.35;
		opacity: 0.75;
	}
	/* Covers */
	.magazine :global(.mg-cover) {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		background: #111111;
		color: #fafaf8;
	}
	.magazine :global(.mg-cover-title) {
		position: relative;
		padding: 10% 9%;
	}
	.magazine :global(.mg-photo-cover .mg-cover-title) {
		background: linear-gradient(to top, rgba(0, 0, 0, 0.75), transparent);
	}
	.magazine :global(.mg-cover-title h3) {
		margin: 0 0 0.45em;
		color: inherit;
		font-family: var(--font-heading);
		font-size: calc(var(--mg-unit) * 5.6);
		font-weight: var(--heading-weight);
		line-height: 1;
		letter-spacing: -0.01em;
		text-transform: uppercase;
	}
	.magazine :global(.mg-cover-title p) {
		margin: 0;
		font-family: var(--font-mono);
		font-size: calc(var(--mg-unit) * 1.7);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		opacity: 0.8;
	}
	/* The back of a photo magazine: plain paper and a small colophon. */
	.magazine :global(.mg-photo-back) {
		justify-content: flex-end;
		align-items: center;
		background: var(--paper);
		color: var(--ink);
	}
	.magazine :global(.mg-colophon) {
		margin: 0 0 9%;
		font-family: var(--font-mono);
		font-size: calc(var(--mg-unit) * 1.5);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		opacity: 0.55;
	}
	.magazine :global(.mg-essay-cover) {
		justify-content: center;
		text-align: center;
	}
	/* Essay text pages */
	.magazine :global(.mg-text) {
		padding: 9% 10% 11%;
		font-size: var(--mg-font);
		line-height: 1.5;
	}
	.magazine :global(.mg-head) {
		margin-bottom: 1.6em;
		font-family: var(--font-mono);
		font-size: 0.58em;
		letter-spacing: 0.14em;
		text-align: center;
		text-transform: uppercase;
		opacity: 0.55;
	}
	.magazine :global(.mg-body) {
		flex: 1;
		min-height: 0;
		overflow: hidden;
		column-width: 16em;
		column-gap: 1.8em;
		column-fill: auto;
		hyphens: auto;
		text-align: justify;
	}
	.magazine :global(.mg-body p) {
		margin: 0 0 0.9em;
	}
	.magazine :global(.mg-body blockquote) {
		margin: 0.3em 0 1em;
		padding: 0 1em;
		border: none;
		font-size: 1.08em;
		font-style: italic;
		text-align: left;
	}
	.magazine :global(.mg-body a) {
		color: inherit;
	}
	.magazine :global(.mg-first .mg-body > p:first-child::first-letter) {
		float: left;
		padding: 0.06em 0.08em 0 0;
		font-size: 3.4em;
		line-height: 0.82;
	}
</style>
