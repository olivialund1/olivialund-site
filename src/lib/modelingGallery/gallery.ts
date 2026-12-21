import { Raycaster, Vector2, type Object3D } from 'three';
import type { Piece, Spot } from '../../data/modelingGallery';
import { GALLERY } from './config';
import { createControls } from './controls';
import { createDiscs } from './discs';
import { createPieces, type PieceTarget } from './pieces';
import { createGalleryScene } from './scene';

const DEG = Math.PI / 180;

export type Quality = 'high' | 'low';

export interface MountOptions {
	spots: Spot[];
	pieces: Piece[];
	startSpotId: string;
	startHeading: number; // degrees
	startPitch?: number; // degrees
	/** Force a tier (from ?quality=); otherwise start high and measure. */
	quality?: Quality;
	/** A piece or its wall label was clicked. */
	onOpen?: (target: PieceTarget, pieceId: string) => void;
}

/** Something in the scene that can be hovered and clicked. */
interface Pickable {
	object: Object3D;
	enabled: () => boolean;
	setHover: (hover: boolean) => void;
	activate: () => void;
}

/**
 * Builds the room inside `canvas`. While the discs are animating it renders continuously,
 * pausing when the tab is hidden or an overlay is open; under reduced motion it renders only
 * when something changes.
 */
