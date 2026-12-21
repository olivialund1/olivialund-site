<script>
	import { onDestroy, onMount } from 'svelte';
	import { projects } from '../data/projects';

	const TRAIL_ARC_DEG = 32;
	const TRAIL_SAMPLES = 16;

	const coloursAreVagueHref = projects.find((p) => p.slug === 'colors-are-vague').href;

	// Converts "[label](url)" inline links and blank-line paragraph breaks to HTML.
	// External (http/https) links open in a new tab; anything else (our own routes) stays in-tab.
	function renderBody(markdown) {
		return markdown
			.trim()
			.split(/\n\s*\n/)
			.map((paragraph) => {
				const html = paragraph
					.trim()
					.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label, url) => {
						const isExternal = /^https?:\/\//.test(url);
						const attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
						return `<a href="${url}"${attrs}>${label}</a>`;
					});
				return `<p>${html}</p>`;
			})
			.join('');
	}

	const VAGUENESS_BODY = `
Vagueness was the idea that bothered me enough to begin my deep dives. Attempting to build proper playlists, or ones that I felt perfectly captured a specific vibe or genre, began to feel impossible when trying to decide which songs belonged, and which just missed the mark. If it were a [Pop Punk](https://open.spotify.com/playlist/49XF9Y7Y4kknc73qzAbu3L?si=fa0a17ab5c174939) playlist, where's the line between Pop Punk and just regular Pop? Or Punk?

Colors were the simplest place to start, and thus my first piece was [Colors are vague](${coloursAreVagueHref}). While it's not perfect, I'm incredibly proud of myself for turning the ideas in my head into something tangible.

I'm still solving the music question, and am currently reading Glenn McDonald's [You Have Not Yet Heard Your Favourite Song](https://www.goodreads.com/book/show/199504414-you-have-not-yet-heard-your-favourite-song) in hopes of getting closer to an answer. Some ideas are bubbling to the surface, but with them are even more questions, naturally.
`;

	const GROUND_ZERO_BODY = `
A star whose design is based on the original favicon from my first iteration of this website.

I was itching to build a new personal website after my old one had sat archived for over a year. It was fun but outdated, and lacked the tech to support interactivity and the projects I had planned in my mind. But before I had any projects to actually publish, I spent an absurd amount of time brainstorming possible aesthetics for my new site. That was until I realized this was partially being done as a procrastination tool, and I owed it to myself to write a first piece before getting hung up on the wrapping.

The one concession: an accent color and a favicon. I've always loved stars, and they've been an anchor throughout the past few years even as my fashion and taste have evolved immensely. And thus, it's only fair the star serves as ground zero, as a reminder of the rough draft of what's now a working site.
`;

	const objects = [
		{
			slug: 'ground-zero',
			label: 'Ground Zero',
			img: '/star-comet.webp',
			epoch: '2026-06-29',
			date: 'June 29, 2026',
			a: 0.38,
			e: 0.35,
			omega: (210 * Math.PI) / 180,
			T: 75,
			size: 34,
			trailColor: 'var(--accent-purple)',
			body: renderBody(GROUND_ZERO_BODY),
		},
		{
			slug: 'vagueness',
			label: 'Vagueness',
			img: '/blue-green-orb.webp',
			epoch: '2026-07-06',
			date: 'July 6, 2026',
			a: 0.3,
			e: 0.18,
			omega: (40 * Math.PI) / 180,
			T: 45,
			size: 30,
			trailColor: 'var(--accent-teal)',
			body: renderBody(VAGUENESS_BODY),
		},
	];

	let containerEl;
	let objectEls = [];
	let trailPathEls = [];
	let trailGradientEls = [];
	let modalCloseEl;

	let width = 0;
	let height = 0;
	let sizeScale = 1;
	let reducedMotion = false;
	let canHover = false;
	let hoveredSlug = null;
	let activeModal = null;
	let lastFocusedEl = null;

	let rafId = null;
	let resizeObserver;
	let lastPositions = objects.map(() => ({ x: 0, y: 0 }));
	let pointerHoverSlug = null;
	let keyboardHoverSlug = null;

	function mod(n, m) {
		return ((n % m) + m) % m;
	}

	// Fades an image in once it's loaded. Checks `complete` up front in case the
	// image (e.g. served from cache, or already rendered before hydration) finished
	// loading before this action attached its listener, since `load` won't fire again.
	function fadeInOnLoad(node) {
		function onLoad() {
			node.classList.add('loaded');
		}
		if (node.complete) {
			onLoad();
		} else {
			node.addEventListener('load', onLoad);
		}
		return {
			destroy() {
				node.removeEventListener('load', onLoad);
			},
		};
	}

	function solveKepler(M, e) {
		let E = M;
		for (let i = 0; i < 4; i++) {
			E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
		}
		return E;
	}

	function orbitPosition(obj, timeMs) {
		const epochMs = Date.parse(obj.epoch);
		const t = (timeMs - epochMs) / 1000;
		const M = mod((2 * Math.PI * t) / obj.T, 2 * Math.PI);
		const E = solveKepler(M, obj.e);
		const r = obj.a * (1 - obj.e * Math.cos(E));
		const nu =
			2 *
			Math.atan2(
				Math.sqrt(1 + obj.e) * Math.sin(E / 2),
				Math.sqrt(1 - obj.e) * Math.cos(E / 2),
			);
		const theta = nu + obj.omega;
		return { x: r * Math.cos(theta), y: r * Math.sin(theta) };
	}

	function renderFrame(timeMs) {
		if (!width || !height) return;
		const minDim = Math.min(width, height);
		const centerX = width / 2;
		const centerY = height / 2;

		objects.forEach((obj, i) => {
			const { x, y } = orbitPosition(obj, timeMs);
			const px = x * minDim;
			const py = y * minDim;

			const btn = objectEls[i];
			if (btn) {
				btn.style.transform = `translate(-50%, -50%) translate(${px}px, ${py}px)`;
			}
			lastPositions[i] = { x: centerX + px, y: centerY + py };

			const trailDurationMs = ((obj.T * TRAIL_ARC_DEG) / 360) * 1000;
			const points = [];
			for (let s = 0; s <= TRAIL_SAMPLES; s++) {
				const sampleT = timeMs - trailDurationMs * (1 - s / TRAIL_SAMPLES);
				const p = orbitPosition(obj, sampleT);
				points.push([centerX + p.x * minDim, centerY + p.y * minDim]);
			}

			const path = trailPathEls[i];
			if (path) {
				const d = points
					.map(([px2, py2], idx) => `${idx === 0 ? 'M' : 'L'} ${px2.toFixed(2)} ${py2.toFixed(2)}`)
					.join(' ');
				path.setAttribute('d', d);
			}

			const gradient = trailGradientEls[i];
			if (gradient) {
				const [tx, ty] = points[0];
				const [hx, hy] = points[points.length - 1];
				gradient.setAttribute('x1', tx.toFixed(2));
				gradient.setAttribute('y1', ty.toFixed(2));
				gradient.setAttribute('x2', hx.toFixed(2));
				gradient.setAttribute('y2', hy.toFixed(2));
			}
		});
	}

	function tick() {
		renderFrame(Date.now());
		rafId = requestAnimationFrame(tick);
	}

	function startLoop() {
		if (rafId != null || reducedMotion) return;
		rafId = requestAnimationFrame(tick);
	}

	function stopLoop() {
		if (rafId != null) {
			cancelAnimationFrame(rafId);
			rafId = null;
		}
	}

	function measure() {
		if (!containerEl) return;
		const rect = containerEl.getBoundingClientRect();
		width = rect.width;
		height = rect.height;
		sizeScale = width < 480 ? 0.75 : 1;
		if (reducedMotion) {
			renderFrame(Date.now());
		}
	}

	// Hover is distance-based (not native :hover) because the orbiting buttons move
	// via CSS transforms every frame — Chrome re-hit-tests :hover on transform changes,
	// so a moving target under a stationary cursor would flicker the tooltip in and out.
	function updateHoverFromPointer(clientX, clientY) {
		if (!canHover || !containerEl) return;
		const rect = containerEl.getBoundingClientRect();
		const x = clientX - rect.left;
		const y = clientY - rect.top;
		let hitSlug = null;
		let hitDist = Infinity;
		objects.forEach((obj, i) => {
			const pos = lastPositions[i];
			const dist = Math.hypot(x - pos.x, y - pos.y);
			const radius = (obj.size * sizeScale) / 2 + 8;
			if (dist <= radius && dist < hitDist) {
				hitDist = dist;
				hitSlug = obj.slug;
			}
		});
		pointerHoverSlug = hitSlug;
		hoveredSlug = keyboardHoverSlug ?? pointerHoverSlug;
	}

	function clearPointerHover() {
		pointerHoverSlug = null;
		hoveredSlug = keyboardHoverSlug ?? null;
	}

	function handleFocusObject(obj) {
		if (!canHover) return;
		keyboardHoverSlug = obj.slug;
		hoveredSlug = keyboardHoverSlug;
	}

	function handleBlurObject() {
		keyboardHoverSlug = null;
		hoveredSlug = pointerHoverSlug;
	}

	function handleVisibility() {
		if (document.hidden) {
			stopLoop();
		} else {
			startLoop();
		}
	}

	function openModal(obj, triggerEl) {
		lastFocusedEl = triggerEl;
		hoveredSlug = null;
		activeModal = obj;
		document.body.style.overflow = 'hidden';
		requestAnimationFrame(() => modalCloseEl?.focus());
	}

	function closeModal() {
		activeModal = null;
		document.body.style.overflow = '';
		lastFocusedEl?.focus();
	}

	function handleModalKeydown(e) {
		if (e.key === 'Escape') {
			e.preventDefault();
			closeModal();
		} else if (e.key === 'Tab') {
			// Only the close button is focusable inside the modal — keep focus trapped there.
			e.preventDefault();
			modalCloseEl?.focus();
		}
	}

	onMount(() => {
		const mediaMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
		reducedMotion = mediaMotion.matches;
		const onMotionChange = (e) => {
			reducedMotion = e.matches;
			if (reducedMotion) {
				stopLoop();
				renderFrame(Date.now());
			} else if (!document.hidden) {
				startLoop();
			}
		};
		mediaMotion.addEventListener('change', onMotionChange);

		const mediaHover = window.matchMedia('(hover: hover) and (pointer: fine)');
		canHover = mediaHover.matches;
		const onHoverChange = (e) => {
			canHover = e.matches;
		};
		mediaHover.addEventListener('change', onHoverChange);

		measure();
		resizeObserver = new ResizeObserver(() => measure());
		resizeObserver.observe(containerEl);

		document.addEventListener('visibilitychange', handleVisibility);

		if (reducedMotion) {
			renderFrame(Date.now());
		} else {
			startLoop();
		}

		return () => {
			mediaMotion.removeEventListener('change', onMotionChange);
			mediaHover.removeEventListener('change', onHoverChange);
		};
	});

	onDestroy(() => {
		stopLoop();
		resizeObserver?.disconnect();
		if (typeof document !== 'undefined') {
			document.removeEventListener('visibilitychange', handleVisibility);
			document.body.style.overflow = '';
		}
	});
