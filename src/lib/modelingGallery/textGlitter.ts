// A faint pink and purple shimmer floating around a few lines of text: each speck appears just off
// a letter stroke, fades in softly, drifts and sways, breathes slowly brighter and dimmer, and fades
// out; now and then a small 4-point star swells and fades on the first line. Drawn on a 2D canvas
// behind the text.
import { GALLERY } from './config';

const E = GALLERY.entry;
const TAU = Math.PI * 2;
const rand = (min: number, max: number) => min + Math.random() * (max - min);

type Point = [number, number];

interface Sparkle {
	x: number;
	y: number;
	vx: number;
	vy: number;
	wander: number; // sway amplitude
	wanderHz: number;
	life: number;
	age: number;
	hz: number;
	phase: number;
	size: number;
	sprite: HTMLCanvasElement;
}

/** A soft glowing dot (sharp core, wide halo) in `color`. */
function dotSprite(color: string): HTMLCanvasElement {
	const size = 32;
	const c = document.createElement('canvas');
	c.width = c.height = size;
	const ctx = c.getContext('2d')!;
	const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
	// A pinpoint of white in a colored core, so it reads as pink or purple rather than grey.
	g.addColorStop(0, E.core);
	g.addColorStop(0.06, color);
	g.addColorStop(0.22, color);
	g.addColorStop(0.45, `${color}66`);
	g.addColorStop(1, `${color}00`);
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, size, size);
	return c;
}

/** A 4-point star with a soft core in `color`. */
function starSprite(color: string): HTMLCanvasElement {
	const size = 64;
	const mid = size / 2;
	const c = document.createElement('canvas');
	c.width = c.height = size;
	const ctx = c.getContext('2d')!;
	ctx.globalCompositeOperation = 'lighter';
	const core = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid * 0.35);
	core.addColorStop(0, E.core);
	core.addColorStop(1, `${color}00`);
	ctx.fillStyle = core;
	ctx.fillRect(0, 0, size, size);
	for (const [w, h] of [
		[mid, 1.6],
		[1.6, mid],
	]) {
		const ray = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid);
		ray.addColorStop(0, E.core);
		ray.addColorStop(0.3, color);
		ray.addColorStop(1, `${color}00`);
		ctx.fillStyle = ray;
		ctx.beginPath();
		ctx.ellipse(mid, mid, w, h, 0, 0, TAU);
		ctx.fill();
	}
	return c;
}

/**
 * Points on the letters of `el`, relative to `origin`. Draws the element's text off-screen in
 * its own font and keeps the inked pixels; falls back to the element's box if the text wraps.
 */
function glyphPoints(el: HTMLElement, origin: DOMRect): Point[] {
	const r = el.getBoundingClientRect();
	const text = el.textContent?.trim() ?? '';
	const w = Math.ceil(r.width);
	const h = Math.ceil(r.height);
	if (!text || !w || !h) return [];
	const off = document.createElement('canvas');
	off.width = w;
	off.height = h;
	const ctx = off.getContext('2d', { willReadFrequently: true })!;
	const cs = getComputedStyle(el);
	ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
	const dx = r.left - origin.left;
	const dy = r.top - origin.top;
	if (ctx.measureText(text).width > w + 2) {
		return Array.from({ length: 400 }, () => [dx + Math.random() * w, dy + Math.random() * h] as Point);
	}
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.fillStyle = '#fff';
	ctx.fillText(text, w / 2, h / 2);
	const data = ctx.getImageData(0, 0, w, h).data;
	const points: Point[] = [];
	for (let y = 0; y < h; y += 2) {
		for (let x = 0; x < w; x += 2) {
			if (data[(y * w + x) * 4 + 3] > 128) points.push([dx + x, dy + y]);
		}
	}
	return points;
}

export interface GlitterSource {
	el: HTMLElement;
	count: number; // sparkles alive at once
}