export function mountGallery(canvas: HTMLCanvasElement, opts: MountOptions) {
	const gallery = createGalleryScene(canvas);
	const { camera } = gallery;

	const start = opts.spots.find((s) => s.id === opts.startSpotId) ?? opts.spots[0];
	let currentSpotId = start.id;

	const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
	let reducedMotion = motionQuery.matches;
	let paused = false;

	let frame = 0;
	let lastTime = 0;

	function looping() {
		return !reducedMotion && !paused && !document.hidden;
	}

	function requestRender() {
		if (frame) return;
		frame = requestAnimationFrame(tick);
	}

	function tick(time: number) {
		frame = 0;
		// Clamp dt so a backgrounded tab doesn't jump on return.
		const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 1 / 60;
		if (window.devicePixelRatio !== renderedDpr) resize();
		const moving = controls.update(dt);
		applyCamera();
		if (!reducedMotion) gallery.setGrainTime(time / 1000);
		const discsBusy = discs.update(dt, camera, canvas.height);
		const piecesBusy = pieces.update(dt, camera.projectionMatrix.elements[5] * canvas.height * 0.5);
		// The camera may have moved under a still mouse, so re-pick before drawing.
		if (mouse) updateHover();
		gallery.render();
		measure(time);
		if (looping() || moving || discsBusy || piecesBusy) {
			lastTime = time;
			requestRender();
		} else {
			lastTime = 0;
		}
	}

	function applyCamera() {
		camera.rotation.y = controls.heading;
		camera.rotation.x = controls.pitch;
		camera.position.x = controls.position.x;
		camera.position.z = controls.position.z;
		camera.updateMatrixWorld();
	}

	// Quality: start high, average the frame time over the first couple of seconds of
	// continuous rendering, and drop to low if it's over budget. ?quality= skips the measuring.
	const Q = GALLERY.quality;
	let quality: Quality = opts.quality ?? 'high';
	let measuring = !opts.quality;
	let measureStart = 0;
	let measureFrames = 0;
	let measurePrev = 0;
	let measureTotal = 0;

	function setQuality(tier: Quality) {
		quality = tier;
		discs.setQuality(tier);
		pieces.setQuality(tier);
		gallery.setReflections(tier === 'high');
		canvas.dataset.quality = tier;
	}

	function measure(time: number) {
		if (!measuring) return;
		// Only count consecutive frames of the continuous loop.
		if (!looping() || !measurePrev) {
			measurePrev = looping() ? time : 0;
			return;
		}
		if (!measureStart) measureStart = time;
		if (time - measureStart > Q.warmupMs) {
			measureTotal += time - measurePrev;
			measureFrames++;
		}
		measurePrev = time;
		if (time - measureStart >= Q.warmupMs + Q.measureMs && measureFrames > 0) {
			measuring = false;
			if (measureTotal / measureFrames > Q.frameBudgetMs) setQuality('low');
		}
	}

	function resetMeasure() {
		measurePrev = measureStart = measureFrames = measureTotal = 0;
	}

	// Reduced motion: instead of gliding, fade the room out, jump, and fade back in.
	let fadeTimer = 0;
	function fadeTo(spot: Spot) {
		const ms = GALLERY.reducedMotionFadeMs;
		canvas.style.transition = `opacity ${ms}ms linear`;
		canvas.style.opacity = '0';
		fadeTimer = window.setTimeout(() => {
			controls.jumpTo(spot);
			canvas.style.opacity = '1';
			fadeTimer = window.setTimeout(() => {
				fadeTimer = 0;
				canvas.style.transition = '';
			}, ms);
		}, ms);
	}

	// Discs: the one you're standing on (or gliding to) can't be picked; it fades out as you near it.
	const discs = createDiscs(gallery.scene, gallery.track, opts.spots);
	discs.setMotion(!reducedMotion);

	const pieces = createPieces(gallery.scene, gallery.track, gallery.renderer, opts.pieces, requestRender);
	pieces.setMotion(!reducedMotion);
	setQuality(quality);

	const pickables: Pickable[] = [
		...discs.handles.map((h) => ({
			object: h.hit,
			enabled: () => h.spot.id !== currentSpotId && h.fade > 0.5,
			setHover: h.setHover,
			activate: () => {
				if (fadeTimer) return; // mid-fade
				h.ripple();
				currentSpotId = h.spot.id;
				if (reducedMotion) fadeTo(h.spot);
				else controls.glideTo(h.spot);
			},
		})),
		...pieces.handles.map((h) => ({
			object: h.object,
			enabled: () => true,
			setHover: h.setHover,
			activate: () => opts.onOpen?.(h.target, h.piece.id),
		})),
	];

	// Picking
	const raycaster = new Raycaster();
	const ndc = new Vector2();
	let mouse: { x: number; y: number } | null = null;
	let hovered: Pickable | null = null;
	let hoverFrame = 0;

	function pick(clientX: number, clientY: number): Pickable | null {
		const rect = canvas.getBoundingClientRect();
		ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
		raycaster.setFromCamera(ndc, camera);
		const active = pickables.filter((p) => p.enabled());
		const hit = raycaster.intersectObjects(
			active.map((p) => p.object),
			false,
		)[0];
		return hit ? (active.find((p) => p.object === hit.object) ?? null) : null;
	}

	function setHovered(next: Pickable | null) {
		if (next === hovered) return false;
		hovered?.setHover(false);
		next?.setHover(true);
		hovered = next;
		canvas.style.cursor = next ? 'pointer' : '';
		return true;
	}

	function updateHover() {
		return setHovered(mouse ? pick(mouse.x, mouse.y) : null);
	}

	const controls = createControls({
		canvas,
		radiansPerPixel: () => gallery.horizontalFov() / Math.max(canvas.clientWidth, 1),
		pitchRadiansPerPixel: () => (camera.fov * DEG) / Math.max(canvas.clientHeight, 1),
		requestRender,
		start: { x: start.x, z: start.z },
		startHeading: opts.startHeading * DEG,
		startPitch: (opts.startPitch ?? 0) * DEG,
		onTap(x, y) {
			const target = pick(x, y);
			if (target) {
				target.activate();
				requestRender();
			}
		},
		onHover(x, y) {
			mouse = { x, y };
			if (looping()) return; // the loop re-picks every frame
			// Otherwise throttle to one raycast per frame, and only redraw if the target changed.
			if (hoverFrame) return;
			hoverFrame = requestAnimationFrame(() => {
				hoverFrame = 0;
				if (updateHover()) requestRender();
			});
		},
		onHoverEnd() {
			mouse = null;
			if (setHovered(null)) requestRender();
		},
	});
	applyCamera();

	let renderedDpr = window.devicePixelRatio;
	function resize() {
		renderedDpr = window.devicePixelRatio;
		gallery.resize(canvas.clientWidth, canvas.clientHeight);
		requestRender();
	}
	const resizeObserver = new ResizeObserver(resize);
	resizeObserver.observe(canvas);

	// Moving the window to a screen with a different pixel ratio doesn't resize the canvas,
	// so watch the ratio itself (the continuous loop also checks it every frame).
	let dprQuery: MediaQueryList | null = null;
	function watchDpr() {
		dprQuery?.removeEventListener('change', onDprChange);
		dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
		dprQuery.addEventListener('change', onDprChange);
	}
	function onDprChange() {
		resize();
		watchDpr();
	}
	watchDpr();

	function onVisibility() {
		resetMeasure();
		if (!document.hidden) requestRender();
	}
	document.addEventListener('visibilitychange', onVisibility);

	function onMotionChange(e: MediaQueryListEvent) {
		reducedMotion = e.matches;
		discs.setMotion(!reducedMotion);
		pieces.setMotion(!reducedMotion);
	setQuality(quality);
		resetMeasure();
		requestRender();
	}
	motionQuery.addEventListener('change', onMotionChange);

	return {
		get quality() {
			return quality;
		},
		/** Where the visitor stands and faces, so a rebuilt room can start from the same view. */
		get view() {
			return { spotId: currentSpotId, heading: controls.heading / DEG, pitch: controls.pitch / DEG };
		},
		/**
		 * Draws the current frame into a 2D canvas, for a cross-fade while the room is rebuilt.
		 * Renders first: without preserveDrawingBuffer the WebGL canvas is only readable straight after.
		 */
		snapshot(target: HTMLCanvasElement) {
			applyCamera();
			gallery.render();
			target.width = canvas.width;
			target.height = canvas.height;
			target.getContext('2d')?.drawImage(canvas, 0, 0);
		},
		setInputEnabled(value: boolean) {
			controls.setEnabled(value);
			if (!value) {
				mouse = null;
				if (setHovered(null)) requestRender();
			}
		},
		/** Freeze the frame (e.g. while an overlay covers the room). */
		setPaused(value: boolean) {
			paused = value;
			resetMeasure();
			if (!value) requestRender();
		},
		dispose() {
			if (frame) cancelAnimationFrame(frame);
			if (hoverFrame) cancelAnimationFrame(hoverFrame);
			clearTimeout(fadeTimer);
			resizeObserver.disconnect();
			dprQuery?.removeEventListener('change', onDprChange);
			document.removeEventListener('visibilitychange', onVisibility);
			motionQuery.removeEventListener('change', onMotionChange);
			controls.dispose();
			gallery.dispose();
		},
	};
}