</script>

<div
	class="orrery"
	bind:this={containerEl}
	on:mousemove={(e) => updateHoverFromPointer(e.clientX, e.clientY)}
	on:mouseleave={clearPointerHover}
>
	<svg class="orbit-layer" aria-hidden="true">
		<defs>
			{#each objects as obj, i}
				<linearGradient id={`trail-gradient-${obj.slug}`} gradientUnits="userSpaceOnUse" bind:this={trailGradientEls[i]}>
					<stop offset="0%" style={`stop-color: ${obj.trailColor}; stop-opacity: 0`} />
					<stop offset="100%" style={`stop-color: ${obj.trailColor}; stop-opacity: 0.85`} />
				</linearGradient>
			{/each}
		</defs>
		{#each objects as obj, i}
			<path
				bind:this={trailPathEls[i]}
				fill="none"
				stroke={`url(#trail-gradient-${obj.slug})`}
				stroke-width="2"
				stroke-linecap="round"
			/>
		{/each}
	</svg>

	<div class="center-text">
		<p>Welcome to my world.</p>
		<p>See what I've been</p>
		<p>working on <a href="/projects">here</a>.</p>
	</div>

	{#each objects as obj, i}
		<div class="orbit-wrapper" bind:this={objectEls[i]}>
			<button
				type="button"
				class="orbit-object"
				style="width: {obj.size * sizeScale}px; height: {obj.size * sizeScale}px;"
				aria-label={obj.label}
				on:focus={() => handleFocusObject(obj)}
				on:blur={handleBlurObject}
				on:click={(e) => openModal(obj, e.currentTarget)}
			>
				<img src={obj.img} alt="" draggable="false" use:fadeInOnLoad />
			</button>
			{#if hoveredSlug === obj.slug}
				<span class="tooltip" role="tooltip">{obj.label}</span>
			{/if}
		</div>
	{/each}
</div>

{#if activeModal}
	<div class="modal-backdrop" on:click={closeModal} on:keydown={handleModalKeydown}>
		<div
			class="modal"
			role="dialog"
			aria-modal="true"
			aria-labelledby="orrery-modal-title"
			on:click|stopPropagation
		>
			<button class="modal-close" bind:this={modalCloseEl} on:click={closeModal} aria-label="Close">
				&times;
			</button>
			<div class="modal-panels">
				<div class="modal-image">
					<img
						src={activeModal.img}
						alt=""
						class:spin={!reducedMotion}
						draggable="false"
						use:fadeInOnLoad
					/>
				</div>
				<div class="modal-content">
					<h2 id="orrery-modal-title">{activeModal.label}</h2>
					<p class="modal-date">{activeModal.date}</p>
					<div class="modal-body">{@html activeModal.body}</div>
				</div>
			</div>
		</div>
	</div>
{/if}

<style>
	.orrery {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}
	.orbit-layer {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
	.center-text {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		text-align: center;
		z-index: 2;
		margin: 0;
	}
	.center-text p {
		margin: 0;
	}
	.center-text a {
		color: var(--text-primary);
		text-decoration: underline;
	}
	.orbit-wrapper {
		position: absolute;
		top: 50%;
		left: 50%;
		z-index: 1;
	}
	.orbit-object {
		display: block;
		background: none;
		border: none;
		padding: 0;
		margin: 0;
		cursor: pointer;
	}
	.orbit-object img {
		width: 100%;
		height: 100%;
		display: block;
		border-radius: 0;
		pointer-events: none;
		opacity: 0;
		transition: opacity 400ms;
	}
	.orbit-object img:global(.loaded) {
		opacity: 1;
	}
	.orbit-object:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 4px;
		border-radius: 50%;
	}
	.tooltip {
		position: absolute;
		bottom: calc(100% + 8px);
		left: 50%;
		transform: translateX(-50%);
		background: var(--modal-bg);
		color: var(--text-primary);
		padding: 0.3em 0.6em;
		font-size: 0.85rem;
		white-space: nowrap;
		border-radius: 4px;
		box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
		pointer-events: none;
	}

	.modal-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.5);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 100;
		padding: 1em;
	}
	.modal {
		position: relative;
		background: var(--modal-bg);
		color: var(--text-primary);
		border-radius: 24px;
		box-shadow: 0 20px 60px rgba(0, 0, 0, 0.25);
		width: 90vw;
		max-width: 760px;
		max-height: 80vh;
		overflow: hidden;
	}
	.modal-close {
		position: absolute;
		top: 0.75em;
		right: 1em;
		background: none;
		border: none;
		padding: 0.25em;
		font-size: 1.6rem;
		line-height: 1;
		font-family: inherit;
		color: var(--text-primary);
		cursor: pointer;
		z-index: 1;
	}
	.modal-panels {
		display: flex;
		flex-direction: row;
		max-height: 80vh;
	}
	.modal-image {
		flex: 0 0 38%;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 2em;
	}
	.modal-image img {
		max-width: 100%;
		max-height: 60%;
		border-radius: 0;
		opacity: 0;
		transition: opacity 400ms;
	}
	.modal-image img:global(.loaded) {
		opacity: 1;
	}
	.modal-image img.spin {
		animation: orrery-spin 24s linear infinite;
	}
	@keyframes orrery-spin {
		to {
			transform: rotate(360deg);
		}
	}
	.modal-content {
		flex: 1;
		min-width: 0;
		min-height: 0;
		overflow-y: auto;
		padding: 2em 2.5em 2em 0;
		text-align: left;
	}
	.modal-content h2 {
		margin: 0;
		font-size: 2.2rem;
	}
	.modal-date {
		color: var(--text-secondary);
		margin: 0.3em 0 1.2em;
	}
	.modal-body p {
		margin: 0 0 1em;
	}
	.modal-body p:last-child {
		margin-bottom: 0;
	}
	.modal-body :global(a) {
		color: var(--text-primary);
		text-decoration: underline;
	}
	.modal-body :global(a:hover) {
		opacity: 0.7;
	}

	@media (max-width: 600px) {
		.modal {
			max-height: 85vh;
		}
		.modal-panels {
			flex-direction: column;
			overflow-y: auto;
			max-height: 85vh;
		}
		.modal-image {
			flex: 0 0 auto;
			padding: 2em 2em 0;
		}
		.modal-content {
			flex: 0 0 auto;
			overflow-y: visible;
			min-height: auto;
			padding: 1.5em 2em 2em;
		}
	}
</style>
