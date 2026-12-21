<script>
	import { onDestroy, onMount, tick } from 'svelte';
	import { backShading, createSpin, kick, step } from '../../lib/modelingGallery/cardSpin';
	import { GALLERY } from '../../lib/modelingGallery/config';
	import CharacterDetail from './CharacterDetail.svelte';

	// media type "character-select": a white screen of cut-out figures that bob and spin like
	// playing cards. A sweep of the cursor (or a finger) across them sets off a wave of spins.
	export let piece;
	export let titleId;
	export let reducedMotion = false;

	const CS = GALLERY.characterSelect;
	const media = piece.media;
	// ?back=silver|iridescent overrides the finish, for comparing them.
	const backParam = new URLSearchParams(window.location.search).get('back');
	const finish = backParam === 'silver' || backParam === 'iridescent' ? backParam : media.backFinish;
	const rand = (min, max) => min + Math.random() * (max - min);

	// A fresh shuffle on every visit.
	function shuffle(list) {
		const a = [...list];
		for (let i = a.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[a[i], a[j]] = [a[j], a[i]];
		}
		return a;
	}
	const cards = shuffle(media.characters.filter((c) => !c.excluded)).map((c) => ({
		...c,
		spin: createSpin(),
		bobPeriod: rand(CS.bob.period[0], CS.bob.period[1]),
		bobAmp: rand(CS.bob.amplitude[0], CS.bob.amplitude[1]),
		jitter: Math.random() * CS.bob.jitter,
	}));

	let rootEl;
	const buttons = [];
	const spinners = [];
	const backs = [];
	let cols = media.columns;
	let cardW = 0;
	let cardH = 0;
	let portrait = false;
	let selected = 0;
	let hovered = -1; // reduced motion: hover shows the highlight instead of spinning

	// Landscape uses the data's columns × rows; portrait (phones) uses the transpose and scrolls.
	function layout() {
		const w = rootEl.clientWidth;
		const h = rootEl.clientHeight;
		portrait = w < h;
		const wide = Math.max(media.columns, media.rows);
		const narrow = Math.min(media.columns, media.rows);
		cols = portrait ? narrow : wide;
		const rows = Math.ceil(cards.length / cols);
		const fitW = (w - CS.padding.x * 2 - (cols - 1) * CS.gap.x) / cols;
		const fitH = (h - CS.padding.top - CS.padding.bottom - (rows - 1) * CS.gap.y) / rows;
		cardW = Math.floor(portrait ? fitW : Math.min(fitW, fitH * CS.aspect));
		cardH = Math.floor(cardW / CS.aspect);
	}

	// Bob phase: a soft diagonal wave across the grid, plus a little randomness.
	$: bobDelay = (i) => -(((i % cols) + Math.floor(i / cols)) * CS.bob.wave + cards[i].jitter);

	// ---- Spinning ----
	const spinning = new Set();
	let frame = 0;
	let last = 0;

	function apply(i) {
		const { angle } = cards[i].spin;
		spinners[i].style.transform = `rotateY(${angle}deg)`;
		const { band, glint, hue, shift } = backShading(angle);
		const back = backs[i];
		back.style.setProperty('--band', `${band}%`);
		back.style.setProperty('--glint', glint.toFixed(3));
		back.style.setProperty('--hue', `${hue}deg`);
		back.style.setProperty('--shift', `${shift}%`);
	}

	function tickSpins(now) {
		const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
		last = now;
		for (const i of spinning) {
			const moving = step(cards[i].spin, dt);
			apply(i);
			if (!moving) spinning.delete(i);
		}
		if (spinning.size) frame = requestAnimationFrame(tickSpins);
		else frame = last = 0;
	}

	function spinCard(i, sweep) {
		if (reducedMotion || i < 0) return;
		kick(cards[i].spin, sweep);
		spinning.add(i);
		if (!frame) frame = requestAnimationFrame(tickSpins);
	}

	// ---- Sweeps ----
	// Horizontal pointer speed (px/s), smoothed; its sign gives the spin direction.
	let sweep = 0;
	let lastX = 0;
	let lastT = 0;
	function track(e) {
		if (lastT) {
			const dt = Math.max(e.timeStamp - lastT, 1) / 1000;
			const v = (e.clientX - lastX) / dt;
			// After a pause, start fresh rather than carrying the last sweep's direction.
			sweep = dt > 0.12 ? v : sweep * 0.4 + v * 0.6;
		}
		lastX = e.clientX;
		lastT = e.timeStamp;
	}

	const indexOf = (el) => (el?.closest?.('.card') ? Number(el.closest('.card').dataset.index) : -1);

	// Mouse: entering a card spins it; resting on it doesn't.
	function onEnter(e, i) {
		if (e.pointerType !== 'mouse') return;
		if (reducedMotion) hovered = i;
		else spinCard(i, sweep);
	}

	function onLeave(e, i) {
		if (hovered === i) hovered = -1;
	}

	// Touch: the browser keeps a finger's events on the card it started on, so find the card under
	// the finger ourselves. A horizontal swipe spins every card it crosses; vertical still scrolls.
	let touch = null; // { start, x, y, swiping, current }
	let lastPointerDown = 0;
	let lastPointerType = 'mouse';
	function onDown(e) {
		lastPointerDown = e.timeStamp;
		lastPointerType = e.pointerType;
		lastT = 0;
		track(e);
		if (e.pointerType !== 'mouse') touch = { x: e.clientX, y: e.clientY, swiping: false, current: indexOf(e.target) };
	}

	function onMove(e) {
		track(e);
		if (!touch) return;
		if (!touch.swiping && Math.abs(e.clientX - touch.x) > 10 && Math.abs(e.clientX - touch.x) > Math.abs(e.clientY - touch.y)) {
			touch.swiping = true;
			spinCard(touch.current, sweep);
		}
		if (touch.swiping) {
			const i = indexOf(document.elementFromPoint(e.clientX, e.clientY));
			if (i >= 0 && i !== touch.current) {
				touch.current = i;
				spinCard(i, sweep);
			}
		}
	}

	let swiped = false; // a swipe that ends on a card isn't a tap
	function onUp() {
		swiped = !!touch?.swiping;
		touch = null;
	}

	// ---- Selection: the game cursor is keyboard focus ----
	// A click or Enter opens the card in the detail view. On touch, the first tap selects and spins
	// the card (moving the game cursor onto it) and a second tap opens it. Without the detail view,
	// every activation just selects and spins.
	function activate(i, e) {
		if (swiped) {
			swiped = false;
			return;
		}
		const tap = lastPointerType !== 'mouse' && e.detail !== 0; // e.detail is 0 for Enter/Space
		if (media.detailView && (!tap || i === selected)) {
			openDetail(i);
			return;
		}
		selected = i;
		spinCard(i, CS.spin.keyboardSweep * (sweep < 0 ? -1 : 1));
	}

	// Tab (or an arrow key moving focus) lands on a card: select it and spin it once. Focus that
	// comes from a click or tap is left to the click.
	function onFocusIn(e) {
		const i = indexOf(e.target);
		if (i < 0 || i === selected || e.timeStamp - lastPointerDown <= 300) return;
		selected = i;
		spinCard(i, CS.spin.keyboardSweep);
	}

	// ---- Detail view ----
	let detail = null; // { start, fromRect }
	let detailView; // the CharacterDetail instance
	let gridHidden = false; // faded out behind the detail view
	let flying = -1; // the grid card whose detail is flying, hidden so it isn't shown twice

	function openDetail(i) {
		if (detail) return;
		selected = i;
		flying = i;
		gridHidden = true;
		detail = { start: i, fromRect: buttons[i].getBoundingClientRect() };
	}

	/** Where card i sits in the grid, scrolled into view first (phones scroll). */
	function cellRect(i) {
		flying = i;
		buttons[i].scrollIntoView({ block: 'nearest' });
		return buttons[i].getBoundingClientRect();
	}

	async function onDetailClosed(i) {
		detail = null;
		flying = -1;
		selected = i;
		await tick();
		buttons[i]?.focus({ preventScroll: true });
	}

	/** The close button and Esc step back from the detail view to the grid first. */
	export function handleClose() {
		if (!detail) return false;
		gridHidden = false;
		// The cursor waits on the card that's flying home, not the one first opened.
		selected = detailView?.currentIndex() ?? selected;
		detailView?.close();
		return true;
	}

	/** Arrow keys move the cursor around the grid, game-style (or step through the detail view). */
	export function handleKey(e) {
		if (detail) return detailView?.handleKey(e) ?? true;
		const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
		const move = moves[e.key];
		if (!move) return false;
		const col = selected % cols;
		const row = Math.floor(selected / cols);
		const c = Math.min(Math.max(col + move[0], 0), cols - 1);
		const r = Math.max(row + move[1], 0);
		const next = r * cols + c;
		if (next < cards.length) buttons[next].focus();
		return true;
	}

	let resizeObserver;
	onMount(async () => {
		layout();
		resizeObserver = new ResizeObserver(layout);
		resizeObserver.observe(rootEl);
		await tick();
		// The top-left card starts selected, with focus, so Tab and Enter work straight away.
		buttons[0]?.focus({ preventScroll: true });
	});

	onDestroy(() => {
		cancelAnimationFrame(frame);
		resizeObserver?.disconnect();
	});
