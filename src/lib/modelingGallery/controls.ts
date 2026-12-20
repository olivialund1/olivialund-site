import { GALLERY } from './config';

const DEG = Math.PI / 180;

type Vec2 = { x: number; z: number };

export interface ControlsOptions {
	canvas: HTMLCanvasElement;
	/** Radians of yaw per horizontal pixel, so a drag tracks the finger. */
	radiansPerPixel: () => number;
	/** Called whenever something changed and a frame is needed. */
	requestRender: () => void;
	/** A click or tap that wasn't a drag, in client coordinates. */
	onTap: (clientX: number, clientY: number) => void;
	/** Mouse position for hover picking (mouse only; touch has no hover). */
	onHover: (clientX: number, clientY: number) => void;
	/** The mouse left the canvas or a drag started. */
	onHoverEnd: () => void;
	start: Vec2;
	startHeading: number; // radians
}

export type Controls = ReturnType<typeof createControls>;

function easeInOutCubic(t: number): number {
	return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function createControls(opts: ControlsOptions) {
	const { canvas, requestRender } = opts;

	let heading = opts.startHeading;
	let enabled = true;

	// Key turning: velocity eases toward the target, so holding ramps up and releasing eases out.
	let turnVelocity = 0; // rad/s, positive = left
	const held = { left: false, right: false };

	// Gliding between spots. A fresh glide uses easeInOutCubic; retargeting mid-glide uses a
	// Hermite curve that starts at the current velocity, so the camera never jerks.
	const pos: Vec2 = { ...opts.start };
	let vel: Vec2 = { x: 0, z: 0 }; // m/s
	let glide: { from: Vec2; to: Vec2; v0: Vec2 | null; elapsed: number } | null = null;

	// Pointer drag
	let pointerId: number | null = null;
	let downX = 0;
	let lastX = 0;
	let dragging = false;

	function turnTarget(): number {
		if (!enabled) return 0;
		const dir = (held.left ? 1 : 0) - (held.right ? 1 : 0);
		return dir * GALLERY.turn.speed * DEG;
	}

	function onKeyDown(e: KeyboardEvent) {
		if (!enabled || e.altKey || e.ctrlKey || e.metaKey) return;
		if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
		const target = e.target as HTMLElement | null;
		if (target?.closest('input, textarea, select, [contenteditable]')) return;
		e.preventDefault();
		if (e.key === 'ArrowLeft') held.left = true;
		else held.right = true;
		requestRender();
	}

	function onKeyUp(e: KeyboardEvent) {
		if (e.key === 'ArrowLeft') held.left = false;
		else if (e.key === 'ArrowRight') held.right = false;
		else return;
		requestRender();
	}

	function releaseKeys() {
		held.left = held.right = false;
		requestRender();
	}

	function onPointerDown(e: PointerEvent) {
		if (!enabled || pointerId !== null || e.button !== 0) return;
		pointerId = e.pointerId;
		downX = lastX = e.clientX;
		dragging = false;
		canvas.setPointerCapture(e.pointerId);
	}

	function onPointerMove(e: PointerEvent) {
		if (e.pointerId !== pointerId) {
			if (pointerId === null && enabled && e.pointerType === 'mouse') opts.onHover(e.clientX, e.clientY);
			return;
		}
		if (!dragging && Math.abs(e.clientX - downX) >= GALLERY.dragThresholdPx) {
			dragging = true;
			lastX = e.clientX;
			opts.onHoverEnd();
			canvas.style.cursor = 'grabbing';
		}
		if (dragging) {
			// Grab-the-world: dragging right turns the view left.
			heading += (e.clientX - lastX) * opts.radiansPerPixel();
			lastX = e.clientX;
			requestRender();
		}
	}

	function onPointerUp(e: PointerEvent) {
		if (e.pointerId !== pointerId) return;
		const wasDrag = dragging;
		onPointerCancel(e);
		if (!wasDrag && enabled) opts.onTap(e.clientX, e.clientY);
		if (e.pointerType === 'mouse') opts.onHover(e.clientX, e.clientY);
	}

	function onPointerCancel(e: PointerEvent) {
		if (e.pointerId !== pointerId) return;
		pointerId = null;
		if (dragging) canvas.style.cursor = '';
		dragging = false;
	}

	function onPointerLeave(e: PointerEvent) {
		if (e.pointerType === 'mouse' && pointerId === null) opts.onHoverEnd();
	}

	canvas.addEventListener('pointerdown', onPointerDown);
	canvas.addEventListener('pointermove', onPointerMove);
	canvas.addEventListener('pointerup', onPointerUp);
	canvas.addEventListener('pointercancel', onPointerCancel);
	canvas.addEventListener('pointerleave', onPointerLeave);
	window.addEventListener('keydown', onKeyDown);
	window.addEventListener('keyup', onKeyUp);
	window.addEventListener('blur', releaseKeys);

	function updateGlide(dt: number) {
		if (!glide) return;
		const T = GALLERY.glideMs / 1000;
		glide.elapsed += dt;
		const s = Math.min(glide.elapsed / T, 1);
		const { from, to, v0 } = glide;
		const prev = { ...pos };
		if (v0) {
			const s2 = s * s;
			const s3 = s2 * s;
			const h00 = 2 * s3 - 3 * s2 + 1;
			const h10 = s3 - 2 * s2 + s;
			const h01 = -2 * s3 + 3 * s2;
			pos.x = h00 * from.x + h10 * T * v0.x + h01 * to.x;
			pos.z = h00 * from.z + h10 * T * v0.z + h01 * to.z;
		} else {
			const e = easeInOutCubic(s);
			pos.x = from.x + (to.x - from.x) * e;
			pos.z = from.z + (to.z - from.z) * e;
		}
		if (s >= 1) {
			glide = null;
			vel = { x: 0, z: 0 };
		} else if (dt > 0) {
			vel = { x: (pos.x - prev.x) / dt, z: (pos.z - prev.z) / dt };
		}
	}

	/** Advance animations by dt seconds. Returns true while anything is still moving. */
	function update(dt: number): boolean {
		const target = turnTarget();
		const tau = GALLERY.turn.rampMs / 1000 / 3; // ~95% of the way in rampMs
		turnVelocity += (target - turnVelocity) * (1 - Math.exp(-dt / tau));
		if (target === 0 && Math.abs(turnVelocity) < 0.002) turnVelocity = 0;
		heading += turnVelocity * dt;
		updateGlide(dt);
		return turnVelocity !== 0 || glide !== null;
	}

	return {
		update,
		get heading() {
			return heading;
		},
		get position(): Readonly<Vec2> {
			return pos;
		},
		glideTo(to: Vec2) {
			glide = { from: { ...pos }, to: { ...to }, v0: glide ? { ...vel } : null, elapsed: 0 };
			requestRender();
		},
		setEnabled(value: boolean) {
			enabled = value;
			if (!value) releaseKeys();
		},
		dispose() {
			canvas.removeEventListener('pointerdown', onPointerDown);
			canvas.removeEventListener('pointermove', onPointerMove);
			canvas.removeEventListener('pointerup', onPointerUp);
			canvas.removeEventListener('pointercancel', onPointerCancel);
			canvas.removeEventListener('pointerleave', onPointerLeave);
			window.removeEventListener('keydown', onKeyDown);
			window.removeEventListener('keyup', onKeyUp);
			window.removeEventListener('blur', releaseKeys);
		},
	};
}
