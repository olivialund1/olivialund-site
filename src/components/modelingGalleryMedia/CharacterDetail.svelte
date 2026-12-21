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
	const n = cards.length;
	const wrap = (i) => ((i % n) + n) % n;
	const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
	const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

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
	const slotEls = {};

	// The middle card plus two either side; the outer ones are only there to slide in from.
	$: shown = [-2, -1, 0, 1, 2].map((d) => wrap(index + d));
	$: current = cards[wrap(Math.round(pos))];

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
		const t0 = performance.now();
		cancelAnimationFrame(raf);
		const frame = (now) => {
			const k = Math.min((now - t0) / D.slideMs, 1);
			pos = from + (to - from) * ease(k);
			place();
			if (k < 1) raf = requestAnimationFrame(frame);
			else {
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
		const img = slotEls[cards.indexOf(current)]?.querySelector('img');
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
	style="--card-w: {cardW}px; --card-h: {cardH}px; --fade: {D.fadeMs}ms; --bob-amp: {D.bob.amplitude}px; --bob-period: {D.bob.period}s; --name-font: {D.name.font}; --name-size: {D.name.size}; --name-spacing: {D.name.letterSpacing}; --sel: {CS.selection.color};"
>
	<div class="strip">
		{#each shown as i (cards[i].id)}
			{@const card = cards[i]}
			{@const near = Math.abs(i - index) <= 1 || Math.abs(i - index) >= n - 1}
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<div
				class="slot"
				class:center={i === index}
				bind:this={slotEls[i]}
				aria-hidden={i !== index}
				on:click={() => i !== index && go(offset(i) > 0 ? 1 : -1)}
			>
				<div class="fly">
					<div class="float">
						<!-- The middle card and its neighbours load the large image; the outer ones don't need it yet. -->
						<img
							src={near ? (card.srcLarge ?? card.src) : card.src}
							alt={i === index ? card.alt : ''}
							draggable="false"
							decoding="async"
							on:load={(e) => checkSharpness(e.currentTarget, card)}
						/>
					</div>
					<span class="shadow"></span>
				</div>
			</div>
		{/each}
	</div>

	<p class="name" aria-live="polite">{current?.name ?? ''}</p>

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
	.slot.center .float {
		animation: bob var(--bob-period) ease-in-out infinite;
		will-change: transform;
	}
	@keyframes bob {
		0%,
		100% {
			transform: translateY(calc(var(--bob-amp) * 0.5));
		}
		50% {
			transform: translateY(calc(var(--bob-amp) * -0.5));
		}
	}
	img {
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
		border-radius: 50%;
		background: radial-gradient(closest-side, rgba(0, 0, 0, 0.28), rgba(0, 0, 0, 0));
		filter: blur(3px);
		opacity: 0;
	}
	.slot.center .shadow {
		opacity: 1;
		animation: shadow var(--bob-period) ease-in-out infinite;
	}
	@keyframes shadow {
		0%,
		100% {
			transform: scale(1);
			opacity: 1;
		}
		50% {
			transform: scale(0.8);
			opacity: 0.55;
		}
	}

	.name {
		position: absolute;
		left: 0;
		right: 0;
		top: calc(50% + var(--card-h) / 2 - 0.25rem);
		margin: 0;
		color: #111111;
		font-family: var(--name-font);
		font-size: var(--name-size);
		letter-spacing: var(--name-spacing);
		text-align: center;
		text-transform: uppercase;
		opacity: 0;
		transition: opacity var(--fade);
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
	.ready .name,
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

	.reduced .slot.center .float,
	.reduced .slot.center .shadow {
		animation: none;
	}
</style>
