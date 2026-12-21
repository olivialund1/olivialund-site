// Spin physics for the character-select cards. A sweep gives a card angular speed; friction slows
// it; once it's slow enough it eases forward to the next front-facing angle, so a card never comes
// to rest showing its back. Angles are degrees; 0 (mod 360) is front-facing.
import { GALLERY } from './config';

const C = GALLERY.characterSelect.spin;

export interface Spin {
	angle: number;
	omega: number; // deg/s
	settle: { from: number; to: number; v0: number; t: number; duration: number } | null;
}

export function createSpin(): Spin {
	return { angle: 0, omega: 0, settle: null };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/**
 * Kick the card with a sweep (horizontal speed in px/s; its sign sets the direction). Kicking a
 * card that's already turning adds to its speed rather than restarting it.
 */
export function kick(s: Spin, sweep: number) {
	const moving = s.settle ? Math.sign(s.settle.v0) : Math.sign(s.omega);
	const dir = sweep !== 0 ? Math.sign(sweep) : moving || 1;
	const add = clamp(Math.abs(sweep) * C.gain, C.minSpeed, C.maxSpeed) * dir;
	if (s.settle) {
		// Resume spinning from the settle's current speed.
		s.omega = settleVelocity(s);
		s.settle = null;
	}
	s.omega = clamp(s.omega + add, -C.maxSpeed, C.maxSpeed);
	// Even a kick against the current spin leaves at least the minimum speed.
	if (Math.abs(s.omega) < C.minSpeed) s.omega = C.minSpeed * dir;
}

// Cubic Hermite from (from, velocity v0) to (to, velocity 0) over `duration`.
function settleAt(st: NonNullable<Spin['settle']>, t: number) {
	const k = clamp(t / st.duration, 0, 1);
	const h10 = k * k * k - 2 * k * k + k;
	const h01 = -2 * k * k * k + 3 * k * k;
	return st.from + h10 * st.duration * st.v0 + h01 * (st.to - st.from);
}

function settleVelocity(s: Spin) {
	const st = s.settle!;
	const dt = 1 / 240;
	return (settleAt(st, st.t + dt) - settleAt(st, st.t)) / dt;
}

/** Advance by dt seconds. Returns true while the card is still moving. */
export function step(s: Spin, dt: number): boolean {
	if (s.settle) {
		s.settle.t += dt;
		s.angle = settleAt(s.settle, s.settle.t);
		if (s.settle.t >= s.settle.duration) {
			s.angle = 0;
			s.settle = null;
			return false;
		}
		return true;
	}
	if (s.omega === 0) return false;
	s.omega *= Math.exp(-C.friction * dt);
	s.angle += s.omega * dt;
	if (Math.abs(s.omega) < C.settleSpeed) {
		// Ease forward (never backward) to the next front-facing angle, matching the current speed.
		const dir = Math.sign(s.omega);
		const to = dir > 0 ? Math.ceil(s.angle / 360) * 360 : Math.floor(s.angle / 360) * 360;
		const distance = Math.abs(to - s.angle);
		const duration = clamp((3 * distance) / Math.abs(s.omega), C.settleMin, C.settleMax);
		s.settle = { from: s.angle, to, v0: s.omega, t: 0, duration };
		s.omega = 0;
	}
	return true;
}

/** Shading inputs for the chrome back at the current angle. */
export function backShading(angle: number) {
	const theta = ((angle % 360) + 360) % 360;
	const rad = (theta * Math.PI) / 180;
	// The back faces the viewer between 90° and 270°; sweep the specular band across it.
	const u = clamp((theta - 90) / 180, 0, 1);
	return {
		band: -30 + u * 160, // % across the figure
		glint: Math.exp(-((Math.cos(rad) / 0.16) ** 2)), // flares near edge-on
		hue: theta * 2, // iridescent hue rotation, deg
		shift: 50 + Math.sin(rad) * 40, // chrome bands slide as the card turns, %
	};
}
