import { GALLERY } from './config';

const DEG = Math.PI / 180;

type Vec2 = { x: number; z: number };

export interface ControlsOptions {
	canvas: HTMLCanvasElement;
	/** Radians of yaw per horizontal pixel, so a drag tracks the finger. */
	radiansPerPixel: () => number;
	/** Radians of pitch per vertical pixel. */
	pitchRadiansPerPixel: () => number;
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
	startPitch?: number; // radians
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
	const held = { left: false, right: false, up: false, down: false };

	// Looking up and down works the same way, within limits. Gliding to a new spot eases the view
	// back to level, unless you're tilting at the time.
	const T = GALLERY.turn;
	const pitchMax = T.pitchUp * DEG;
	const pitchMin = -T.pitchDown * DEG;
	let pitch = opts.startPitch ?? 0; // radians, positive = up
	let pitchVelocity = 0;
	let leveling = false;

	const KEYS: Record<string, keyof typeof held> = {
		ArrowLeft: 'left',
		ArrowRight: 'right',
		ArrowUp: 'up',
		ArrowDown: 'down',
	};

	// Gliding between spots. A fresh glide uses easeInOutCubic; retargeting mid-glide uses a
	// Hermite curve that starts at the current velocity, so the camera never jerks.
	const pos: Vec2 = { ...opts.start };
	let vel: Vec2 = { x: 0, z: 0 }; // m/s
	let glide: { from: Vec2; to: Vec2; v0: Vec2 | null; elapsed: number } | null = null;

	// Pointer drag. Each drag locks to the axis it starts along, so a slightly diagonal swipe
	// turns without tilting (and the other way round).
	let pointerId: number | null = null;
	let downX = 0;
	let downY = 0;
	let lastX = 0;
	let lastY = 0;
	let dragAxis: 'x' | 'y' | null = null;

	function turnTarget(): number {
		if (!enabled) return 0;
		const dir = (held.left ? 1 : 0) - (held.right ? 1 : 0);
		return dir * T.speed * DEG;
	}

	function pitchTarget(): number {
		if (!enabled) return 0;
		const dir = (held.up ? 1 : 0) - (held.down ? 1 : 0);
		return dir * T.pitchSpeed * DEG;
	}

	function setPitch(value: number) {
		pitch = Math.min(Math.max(value, pitchMin), pitchMax);
	}

	function onKeyDown(e: KeyboardEvent) {
		if (!enabled || e.altKey || e.ctrlKey || e.metaKey) return;
		const key = KEYS[e.key];
		if (!key) return;
		const target = e.target as HTMLElement | null;
		if (target?.closest('input, textarea, select, [contenteditable]')) return;
		e.preventDefault();
		held[key] = true;
		if (key === 'up' || key === 'down') leveling = false;
		requestRender();
	}

	function onKeyUp(e: KeyboardEvent) {
		const key = KEYS[e.key];
		if (!key) return;
		held[key] = false;
		requestRender();
	}

	function releaseKeys() {
		held.left = held.right = held.up = held.down = false;
		requestRender();
	}

	function onPointerDown(e: PointerEvent) {
		if (!enabled || pointerId !== null || e.button !== 0) return;
		pointerId = e.pointerId;
		downX = lastX = e.clientX;
		downY = lastY = e.clientY;
		dragAxis = null;
		canvas.setPointerCapture(e.pointerId);
	}

	function onPointerMove(e: PointerEvent) {
		if (e.pointerId !== pointerId) {
			if (pointerId === null && enabled && e.pointerType === 'mouse') opts.onHover(e.clientX, e.clientY);
			return;
		}
		const dx = e.clientX - downX;
		const dy = e.clientY - downY;
		if (!dragAxis && Math.hypot(dx, dy) >= GALLERY.dragThresholdPx) {
			dragAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
			lastX = e.clientX;
			lastY = e.clientY;
			if (dragAxis === 'y') leveling = false;
			opts.onHoverEnd();
			canvas.style.cursor = 'grabbing';
		}
		// Grab-the-world: dragging right turns the view left; dragging down tilts it up.
		if (dragAxis === 'x') {
			heading += (e.clientX - lastX) * opts.radiansPerPixel();
		} else if (dragAxis === 'y') {
			setPitch(pitch + (e.clientY - lastY) * opts.pitchRadiansPerPixel());
		}
		if (dragAxis) {
			lastX = e.clientX;
			lastY = e.clientY;
			requestRender();
		}
	}

	function onPointerUp(e: PointerEvent) {
		if (e.pointerId !== pointerId) return;
		const wasDrag = dragAxis !== null;
		onPointerCancel(e);
		if (!wasDrag && enabled) opts.onTap(e.clientX, e.clientY);
		if (e.pointerType === 'mouse') opts.onHover(e.clientX, e.clientY);
	}

	function onPointerCancel(e: PointerEvent) {
		if (e.pointerId !== pointerId) return;
		pointerId = null;
		if (dragAxis) canvas.style.cursor = '';
		dragAxis = null;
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
		const duration = GALLERY.glideMs / 1000;
		glide.elapsed += dt;
		const s = Math.min(glide.elapsed / duration, 1);
		const { from, to, v0 } = glide;
		const prev = { ...pos };
		if (v0) {
			const s2 = s * s;
			const s3 = s2 * s;
			const h00 = 2 * s3 - 3 * s2 + 1;
			const h10 = s3 - 2 * s2 + s;
			const h01 = -2 * s3 + 3 * s2;
			pos.x = h00 * from.x + h10 * duration * v0.x + h01 * to.x;
			pos.z = h00 * from.z + h10 * duration * v0.z + h01 * to.z;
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
		const ramp = 1 - Math.exp(-dt / (T.rampMs / 1000 / 3)); // ~95% of the way in rampMs
		const target = turnTarget();
		turnVelocity += (target - turnVelocity) * ramp;
		if (target === 0 && Math.abs(turnVelocity) < 0.002) turnVelocity = 0;
		heading += turnVelocity * dt;

		const pTarget = pitchTarget();
		pitchVelocity += (pTarget - pitchVelocity) * ramp;
		if (pTarget === 0 && Math.abs(pitchVelocity) < 0.002) pitchVelocity = 0;
		setPitch(pitch + pitchVelocity * dt);
		// Stop at the limits rather than pushing against them.
		if ((pitch === pitchMax && pitchVelocity > 0) || (pitch === pitchMin && pitchVelocity < 0)) pitchVelocity = 0;
		if (leveling) {
			pitch *= Math.exp(-dt / (T.levelMs / 1000 / 3));
			if (Math.abs(pitch) < 0.0005) {
				pitch = 0;
				leveling = false;
			}
		}

		updateGlide(dt);
		return turnVelocity !== 0 || pitchVelocity !== 0 || leveling || glide !== null;
	}

	return {
		update,
		get heading() {
			return heading;
		},
		get pitch() {
			return pitch;
		},
		get position(): Readonly<Vec2> {
			return pos;
		},
		glideTo(to: Vec2) {
			glide = { from: { ...pos }, to: { ...to }, v0: glide ? { ...vel } : null, elapsed: 0 };
			// Arrive looking at the art: level out, unless you're tilting right now.
			if (!held.up && !held.down && dragAxis !== 'y') leveling = pitch !== 0;
			requestRender();
		},
		/** Move instantly, arriving level (reduced motion: the gallery fades around this). */
		jumpTo(to: Vec2) {
			glide = null;
			pos.x = to.x;
			pos.z = to.z;
			vel = { x: 0, z: 0 };
			pitch = 0;
			pitchVelocity = 0;
			leveling = false;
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
