import { GALLERY } from './config';

const DEG = Math.PI / 180;

export interface ControlsOptions {
	canvas: HTMLCanvasElement;
	/** Radians of yaw per horizontal pixel, so a drag tracks the finger. */
	radiansPerPixel: () => number;
	/** Called whenever something changed and a frame is needed. */
	requestRender: () => void;
	startHeading: number;
}

export type Controls = ReturnType<typeof createControls>;

export function createControls(opts: ControlsOptions) {
	const { canvas, requestRender } = opts;

	let heading = opts.startHeading;
	let enabled = true;

	// Key turning: velocity eases toward the target, so holding ramps up and releasing eases out.
	let turnVelocity = 0; // rad/s, positive = left
	const held = { left: false, right: false };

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
		if (e.pointerId !== pointerId) return;
		if (!dragging && Math.abs(e.clientX - downX) >= GALLERY.dragThresholdPx) {
			dragging = true;
			lastX = e.clientX;
			canvas.style.cursor = 'grabbing';
		}
		if (dragging) {
			// Grab-the-world: dragging right turns the view left.
			heading += (e.clientX - lastX) * opts.radiansPerPixel();
			lastX = e.clientX;
			requestRender();
		}
	}

	function onPointerEnd(e: PointerEvent) {
		if (e.pointerId !== pointerId) return;
		pointerId = null;
		if (dragging) canvas.style.cursor = '';
		dragging = false;
	}

	canvas.addEventListener('pointerdown', onPointerDown);
	canvas.addEventListener('pointermove', onPointerMove);
	canvas.addEventListener('pointerup', onPointerEnd);
	canvas.addEventListener('pointercancel', onPointerEnd);
	window.addEventListener('keydown', onKeyDown);
	window.addEventListener('keyup', onKeyUp);
	window.addEventListener('blur', releaseKeys);

	/** Advance animations by dt seconds. Returns true while anything is still moving. */
	function update(dt: number): boolean {
		const target = turnTarget();
		const tau = GALLERY.turn.rampMs / 1000 / 3; // ~95% of the way in rampMs
		turnVelocity += (target - turnVelocity) * (1 - Math.exp(-dt / tau));
		if (target === 0 && Math.abs(turnVelocity) < 0.002) turnVelocity = 0;
		heading += turnVelocity * dt;
		return turnVelocity !== 0;
	}

	return {
		update,
		get heading() {
			return heading;
		},
		setEnabled(value: boolean) {
			enabled = value;
			if (!value) releaseKeys();
		},
		dispose() {
			canvas.removeEventListener('pointerdown', onPointerDown);
			canvas.removeEventListener('pointermove', onPointerMove);
			canvas.removeEventListener('pointerup', onPointerEnd);
			canvas.removeEventListener('pointercancel', onPointerEnd);
			window.removeEventListener('keydown', onKeyDown);
			window.removeEventListener('keyup', onKeyUp);
			window.removeEventListener('blur', releaseKeys);
		},
	};
}