export function createTextGlitter(canvas: HTMLCanvasElement, sources: GlitterSource[], animate: boolean) {
	const ctx = canvas.getContext('2d')!;
	// Lavender most often, then pink, with a few near-white ones.
	const white = E.sparkles.whiteShare;
	const weights = [(1 - white) * 0.56, (1 - white) * 0.44, white];
	const dots = E.colors.map(dotSprite);
	const stars = E.colors.map(starSprite);
	const pick = <T>(list: T[]) => {
		let r = Math.random();
		for (let i = 0; i < list.length; i++) if ((r -= weights[i] ?? 0) <= 0) return list[i];
		return list[0];
	};

	let dpr = 1;
	let spawnSets: Point[][] = sources.map(() => []);
	const sparkles = sources.map((s) => Array.from({ length: s.count }, () => ({}) as Sparkle));
	let glint: { x: number; y: number; age: number; size: number; sprite: HTMLCanvasElement; rot: number } | null = null;
	let nextGlint = rand(E.glint.interval[0], E.glint.interval[1]);
	let time = 0;
	let last = 0;
	let frame = 0;

	function spawn(p: Sparkle, set: number, staggered: boolean) {
		const points = spawnSets[set];
		const [x, y] = points.length ? points[(Math.random() * points.length) | 0] : [0, 0];
		// Start a little way off the stroke, then drift slowly in any direction.
		const away = Math.random() * TAU;
		const dist = rand(E.sparkles.spread[0], E.sparkles.spread[1]);
		p.x = x + Math.cos(away) * dist;
		p.y = y + Math.sin(away) * dist;
		const heading = Math.random() * TAU;
		const speed = rand(E.sparkles.speed[0], E.sparkles.speed[1]);
		p.vx = Math.cos(heading) * speed;
		p.vy = Math.sin(heading) * speed - E.sparkles.rise;
		p.wander = rand(E.sparkles.wander[0], E.sparkles.wander[1]);
		p.wanderHz = rand(E.sparkles.wanderHz[0], E.sparkles.wanderHz[1]);
		p.life = rand(E.sparkles.life[0], E.sparkles.life[1]);
		p.age = staggered ? Math.random() * p.life : 0;
		p.hz = rand(E.sparkles.twinkleHz[0], E.sparkles.twinkleHz[1]);
		p.phase = Math.random() * TAU;
		p.size = rand(E.sparkles.size[0], E.sparkles.size[1]);
		p.sprite = pick(dots);
	}

	function measure() {
		const rect = canvas.getBoundingClientRect();
		dpr = Math.min(window.devicePixelRatio || 1, 2);
		canvas.width = Math.max(1, Math.round(rect.width * dpr));
		canvas.height = Math.max(1, Math.round(rect.height * dpr));
		spawnSets = sources.map((s) => glyphPoints(s.el, rect));
		sparkles.forEach((list, set) => list.forEach((p) => spawn(p, set, true)));
		if (!animate) draw();
	}

	function draw() {
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.globalCompositeOperation = E.blend;
		for (const list of sparkles) {
			for (const p of list) {
				const a = p.age / p.life;
				const sway = Math.sin(TAU * p.wanderHz * p.age + p.phase);
				const x = p.x + p.vx * p.age + sway * p.wander;
				const y = p.y + p.vy * p.age + Math.cos(TAU * p.wanderHz * 0.8 * p.age + p.phase) * p.wander * 0.6;
				const S = E.sparkles;
				const spike = Math.pow(0.5 + 0.5 * Math.sin(TAU * p.hz * time + p.phase), S.twinkleSharpness);
				// Soft in and out: a smoothstep at each end of its life.
				const edge = Math.min(a, 1 - a) / S.fadeShare;
				const env = edge >= 1 ? 1 : edge * edge * (3 - 2 * edge);
				const alpha = S.peak * env * (S.restBrightness + (1 - S.restBrightness) * spike);
				if (alpha <= 0.01) continue;
				const s = p.size * (0.9 + 0.2 * spike) * 5; // the sprite's halo is wider than its core
				ctx.globalAlpha = alpha;
				ctx.drawImage(p.sprite, x - s / 2, y - s / 2, s, s);
			}
		}
		if (glint) {
			const t = glint.age / E.glint.duration;
			const env = Math.sin(Math.PI * t) ** 2; // swells and fades, no snap
			const s = glint.size * (0.7 + 0.3 * env);
			ctx.globalAlpha = env * E.glint.peak;
			ctx.save();
			ctx.translate(glint.x, glint.y);
			ctx.rotate(glint.rot);
			ctx.drawImage(glint.sprite, -s / 2, -s / 2, s, s);
			ctx.restore();
		}
		ctx.globalAlpha = 1;
	}

	function tick(now: number) {
		const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
		last = now;
		time += dt;
		sparkles.forEach((list, set) =>
			list.forEach((p) => {
				p.age += dt;
				if (p.age >= p.life) spawn(p, set, false);
			}),
		);
		nextGlint -= dt;
		if (!glint && nextGlint <= 0 && spawnSets[0]?.length) {
			const [x, y] = spawnSets[0][(Math.random() * spawnSets[0].length) | 0];
			glint = { x, y, age: 0, size: rand(E.glint.size[0], E.glint.size[1]), sprite: pick(stars), rot: rand(-0.3, 0.3) };
		}
		if (glint) {
			glint.age += dt;
			if (glint.age >= E.glint.duration) {
				glint = null;
				nextGlint = rand(E.glint.interval[0], E.glint.interval[1]);
			}
		}
		draw();
		frame = requestAnimationFrame(tick);
	}

	measure();
	const resizeObserver = new ResizeObserver(measure);
	resizeObserver.observe(canvas);
	// Re-measure once fonts settle, so the letters line up with what's on screen.
	document.fonts?.ready.then(() => frame !== -1 && measure());
	if (animate) frame = requestAnimationFrame(tick);

	return {
		dispose() {
			cancelAnimationFrame(frame);
			frame = -1;
			resizeObserver.disconnect();
		},
	};
}
