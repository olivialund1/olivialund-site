<script>
	import { onDestroy, onMount, tick } from 'svelte';
	import { GALLERY } from '../../lib/modelingGallery/config';

	// One character at a time, in a panorama strip: the current one in the middle, bobbing, with
	// its name below; neighbours turned toward it and peeking in at the edges. Navigating slides
	// the strip, turning the outgoing card away as the incoming one turns to face you.
	export let cards; // the grid's order
	export let start; // index that was opened
	export let fromRect = null; // the grid cell it flies out of
	export let reducedMotion = false;
	/** Where index i sits in the grid, for flying home. */
	export let getCellRect = (i) => null;
	export let onClosed = (i) => {};

	const CS = GALLERY.characterSelect;
	const D = CS.detail;
	const S = D.stats;

	/** Counts the number up from 0 as a character arrives, like a game's stat screen. */
	function countUp(node, value) {
		if (value == null || reducedMotion) {
			node.textContent = value == null ? '???' : String(value);
			return {};
		}
		let frame = 0;
		const t0 = performance.now();
		const run = (now) => {
			const k = Math.min((now - t0) / S.fillMs, 1);
			node.textContent = String(Math.round(value * (1 - Math.pow(1 - k, 3))));
			if (k < 1) frame = requestAnimationFrame(run);
		};
		frame = requestAnimationFrame(run);
		return { destroy: () => cancelAnimationFrame(frame) };
	}
	const n = cards.length;
	const wrap = (i) => ((i % n) + n) % n;
	const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
	const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
	// A press that lands mid-slide carries on from the current speed instead of starting from rest.
	const easeOut = (t) => 1 - Math.pow(1 - t, 3);

	let rootEl;
	let index = start; // the character in the middle
	let pos = start; // the strip's animated position (not wrapped)
	let goal = start; // where the current slide is heading (not wrapped)
	let cardW = 0;
	let cardH = 0;
	let spacing = 0;
	let ready = false; // neighbours, name and arrows fade in once the card has landed
	let closing = false;
	let raf = 0;
	let sliding = false;
	const slotEls = {};

	// The card nearest the strip's live position, plus two either side; the outer ones are only
	// there to slide in from. Following the live position (not where the slide started) means
	// a second press mid-slide still has its incoming card rendered.
	$: at = wrap(Math.round(pos));
	$: shown = [-2, -1, 0, 1, 2].map((d) => wrap(at + d));
	$: current = cards[at];
	let loaded = {}; // ids whose large image has arrived, so the small one under it can go

	/** Signed distance of card i from the strip position, the short way round. */
	function offset(i) {
		let d = (i - pos) % n;
		if (d > n / 2) d -= n;
		if (d < -n / 2) d += n;
		return d;
	}

	function layout() {
		const w = rootEl.clientWidth;
		const h = rootEl.clientHeight;
		cardH = Math.floor(Math.min(h * D.height, (w * D.maxWidth) / CS.aspect));
		cardW = Math.floor(cardH * CS.aspect);
		spacing = w * D.spacing;
		place();
	}

	function place() {
		for (const i of shown) {
			const el = slotEls[i];
			if (!el) continue;
			const o = offset(i);
			const near = clamp(Math.abs(o), 0, 1);
			el.style.transform =
				`translateX(${o * spacing}px) rotateY(${-clamp(o, -1, 1) * D.sideAngle}deg) ` +
				`scale(${1 - (1 - D.sideScale) * near})`;
			el.style.opacity = String(clamp(2 - Math.abs(o), 0, 1));
			el.style.zIndex = String(10 - Math.round(Math.abs(o) * 3));
		}
	}

	/** Slide to the next (1) or previous (-1) character, wrapping round. */
	export function go(dir) {
		if (closing) return;
		goal = Math.round(goal) + dir;
		if (reducedMotion) {
			index = wrap(goal);
			pos = goal = index;
			tick().then(place);
			return;
		}
		const from = pos;
		const to = goal;
		const curve = sliding ? easeOut : ease;
		const t0 = performance.now();
		cancelAnimationFrame(raf);
		sliding = true;
		const frame = (now) => {
			const k = Math.min((now - t0) / D.slideMs, 1);
			pos = from + (to - from) * curve(k);
			place();
			if (k < 1) raf = requestAnimationFrame(frame);
			else {
				sliding = false;
				index = wrap(to);
				pos = goal = index;
				tick().then(place);
			}
		};
		raf = requestAnimationFrame(frame);
	}

	/** Arrow keys step through the characters. */
	export function handleKey(e) {
		if (e.key === 'ArrowRight') go(1);
		else if (e.key === 'ArrowLeft') go(-1);
		else if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return false;
		return true;
	}

	export function currentIndex() {
		return wrap(Math.round(goal));
	}

	/** The card's middle and height on screen, for flying between it and the grid. */
	function flight(fly, rect) {
		const r = fly.getBoundingClientRect();
		const dx = rect.left + rect.width / 2 - (r.left + r.width / 2);
		const dy = rect.top + rect.height / 2 - (r.top + r.height / 2);
		return `translate(${dx}px, ${dy}px) scale(${rect.height / r.height})`;
	}

	/** Fly the card back to its grid cell, then hand back to the grid. */
	export async function close() {
		if (closing) return;
		closing = true;
		cancelAnimationFrame(raf);
		sliding = false;
		index = wrap(Math.round(goal));
		pos = goal = index;
		await tick();
		place();
		ready = false;
		const fly = slotEls[index]?.querySelector('.fly');
		const rect = getCellRect(index);
		if (!reducedMotion && fly && rect) {
			const a = fly.animate([{ transform: 'none' }, { transform: flight(fly, rect) }], {
				duration: D.flyMs,
				easing: 'cubic-bezier(0.3, 0, 0.2, 1)',
				fill: 'forwards',
			});
			await a.finished.catch(() => {});
		}
		onClosed(index);
	}

	// Touch: a horizontal swipe steps through the characters.
	let swipe = null;
	function onDown(e) {
		swipe = { x: e.clientX, y: e.clientY };
	}
	function onUp(e) {
		if (!swipe) return;
		const dx = e.clientX - swipe.x;
		const dy = e.clientY - swipe.y;
		swipe = null;
		if (Math.abs(dx) > D.swipePx && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
	}

	// Dev only: flag characters whose image is too small to be sharp at this size.
	let soft = [];
	function checkSharpness(img, card) {
		if (!import.meta.env.DEV || !img?.naturalHeight || wrap(Math.round(goal)) !== cards.indexOf(card)) return;
		const needed = Math.round(cardH * window.devicePixelRatio);
		if (needed <= img.naturalHeight || soft.some((s) => s.id === card.id)) return;
		console.warn(
			`[gallery] ${card.name}: shown ${needed}px tall (device pixels) but its image is ${img.naturalHeight}px, so it will look soft.`,
		);
		soft = [...soft, { id: card.id, name: card.name, needed, natural: img.naturalHeight }];
	}
	$: if (import.meta.env.DEV && ready && current) {
		const img = slotEls[cards.indexOf(current)]?.querySelector('img:not(.lo)');
		if (img?.complete) checkSharpness(img, current);
	}

	let resizeObserver;
	onMount(async () => {
		layout();
		resizeObserver = new ResizeObserver(layout);
		resizeObserver.observe(rootEl);
		await tick();
		place();
		const fly = slotEls[index]?.querySelector('.fly');
		if (!reducedMotion && fly && fromRect) {
			fly.animate([{ transform: flight(fly, fromRect) }, { transform: 'none' }], {
				duration: D.flyMs,
				easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
			});
		}
		ready = true;
		rootEl.focus({ preventScroll: true });
	});

	onDestroy(() => {
		cancelAnimationFrame(raf);
		resizeObserver?.disconnect();
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<section
	class="detail"
	class:ready
	class:reduced={reducedMotion}
	bind:this={rootEl}
	tabindex="-1"
	aria-roledescription="carousel"
	aria-label="Characters, one at a time"
	on:pointerdown={onDown}
	on:pointerup={onUp}
	on:pointercancel={() => (swipe = null)}
	style="--card-w: {cardW}px; --card-h: {cardH}px; --fade: {D.fadeMs}ms; --bob-amp: {D.bob.amplitude}px; --bob-period: {D.bob.period}s; --name-font: {D.name.font}; --name-size: {D.name.size}; --name-spacing: {D.name.letterSpacing}; --sel: {CS.selection.color}; --sel-glow: {CS.selection.glow}; --stat-font: {S.font}; --stat-size: {S.size}; --segments: {S.segments}; --fill-ms: {reducedMotion ? 0 : S.fillMs}ms; --track: {S.track};"
>
	<div class="strip">
		{#each shown as i (cards[i].id)}
			{@const card = cards[i]}
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<div
				class="slot"
				class:center={i === at}
				bind:this={slotEls[i]}
				aria-hidden={i !== at}
				on:click={() => i !== at && go(offset(i) > 0 ? 1 : -1)}
			>
				<div class="fly">
					<div class="float">
						<!-- The grid image is already cached, so it shows at once (also while the card flies
						     in); the large one covers it when it arrives. The five cards in the strip
						     load their large images, which prefetches the next two either way. -->
						{#if !loaded[card.id] && card.srcLarge}
							<img class="lo" src={card.src} alt="" draggable="false" />
						{/if}
						<img
							src={card.srcLarge ?? card.src}
							alt={i === at ? card.alt : ''}
							draggable="false"
							decoding="async"
							on:load={(e) => {
								loaded = { ...loaded, [card.id]: true };
								checkSharpness(e.currentTarget, card);
							}}
						/>
					</div>
					<span class="shadow"><span></span></span>
				</div>
			</div>
		{/each}
	</div>

	<div class="info" aria-live="polite">
		<p class="name">{current?.name ?? ''}</p>
		{#if current?.brand || current?.price !== undefined}
			{#key current.id}
				<div class="stats">
					{#if current.brand}
						<p class="brand">{current.brand}</p>
					{/if}
					{#if current.price !== undefined}
						<div class="stat">
							<span class="stat-label" aria-hidden="true">Price</span>
							<span class="bar" aria-hidden="true">
								<span
									class="fill"
									style="--p: {current.price == null ? 0 : Math.min(current.price / S.priceMax, 1)}"
								></span>
							</span>
							<span class="stat-value" aria-hidden="true" use:countUp={current.price}></span>
							<span class="sr-only">
								Price: {current.price == null
									? 'unknown'
									: current.price > S.priceMax
										? `${current.price}, over the ${S.priceMax} maximum`
										: `${current.price} out of ${S.priceMax}`}
							</span>
						</div>
					{/if}
				</div>
			{/key}
		{/if}
	</div>

	<button class="arrow prev" on:click={() => go(-1)} aria-label="Previous character">&lsaquo;</button>
	<button class="arrow next" on:click={() => go(1)} aria-label="Next character">&rsaquo;</button>

	{#if import.meta.env.DEV && soft.length}
		<aside class="dev-soft" aria-hidden="true">
			<strong>Dev: not sharp at this size</strong>
			{#each soft as s}
				<div>{s.name}: needs {s.needed}px, has {s.natural}px</div>
			{/each}
		</aside>
	{/if}
</section>

<style>
	.detail {
		position: absolute;
		inset: 0;
		z-index: 1;
		overflow: hidden;
		outline: none;
		touch-action: pan-y;
	}
	.strip {
		position: absolute;
		inset: 0;
		perspective: 1400px;
	}
	.slot {
		position: absolute;
		top: calc(50% - var(--card-h) / 2 - 1.5rem);
		left: calc(50% - var(--card-w) / 2);
		width: var(--card-w);
		height: var(--card-h);
		cursor: pointer;
		will-change: transform, opacity;
	}
	.slot.center {
		cursor: default;
	}
	.fly,
	.float {
		position: absolute;
		inset: 0;
	}
	/* Neighbours fade in once the middle card has landed, and out as it flies home. */
	.slot:not(.center) .fly {
		opacity: 0;
		transition: opacity var(--fade);
	}
	.ready .slot:not(.center) .fly {
		opacity: 1;
	}
	/* Every card in the strip bobs all the time, so a card arriving in the middle is already
	 * mid-bob and nothing jumps when the slide ends. The cycle starts at rest (a sine wave from
	 * zero: each quarter eases out to a peak, then in toward zero), so a card entering the
	 * strip starts moving smoothly too. */
	.float {
		animation: bob var(--bob-period) linear infinite;
		will-change: transform;
	}
	@keyframes bob {
		0%,
		50%,
		100% {
			transform: translateY(0);
			animation-timing-function: cubic-bezier(0.61, 1, 0.88, 1);
		}
		25% {
			transform: translateY(calc(var(--bob-amp) * -0.5));
			animation-timing-function: cubic-bezier(0.12, 0, 0.39, 0);
		}
		75% {
			transform: translateY(calc(var(--bob-amp) * 0.5));
			animation-timing-function: cubic-bezier(0.12, 0, 0.39, 0);
		}
	}
	img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		max-width: none;
		border-radius: 0;
		object-fit: contain;
		user-select: none;
		-webkit-user-drag: none;
	}
	.shadow {
		position: absolute;
		bottom: -1%;
		left: 22%;
		right: 22%;
		height: 4%;
		filter: blur(3px);
		opacity: 0;
		transition: opacity var(--fade);
	}
	/* Only the middle card casts a shadow; it fades between cards instead of switching. The
	 * inner span follows the bob (same timing), shrinking and fading as the card rises. */
	.slot.center .shadow {
		opacity: 1;
	}
	.shadow > span {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: radial-gradient(closest-side, rgba(0, 0, 0, 0.28), rgba(0, 0, 0, 0));
		animation: shadow var(--bob-period) linear infinite;
	}
	@keyframes shadow {
		0%,
		50%,
		100% {
			transform: scale(0.9);
			opacity: 0.78;
			animation-timing-function: cubic-bezier(0.61, 1, 0.88, 1);
		}
		25% {
			transform: scale(0.8);
			opacity: 0.55;
			animation-timing-function: cubic-bezier(0.12, 0, 0.39, 0);
		}
		75% {
			transform: scale(1);
			opacity: 1;
			animation-timing-function: cubic-bezier(0.12, 0, 0.39, 0);
		}
	}

	.info {
		position: absolute;
		left: 0;
		right: 0;
		top: calc(50% + var(--card-h) / 2 - 0.25rem);
		opacity: 0;
		transition: opacity var(--fade);
	}
	.name {
		margin: 0;
		color: #111111;
		font-family: var(--name-font);
		font-size: var(--name-size);
		letter-spacing: var(--name-spacing);
		text-align: center;
		text-transform: uppercase;
	}

	/* Brand and price, like a character's stats in a game: small mono caps, and the price as a
	 * segmented bar that fills (and counts up) as each character arrives. */
	.stats {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.35rem;
		margin-top: 0.45rem;
		font-family: var(--stat-font);
		font-size: var(--stat-size);
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: #5f5f5f;
	}
	.brand {
		margin: 0;
	}
	.stat {
		display: flex;
		align-items: center;
		gap: 0.7em;
	}
	.bar {
		position: relative;
		width: 9.5rem;
		height: 0.55rem;
		background: var(--track);
		/* Cut track and fill into equal segments, like a game's stat meter. */
		-webkit-mask: repeating-linear-gradient(
			90deg,
			#000 0 calc(100% / var(--segments) - 2px),
			transparent calc(100% / var(--segments) - 2px) calc(100% / var(--segments))
		);
		mask: repeating-linear-gradient(
			90deg,
			#000 0 calc(100% / var(--segments) - 2px),
			transparent calc(100% / var(--segments) - 2px) calc(100% / var(--segments))
		);
	}
	.fill {
		position: absolute;
		inset: 0;
		background: linear-gradient(90deg, var(--sel-glow), var(--sel));
		transform: scaleX(var(--p));
		transform-origin: left;
		animation: fill var(--fill-ms) cubic-bezier(0.2, 0.7, 0.2, 1);
	}
	@keyframes fill {
		from {
			transform: scaleX(0);
		}
	}
	.stat-value {
		min-width: 3ch;
		color: #111111;
		font-variant-numeric: tabular-nums;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	.arrow {
		position: absolute;
		top: calc(50% - 1.5rem - 1.5rem);
		width: 3rem;
		height: 3rem;
		border: none;
		border-radius: 50%;
		background: none;
		color: #111111;
		font: inherit;
		font-family: var(--name-font);
		font-size: 2.6rem;
		line-height: 1;
		cursor: pointer;
		opacity: 0;
		transition: opacity var(--fade);
		z-index: 20;
	}
	.arrow.prev {
		left: max(0.75rem, env(safe-area-inset-left));
	}
	.arrow.next {
		right: max(0.75rem, env(safe-area-inset-right));
	}
	.arrow:hover {
		background: rgba(0, 0, 0, 0.05);
	}
	.arrow:focus-visible {
		outline: 2px solid var(--sel);
		outline-offset: 2px;
	}
	.ready .info,
	.ready .arrow {
		opacity: 1;
	}

	.dev-soft {
		position: absolute;
		left: 0.75rem;
		bottom: 0.75rem;
		z-index: 30;
		max-width: 22rem;
		max-height: 40%;
		overflow: auto;
		padding: 0.5rem 0.75rem;
		border: 1px solid #e3b04b;
		border-radius: 6px;
		background: #fff8e6;
		color: #5a4300;
		font: 12px/1.4 ui-monospace, monospace;
	}

	.reduced .float,
	.reduced .shadow > span {
		animation: none;
	}
</style>