</script>

<div
	class="select"
	class:reduced={reducedMotion}
	bind:this={rootEl}
	style="--bg: {CS.background}; --fade: {reducedMotion ? 0 : CS.fadeMs}ms; --detail-fade: {CS.detail.fadeMs}ms; --sel: {CS.selection.color}; --sel-glow: {CS.selection.glow}; --sel-w: {CS.selection.width}px; --sel-r: {CS.selection.radius}px; --sel-inset: {CS.selection.inset}px;"
>
	<h2 id={titleId} class="sr-only">{piece.title}</h2>
	<div
		class="grid"
		class:portrait
		class:hidden={gridHidden}
		inert={detail !== null}
		role="group"
		aria-label="Characters"
		style="grid-template-columns: repeat({cols}, {cardW}px); column-gap: {CS.gap.x}px; row-gap: {CS.gap.y}px; padding: {CS.padding.top}px {CS.padding.x}px {CS.padding.bottom}px;"
		on:pointerdown={onDown}
		on:pointermove={onMove}
		on:pointerup={onUp}
		on:pointercancel={onUp}
		on:focusin={onFocusIn}
	>
		{#each cards as card, i (card.id)}
			<button
				class="card"
				class:selected={i === selected}
				class:hovered={i === hovered}
				class:flying={i === flying}
				data-index={i}
				aria-label={card.name}
				bind:this={buttons[i]}
				on:pointerenter={(e) => onEnter(e, i)}
				on:pointerleave={(e) => onLeave(e, i)}
				on:click={(e) => activate(i, e)}
				style="width: {cardW}px; height: {cardH}px; --bob-period: {card.bobPeriod}s; --bob-delay: {bobDelay(i)}s; --bob-amp: {card.bobAmp}px;"
			>
				<span class="shadow"></span>
				<span class="float">
					<span class="spinner" bind:this={spinners[i]}>
						<img class="front" src={card.src} alt={card.alt} draggable="false" decoding="async" />
						<span class="back {finish}" bind:this={backs[i]} style="--mask: url({card.src});"></span>
					</span>
				</span>
			</button>
		{/each}
	</div>

	{#if detail}
		<CharacterDetail
			bind:this={detailView}
			{cards}
			start={detail.start}
			fromRect={detail.fromRect}
			{reducedMotion}
			getCellRect={cellRect}
			onClosed={onDetailClosed}
		/>
	{/if}
</div>

<style>
	.select {
		position: absolute;
		inset: 0;
		overflow-x: hidden;
		overflow-y: auto;
		background: var(--bg);
		animation: fade-in var(--fade) ease both;
		/* Faint noise for the chrome gradients, so they don't band. */
		--noise: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E");
	}
	@keyframes fade-in {
		from {
			opacity: 0;
		}
	}
	.grid {
		display: grid;
		justify-content: center;
		align-content: center;
		min-height: 100%;
		box-sizing: border-box;
		touch-action: pan-y;
	}
	.grid.portrait {
		align-content: start;
	}
	/* Behind the detail view the grid fades out; the opened card is hidden while it flies. */
	.grid {
		transition: opacity var(--detail-fade);
	}
	.grid.hidden {
		opacity: 0;
	}
	.card.flying .float,
	.card.flying .shadow {
		visibility: hidden;
	}

	.card {
		position: relative;
		padding: 0;
		border: none;
		background: none;
		cursor: pointer;
		/* Each card has its own perspective, so it spins about its own axis. */
		perspective: 1100px;
		-webkit-tap-highlight-color: transparent;
	}
	.card:focus,
	.card:focus-visible {
		outline: none;
	}
	/* The game cursor: a rounded, playing-card-shaped outline. */
	.card::after {
		content: '';
		position: absolute;
		inset: var(--sel-inset);
		border: var(--sel-w) solid var(--sel);
		box-shadow:
			0 0 14px 1px color-mix(in srgb, var(--sel-glow) 70%, transparent),
			inset 0 0 10px color-mix(in srgb, var(--sel-glow) 35%, transparent);
		border-radius: var(--sel-r);
		opacity: 0;
		transition: opacity 0.15s;
		pointer-events: none;
	}
	.card.selected::after,
	.card.hovered::after {
		opacity: 1;
	}

	.float,
	.spinner {
		position: absolute;
		inset: 0;
		will-change: transform;
	}
	.float {
		animation: bob var(--bob-period) ease-in-out var(--bob-delay) infinite;
	}
	.spinner {
		transform-style: preserve-3d;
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

	/* A soft shadow under the feet that shrinks and fades as the card rises. */
	.shadow {
		position: absolute;
		bottom: 0;
		left: 22%;
		right: 22%;
		height: 4%;
		border-radius: 50%;
		background: radial-gradient(closest-side, rgba(0, 0, 0, 0.3), rgba(0, 0, 0, 0));
		filter: blur(2px);
		animation: shadow var(--bob-period) ease-in-out var(--bob-delay) infinite;
		will-change: transform, opacity;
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

	.front,
	.back {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
	}
	.front {
		max-width: none;
		border-radius: 0;
		object-fit: contain;
		user-select: none;
		-webkit-user-drag: none;
	}
	/* The back is the figure's own shape in chrome: masked to the front image's alpha. */
	.back {
		transform: rotateY(180deg);
		-webkit-mask: var(--mask) center / contain no-repeat;
		mask: var(--mask) center / contain no-repeat;
	}
	/* Polished metal: high-contrast chrome bands that slide as the card turns, a sharp specular band
	   that sweeps across it, a glint near edge-on, and faint noise so the gradients don't band. */
	.back.silver,
	.back.iridescent {
		--chrome: linear-gradient(
				180deg,
				#eef0f2 0%,
				#8a9097 10%,
				#f4f5f7 20%,
				#4f555c 34%,
				#b9bec4 46%,
				#e7e9ec 52%,
				#5b6168 64%,
				#a8adb3 78%,
				#eceef0 90%,
				#666c73 100%
			)
			0 var(--shift, 50%) / 100% 220%;
		--specular: linear-gradient(
			100deg,
			transparent calc(var(--band, 50%) - 16%),
			rgba(255, 255, 255, 0.35) calc(var(--band, 50%) - 6%),
			#ffffff var(--band, 50%),
			rgba(255, 255, 255, 0.35) calc(var(--band, 50%) + 6%),
			transparent calc(var(--band, 50%) + 16%)
		);
		filter: brightness(calc(0.9 + var(--glint, 0) * 0.6));
	}
	.back.silver {
		background: var(--noise), var(--specular), var(--chrome);
		background-blend-mode: overlay, normal, normal;
	}
	/* Like a CD: a faded, pastel rainbow that repeats as it fans out from a point above the figure
	   and turns with the card, over a lighter chrome. The rainbow takes the chrome's light and dark
	   (color blend), so it still reads as metal; a few mid-grey bands keep the figure clear on white. */
	.back.iridescent {
		background:
			var(--noise),
			var(--specular),
			repeating-conic-gradient(
				from var(--hue, 0deg) at 50% -6%,
				hsl(350 45% 80%) 0deg,
				hsl(30 50% 80%) 18deg,
				hsl(60 45% 80%) 36deg,
				hsl(130 35% 78%) 54deg,
				hsl(185 45% 78%) 72deg,
				hsl(225 45% 82%) 90deg,
				hsl(280 40% 82%) 108deg,
				hsl(350 45% 80%) 126deg
			),
			linear-gradient(
					180deg,
					#f7f8fa 0%,
					#c2c6cb 10%,
					#fafbfc 20%,
					#9aa0a6 34%,
					#dde0e4 46%,
					#f3f4f6 52%,
					#a7acb2 64%,
					#d1d5d9 78%,
					#f6f7f9 90%,
					#b1b6bb 100%
				)
				0 var(--shift, 50%) / 100% 220%;
		background-blend-mode: overlay, normal, color, normal;
	}

	/* Reduced motion: no bobbing, no spins; hover and focus show the cursor outline instead. */
	.reduced .float,
	.reduced .shadow {
		animation: none;
	}
</style>
