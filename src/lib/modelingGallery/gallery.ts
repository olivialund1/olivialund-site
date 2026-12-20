import { Raycaster, Vector2, type Object3D } from 'three';
import type { Spot } from '../../data/modelingGallery';
import { GALLERY } from './config';
import { createControls } from './controls';
import { createGalleryScene } from './scene';

const DEG = Math.PI / 180;

export interface MountOptions {
	spots: Spot[];
	startSpotId: string;
	startHeading: number; // degrees
}

/** Something in the scene that can be hovered and clicked. */
interface Pickable {
	object: Object3D;
	enabled: () => boolean;
	setHover: (hover: boolean) => void;
	activate: () => void;
}

/** Builds the room inside `canvas` and renders only when something changes. */
export function mountGallery(canvas: HTMLCanvasElement, opts: MountOptions) {
	const gallery = createGalleryScene(canvas);
	const { camera } = gallery;

	const start = opts.spots.find((s) => s.id === opts.startSpotId) ?? opts.spots[0];
	let currentSpotId = start.id;

	let frame = 0;
	let lastTime = 0;

	function requestRender() {
		if (frame) return;
		frame = requestAnimationFrame(tick);
	}

	function tick(time: number) {
		frame = 0;
		// Clamp dt so a backgrounded tab doesn't jump on return.
		const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 1 / 60;
		const animating = controls.update(dt);
		applyCamera();
		// The camera may have moved under a still mouse, so re-pick before drawing.
		if (mouse) updateHover();
		gallery.render();
		if (animating) {
			lastTime = time;
			requestRender();
		} else {
			lastTime = 0;
		}
	}

	function applyCamera() {
		camera.rotation.y = controls.heading;
		camera.position.x = controls.position.x;
		camera.position.z = controls.position.z;
		camera.updateMatrixWorld();
		syncSpots();
	}

	// Spots: the disc you're gliding toward, and any disc right under the camera (including the
	// one you're standing on), is hidden and can't be picked.
	const spotHandles = gallery.addSpots(opts.spots);
	function syncSpots() {
		const { x, z } = controls.position;
		spotHandles.forEach((h) => {
			const near = Math.hypot(h.spot.x - x, h.spot.z - z) < GALLERY.spot.hideDistance;
			h.setVisible(h.spot.id !== currentSpotId && !near);
		});
	}

	const pickables: Pickable[] = spotHandles.map((h) => ({
		object: h.hit,
		enabled: () => h.visible,
		setHover: h.setHover,
		activate: () => {
			currentSpotId = h.spot.id;
			controls.glideTo(h.spot);
		},
	}));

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
		requestRender,
		start: { x: start.x, z: start.z },
		startHeading: opts.startHeading * DEG,
		onTap(x, y) {
			const target = pick(x, y);
			if (target) {
				target.activate();
				requestRender();
			}
		},
		onHover(x, y) {
			mouse = { x, y };
			// Throttle to one raycast per frame, and only redraw if the hover target changed.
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

	const resizeObserver = new ResizeObserver(() => {
		gallery.resize(canvas.clientWidth, canvas.clientHeight);
		requestRender();
	});
	resizeObserver.observe(canvas);

	return {
		setInputEnabled(value: boolean) {
			controls.setEnabled(value);
			if (!value) {
				mouse = null;
				if (setHovered(null)) requestRender();
			}
		},
		dispose() {
			if (frame) cancelAnimationFrame(frame);
			if (hoverFrame) cancelAnimationFrame(hoverFrame);
			resizeObserver.disconnect();
			controls.dispose();
			gallery.dispose();
		},
	};
}
