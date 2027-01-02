// The dance floor on /personal/to-do: original dancers drawn and posed in code, no libraries or images.
// Each one is painted in greys on a small layer, turned into a faded one-colour print, and overprinted on
// its neighbours. Movement is a slow wave that starts at the hips and reaches the hands last.

const { sin, cos, PI, max, min, hypot, atan2, acos, floor, ceil } = Math;
const SWAY = 2.9; // seconds for one side-to-side sway
const HOLD = 11; // seconds in one dance before drifting into the next
const PRINTS = ['#bfb00c', '#22d3d6', '#ff2d98', '#96929f'];

/* The print currently being made: its darkest and lightest ink. Everything is painted straight in these. */
let DARK = [0, 0, 0], LIGHT = [255, 255, 255];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const grey = (v) => `rgb(${DARK.map((a, i) => Math.round(a + (LIGHT[i] - a) * max(0, min(1, v)))).join()})`;
const shadow = (o) => `rgba(${DARK.join()},${o})`;
const light = (o) => `rgba(${LIGHT.join()},${o})`;
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

/* ---------- the crew. Numbers are greys: 0 prints as full colour, 1 as paper ---------- */
const CREW = [
	{ skin: 0.86, hair: 'waves', hv: 0.22, top: 'bandeau', tv: 0.08, low: 'pixie', lv: 0.3, leg: 'net', gv: 0.1, boot: 0.62, bv: 0.02, glove: 0, wing: 1 },
	{ skin: 0.52, hair: 'curls', hv: 0.06, top: 'cowl', tv: 0.72, low: 'drape', lv: 0.72, boot: 0.1, bv: 0.3, cuff: 1 },
	{ skin: 0.9, hair: 'sleek', hv: 0.5, top: 'tank', tv: 0.12, low: 'flare', lv: 0.34, bv: 0.1, glove: 0.1 },
	{ skin: 0.66, hair: 'pony', hv: 0.1, top: 'corset', tv: 0.05, low: 'body', lv: 0.05, leg: 'net', gv: 0.05, boot: 0.74, bv: 0.08, glove: 0.05 },
	{ skin: 0.82, hair: 'bob', hv: 0.04, top: 'slip', tv: 0.6, low: 'pixie', lv: 0.56, leg: 'sheer', gv: 0.4, boot: 0.36, bv: 0.16 },
	{ skin: 0.46, hair: 'sleek', hv: 0.03, top: 'bandeau', tv: 0.8, low: 'mist', lv: 0.8, boot: 0.5, bv: 0.7, cuff: 1, wing: 1 },
	{ skin: 0.92, hair: 'waves', hv: 0.62, top: 'corset', tv: 0.24, low: 'drape', lv: 0.14, leg: 'sheer', gv: 0.24, boot: 0.66, bv: 0.04, glove: 0.24 },
];

/* ---------- dances: phase -> [x, drop, hip, lean, head, armL, elbowL, armR, elbowR, footL, heelL, footR, heelR]
   Arms: 0 hangs down, PI points straight up. Each part trails the one below it. ---------- */
const DANCES = [
	/* both arms loose overhead */
	(p) => [10 * sin(p), 7 + 3 * cos(2 * p), 0.24 * sin(p), -0.17 * sin(p - 0.7), 0.24 * sin(p - 1.4), 2.66 + 0.24 * sin(p - 1.5), -0.75 + 0.4 * sin(p - 2.1), 2.72 - 0.24 * sin(p - 1.5), -0.6 - 0.4 * sin(p - 2.1), -8, 4 + 4 * sin(p), 11, 4 - 4 * sin(p)],
	/* one hand in her hair, one arm drifting */
	(p) => [9 * sin(p), 8 + 3 * cos(2 * p), 0.26 * sin(p), -0.19 * sin(p - 0.7), 0.2 + 0.17 * sin(p - 1.4), 2.3 + 0.1 * sin(p), -2.15 + 0.12 * sin(p - 1), 1.15 + 0.4 * sin(p - 1.5), 0.35 + 0.5 * sin(p - 2.3), -5, 8 + 4 * sin(p), 14, 0],
	/* arms low, slow body roll */
	(p) => [8 * sin(p), 10 + 6 * sin(2 * p - 0.4), 0.18 * sin(p), 0.2 * sin(p - 0.9), -0.28 * sin(p - 1.5), 0.55 + 0.26 * sin(p - 1.2), 0.35 + 0.4 * sin(p - 1.9), 0.55 - 0.26 * sin(p - 1.2), 0.35 - 0.4 * sin(p - 1.9), -14, 3 + 3 * sin(p), 13, 3 - 3 * sin(p)],
	/* one arm reaching up, the other on the hip */
	(p) => [11 * sin(p), 7 + 3 * cos(2 * p), 0.25 * sin(p), -0.2 * sin(p - 0.7), -0.16 + 0.16 * sin(p - 1.3), 0.84, -2, 2.8 + 0.2 * sin(p - 1.5), -0.35 + 0.45 * sin(p - 2.2), -14, 0, 7, 9 - 4 * sin(p)],
	/* hands crossing over the head, chin down */
	(p) => [9 * sin(p), 8 + 3 * cos(2 * p), 0.22 * sin(p), -0.15 * sin(p - 0.8), -0.18 + 0.2 * sin(p - 1.5), 2.35 + 0.18 * sin(p - 1.2), -1.35 + 0.3 * sin(p - 2), 2.45 - 0.18 * sin(p - 1.2), -1.25 - 0.3 * sin(p - 2), -12, 5 + 4 * sin(p), 6, 5 - 4 * sin(p)],
];
const ARMS_UP = (p) => [8 * sin(p), 4, 0.18 * sin(p), -0.12 * sin(p - 0.7), 0.2 * sin(p - 1.2), 2.9 + 0.14 * sin(p - 1.4), -0.24 + 0.2 * sin(p - 2), 2.9 - 0.14 * sin(p - 1.4), -0.24 - 0.2 * sin(p - 2), -7, 8, 8, 8];

/* ---------- drawing helpers: 1 unit is about 1/225 of a dancer, y down, floor at 0 ---------- */
function sheen(c, w, strength = 1) {
	const g = c.createLinearGradient(-w, 0, w, 0);
	g.addColorStop(0, shadow(0.3 * strength));
	g.addColorStop(0.34, light(0.3 * strength));
	g.addColorStop(0.62, light(0));
	g.addColorStop(1, shadow(0.36 * strength));
	c.fillStyle = g;
	c.fill();
}
function limb(c, x1, y1, x2, y2, a, m, z, v, extra) {
	const L = hypot(x2 - x1, y2 - y1);
	c.save();
	c.translate(x1, y1);
	c.rotate(atan2(y2 - y1, x2 - x1) - PI / 2);
	c.beginPath();
	c.moveTo(-a, 0);
	c.bezierCurveTo(-m, L * 0.26, -m, L * 0.52, -z, L);
	if (z > 8) c.quadraticCurveTo(0, L + 3, z, L); // a wide hem, not a rounded end
	else c.arc(0, L, z, PI, 0, true);
	c.bezierCurveTo(m, L * 0.52, m, L * 0.26, a, 0);
	c.arc(0, 0, a, 0, PI, true);
	c.fillStyle = grey(v);
	c.fill();
	sheen(c, max(a, m * 0.9), v < 0.2 ? 1.1 : 0.75);
	if (extra) { c.clip(); extra(L, max(a, m)); }
	c.restore();
}
function net(c, L, w, v) {
	c.strokeStyle = grey(v);
	c.lineWidth = 0.55;
	c.beginPath();
	for (let y = -w * 2; y < L + w * 2; y += 4.2) { c.moveTo(-w, y); c.lineTo(w, y + w * 1.9); c.moveTo(w, y); c.lineTo(-w, y + w * 1.9); }
	c.stroke();
}
function lock(c, x, y, dx, len, w, v, bend) {
	c.beginPath();
	c.moveTo(x - w, y);
	c.bezierCurveTo(x - w + bend, y + len * 0.35, x + dx - w, y + len * 0.62, x + dx, y + len);
	c.bezierCurveTo(x + dx + w, y + len * 0.62, x + w + bend, y + len * 0.35, x + w, y);
	c.fillStyle = grey(v);
	c.fill();
}
/** A joint for two segments of length a and b, leaning to one side by `side` (-1 to 1, 0 is straight). */
function joint(hx, hy, fx, fy, a, b, side) {
	const d = min(hypot(fx - hx, fy - hy), a + b - 0.01);
	const t = atan2(fy - hy, fx - hx);
	const along = (a * a + d * d - b * b) / (2 * d);
	const off = Math.sqrt(max(0, a * a - along * along)) * side;
	return [hx + cos(t) * along + sin(t) * off, hy + sin(t) * along - cos(t) * off];
}

function boot(c, d, x, y, s, heel) {
	c.save();
	c.translate(x, y);
	c.rotate(-s * heel * 0.045);
	c.scale(s, 1);
	c.beginPath();
	c.moveTo(-3.4, -5);
	c.lineTo(3.2, -5);
	c.bezierCurveTo(3.8, 0, 8, 4, 10.5, 9);
	c.quadraticCurveTo(11, 11, 8, 11);
	c.lineTo(3.5, 11);
	c.bezierCurveTo(1.4, 7, -0.6, 4.4, -2, 4.2);
	c.lineTo(-2.5, 11);
	c.lineTo(-3.7, 11);
	c.closePath();
	c.fillStyle = grey(d.bv);
	c.fill();
	sheen(c, 9, 0.9);
	c.restore();
}

function hairBack(c, d, p) {
	const v = d.hv, a = sin(p - 1.9), b = sin(p - 2.5);
	if (d.hair === 'curls') {
		for (let i = 0; i < 90; i++) {
			const ang = i * 2.4, r = 11 + 10.5 * Math.sqrt((i % 30) / 30) + 1.6 * sin(i * 7.3);
			c.beginPath(); c.arc(cos(ang) * r - a * 1.8, -2 + sin(ang) * r * 0.97 + (sin(ang) > 0 ? 3 : 0), 2.5 + 1.2 * sin(i * 5), 0, 7);
			c.fillStyle = grey(v + 0.2 * (0.5 + 0.5 * sin(i * 3.1))); c.fill();
		}
		c.beginPath(); c.arc(0, -3, 17, 0, 7); c.fillStyle = grey(v); c.fill();
		return;
	}
	const spec = { waves: [13, 62, 8, 1], sleek: [13, 74, 4, 1], bob: [11, 21, 3, 0.4], pony: [9, 70, 9, 1.5] }[d.hair];
	const [n, len, curl, swing] = spec;
	for (let i = 0; i < n; i++) {
		const u = i / (n - 1) - 0.5;
		const top = d.hair === 'pony' ? [u * 4, -15] : [u * 17, -6 - 6 * cos(u * PI)];
		const reach = len * (1 - 0.22 * Math.abs(u) * (i % 2 ? 1.5 : 0.6));
		lock(c, top[0], top[1], u * (d.hair === 'bob' ? 12 : 22) - a * 13 * swing + curl * sin(i * 1.7) * 0.5, reach, d.hair === 'pony' ? 3.4 : 3.8, v + 0.2 * (0.5 + 0.5 * sin(i * 2.3)) * (i % 2), u * 12 - b * 6 * swing + curl * sin(i * 2.9));
	}
}
function head(c, d, p) {
	/* a soft face: shaded planes and a suggestion of eyes and mouth, nothing more */
	c.beginPath();
	c.moveTo(-9.6, -4); c.bezierCurveTo(-10, -16, 10, -16, 9.6, -4); c.bezierCurveTo(9.6, 4, 4.6, 11.4, 0, 12); c.bezierCurveTo(-4.6, 11.4, -9.6, 4, -9.6, -4);
	c.fillStyle = grey(d.skin); c.fill();
	sheen(c, 11, 0.6);
	c.save(); c.clip();
	for (const s of [-1, 1]) {
		const g = c.createRadialGradient(s * 4.1, -1.6, 0, s * 4.1, -1.6, 3.9);
		g.addColorStop(0, shadow(0.42)); g.addColorStop(1, shadow(0));
		c.fillStyle = g; c.fillRect(-10, -7, 20, 11);
		c.strokeStyle = shadow(0.5); c.lineWidth = 0.8;
		c.beginPath(); c.moveTo(s * 2.1, -1.1); c.quadraticCurveTo(s * 4.3, 0.3, s * 6.6, -1.6); c.stroke();
	}
	c.fillStyle = shadow(0.14); c.beginPath(); c.ellipse(0.7, 3.2, 1.5, 0.9, 0, 0, 7); c.fill();
	c.fillStyle = shadow(0.42); c.beginPath(); c.ellipse(0, 6.6, 2.5, 1.05, 0, 0, 7); c.fill();
	c.restore();
	/* hairline */
	const v = d.hv;
	c.fillStyle = grey(v);
	c.beginPath();
	if (d.hair === 'bob') { c.moveTo(-11, 5); c.bezierCurveTo(-14, -20, 14, -20, 11, 5); c.quadraticCurveTo(9.4, -1, 9, -4.4); c.quadraticCurveTo(0, -6.6, -9, -4.4); c.quadraticCurveTo(-9.4, -1, -11, 5); } else if (d.hair === 'pony') { c.moveTo(-10.4, -2); c.bezierCurveTo(-12, -18, 12, -18, 10.4, -2); c.quadraticCurveTo(7, -10.4, 0, -10.8); c.quadraticCurveTo(-7, -10.4, -10.4, -2); } else { c.moveTo(-11, 9); c.bezierCurveTo(-15, -20, 15, -20, 11, 9); c.bezierCurveTo(10.6, -1, 7, -8, 1.4, -12); c.bezierCurveTo(-5, -9, -10, -2, -11, 9); }
	c.fill();
	c.strokeStyle = light(0.2 + v * 0.3); c.lineWidth = 1;
	for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 2.5, -14); c.quadraticCurveTo(s * 9, -12, s * 10.6, -4); c.stroke(); }
	if (d.hair === 'waves' || d.hair === 'sleek') for (const s of [-1, 1]) lock(c, s * 10.6, -3, s * 3 - sin(p - 1.9) * 8, d.hair === 'sleek' ? 52 : 40, 2.4, v + 0.06, s * 2.5);
}
/** Thin, torn, sheer: closer to an insect than a costume. */
function wings(c, p) {
	for (const s of [-1, 1]) {
		c.save();
		c.scale(s * (0.62 + 0.1 * sin(p - 1 + s * 0.2)), 0.78);
		for (const [pts, o] of [[[[0, 0], [20, -48, 50, -84], [60, -70, 55, -52], [64, -54, 70, -44], [52, -12, 0, 6]], 0.5], [[[0, 4], [34, 2, 58, 20], [54, 30, 46, 32], [50, 42, 44, 52], [24, 34, 0, 12]], 0.42]]) {
			c.beginPath();
			c.moveTo(...pts[0]);
			for (const q of pts.slice(1)) c.quadraticCurveTo(...q);
			c.closePath();
			const g = c.createLinearGradient(0, 0, 54, -40);
			g.addColorStop(0, shadow(o * 0.6)); g.addColorStop(1, shadow(o * 0.16));
			c.fillStyle = g; c.fill();
			c.strokeStyle = shadow(0.5); c.lineWidth = 0.7; c.stroke();
			c.beginPath();
			for (const q of pts.slice(1, -1)) { c.moveTo(0, 3); c.quadraticCurveTo(q[2] * 0.42, q[3] * 0.72, q[2], q[3]); }
			c.stroke();
		}
		c.restore();
	}
}
/** Skirts hang from the hips and trail the movement. */
function skirt(c, d, p) {
	const a = -cos(p - 0.5) * 4, v = d.lv;
	const panel = (pts, tone, alpha = 1) => {
		c.globalAlpha = alpha;
		c.beginPath(); c.moveTo(-10.6, -9); c.quadraticCurveTo(-14.4, 0, pts[0][0] + a * 0.7, pts[0][1]);
		for (const [x, y] of pts.slice(1)) c.lineTo(x + a * (y / 30), y);
		c.quadraticCurveTo(14.4, 0, 10.6, -9); c.closePath();
		c.fillStyle = grey(tone); c.fill(); sheen(c, 20, 1);
		c.globalAlpha = 1;
	};
	if (d.low === 'pixie') {
		panel([[-21, 22], [-17, 17], [-14, 34], [-9, 20], [-4, 30], [1, 18], [6, 38], [11, 20], [16, 29], [20, 17]], v + 0.24, 0.75);
		panel([[-19, 12], [-14, 22], [-9, 12], [-3, 20], [3, 10], [9, 25], [13, 12], [19, 15]], v);
	} else if (d.low === 'drape') {
		panel([[-18, 12], [-6, 17], [6, 30], [15, 62], [20, 40], [19, 12]], v);
		c.strokeStyle = v > 0.5 ? shadow(0.24) : light(0.3); c.lineWidth = 1;
		for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(10, -6 + i * 1.5); c.quadraticCurveTo(2 - i * 2, 4 + i * 4, -15 + i * 5.6 + a, 9 + i * 7); c.stroke(); }
	} else if (d.low === 'mist') {
		for (let i = 0; i < 4; i++) panel([[-22 - i * 2, 20 + i * 15], [-8, 25 + i * 16], [6, 22 + i * 17], [22 + i * 2, 18 + i * 14]], v - i * 0.05, 0.36);
		panel([[-15, 7], [0, 12], [15, 7]], 0.2);
	} else {
		/* high-cut body or low waistband */
		c.beginPath(); c.moveTo(-10.6, -10); c.lineTo(10.6, -10); c.quadraticCurveTo(13, -3, 12.4, 0); c.quadraticCurveTo(5, 4, 0, 10); c.quadraticCurveTo(-5, 4, -12.4, 0); c.quadraticCurveTo(-13, -3, -10.6, -10);
		c.fillStyle = grey(v); c.fill(); sheen(c, 15, 1);
	}
	/* thin chain belt */
	c.strokeStyle = light(.75); c.lineWidth = 0.9; c.setLineDash([1.6, 1.3]);
	c.beginPath(); c.moveTo(-11.6, -7); c.quadraticCurveTo(0, -1 + a * 0.3, 11.6, -7); c.stroke(); c.setLineDash([]);
}

/** Draws one dancer in greys with the floor at 0,0. */
function drawDancer(c, d, q, p) {
	const [x, drop, hip, lean, tilt, la, le, ra, re, fl, hl, fr, hr] = q;
	const hy = -122 + drop;
	const up = (r) => [x + sin(lean) * r + sin(hip) * r * 0.1, hy - cos(lean) * r];
	const chest = up(42), neck = up(53);

	c.save(); c.translate(neck[0] + sin(tilt) * 12, neck[1] - 11); c.rotate(tilt * 0.5); hairBack(c, d, p); c.restore();
	if (d.wing) { c.save(); c.translate(...up(30)); c.rotate(lean); wings(c, p); c.restore(); }

	for (const [s, fx, heel] of [[-1, fl, hl], [1, fr, hr]]) {
		const h = [x + s * 6.4 * cos(hip), hy + s * 6.4 * sin(hip)];
		const f = [fx, -11 - heel * 0.7];
		const k = joint(h[0], h[1], f[0], f[1], 58, 58, s * (0.1 + 0.55 * sin(p + s * 1.3)));
		const flare = d.low === 'flare';
		const v = d.leg === 'sheer' ? mix(d.skin, d.gv, 0.55) : flare ? d.lv : d.skin;
		const mesh = d.leg === 'net' ? (L, w) => net(c, L, w, d.gv) : null;
		const at = (t) => (t < 0.5 ? [mix(h[0], k[0], t * 2), mix(h[1], k[1], t * 2)] : [mix(k[0], f[0], t * 2 - 1), mix(k[1], f[1], t * 2 - 1)]);
		boot(c, d, f[0], f[1], s, heel);
		limb(c, h[0], h[1], k[0], k[1], 8.4, 8.2, 5, v, mesh);
		limb(c, k[0], k[1], f[0], f[1] + (flare ? 7 : 0), flare ? 5.6 : 4.9, flare ? 5 : 6.1, flare ? 13 : 2.9, v, mesh);
		if (d.boot && !flare) {
			const t = 1 - d.boot;
			if (t < 0.5) { const a = at(t); limb(c, a[0], a[1], k[0], k[1], 7.6, 7, 5.6, d.bv); limb(c, k[0], k[1], f[0], f[1], 5.6, 6.7, 3.5, d.bv); } else { const a = at(t); limb(c, a[0], a[1], f[0], f[1], 6.3, 5.4, 3.6, d.bv); }
		}
	}

	/* torso */
	c.save();
	c.translate(x, hy);
	c.rotate(lean);
	limb(c, 0, -40, 0, -56, 3.6, 2.9, 3.2, d.skin - 0.1);
	c.beginPath();
	c.moveTo(-12.6, -42); c.bezierCurveTo(-12.4, -32, -9.4, -26, -7.9, -18); c.quadraticCurveTo(-9.6, -9, -12.6, 0); c.quadraticCurveTo(0, 9, 12.6, 0); c.quadraticCurveTo(9.6, -9, 7.9, -18);
	c.bezierCurveTo(9.4, -26, 12.4, -32, 12.6, -42); c.quadraticCurveTo(6, -46, 0, -45.6); c.quadraticCurveTo(-6, -46, -12.6, -42);
	c.fillStyle = grey(d.skin); c.fill(); sheen(c, 13, 0.7);
	c.save(); c.clip();
	c.fillStyle = grey(d.tv);
	const cut = (pts) => { c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.closePath(); c.fill(); sheen(c, 13, 1); };
	c.strokeStyle = grey(d.tv); c.lineWidth = 1.1;
	if (d.top === 'bandeau') {
		cut([[-14, -36], [0, -33.5], [14, -36], [14, -27.5], [0, -26], [-14, -27.5]]);
		c.beginPath(); c.moveTo(-8, -28); c.lineTo(8, -12); c.moveTo(8, -28); c.lineTo(-8, -12); c.moveTo(-3, -34); c.lineTo(0, -46); c.lineTo(3, -34); c.stroke();
	} else if (d.top === 'cowl' || d.top === 'slip') {
		cut([[-9, -46], [-7, -40], [0, d.top === 'cowl' ? -29 : -34], [7, -40], [9, -46], [14, -34], [14, 6], [-14, 6], [-14, -34]]);
		c.strokeStyle = shadow(.25); c.lineWidth = 0.9;
		for (let i = 0; i < (d.top === 'cowl' ? 4 : 1); i++) { c.beginPath(); c.moveTo(-8 - i, -40 + i * 2); c.quadraticCurveTo(0, -24 + i * 5, 8 + i, -40 + i * 2); c.stroke(); }
	} else if (d.top === 'tank') {
		cut([[-10, -46], [-7, -46], [-4, -37], [4, -37], [7, -46], [10, -46], [14, -36], [14, -25], [3, -22], [-14, -27]]);
	} else {
		cut([[-14, -35], [-6, -37.5], [0, -33], [6, -37.5], [14, -35], [14, 6], [-14, 6]]);
		c.fillStyle = grey(d.skin); c.beginPath(); c.ellipse(-11, -14, 4.6, 7, 0.2, 0, 7); c.ellipse(11, -14, 4.6, 7, -0.2, 0, 7); c.fill();
		c.strokeStyle = light(.45); c.lineWidth = 0.7; c.beginPath();
		for (const a of [-3, 3]) { c.moveTo(a * 1.5, -35); c.quadraticCurveTo(a * 0.7, -18, a, 4); }
		c.stroke();
	}
	c.restore();
	c.rotate(hip - lean * 0.5);
	skirt(c, d, p);
	c.restore();

	/* choker, then head */
	c.fillStyle = shadow(.7); c.save(); c.translate(...up(50)); c.rotate(lean); c.fillRect(-3.5, -1, 7, 1.8); c.restore();
	c.save(); c.translate(neck[0] + sin(tilt) * 12, neck[1] - 11); c.rotate(tilt); head(c, d, p); c.restore();

	/* arms */
	for (const [s, a, e] of [[-1, la, le], [1, ra, re]]) {
		const sh = [chest[0] + s * 11.4 * cos(lean), chest[1] + 2.4 + s * 11.4 * sin(lean)];
		const A = a - s * lean;
		const el = [sh[0] + s * sin(A) * 27, sh[1] + cos(A) * 27];
		const wr = [el[0] + s * sin(A + e) * 25, el[1] + cos(A + e) * 25];
		const hd = [wr[0] + s * sin(A + e * 1.35) * 7, wr[1] + cos(A + e * 1.35) * 7];
		limb(c, sh[0], sh[1], el[0], el[1], 3.7, 3.5, 2.6, d.skin);
		limb(c, wr[0], wr[1], hd[0], hd[1], 1.7, 2.3, 0.8, d.glove !== undefined ? d.glove : d.skin);
		limb(c, el[0], el[1], wr[0], wr[1], 2.6, 2.7, 1.7, d.glove !== undefined ? d.glove : d.skin);
		if (d.glove !== undefined) limb(c, mix(sh[0], el[0], 0.5), mix(sh[1], el[1], 0.5), el[0], el[1], 3.4, 3.1, 2.7, d.glove);
		if (d.cuff) for (const t of [0.78, 0.86, 0.94]) { c.beginPath(); c.arc(mix(el[0], wr[0], t), mix(el[1], wr[1], t), 2.5, 0, 7); c.fillStyle = grey(t > 0.8 && t < 0.9 ? 0.95 : 0.1); c.fill(); }
	}
}

/* ---------- the stage ---------- */
export function startDancers(canvas) {
	const ctx = canvas.getContext('2d');
	const still = matchMedia('(prefers-reduced-motion: reduce)');
	const FW = 190, FH = 262, GX = 95, GY = 246;
	const layer = () => { const c = document.createElement('canvas'); return [c, c.getContext('2d')]; };
	const [fig, fx] = layer(), [screen, sx] = layer();
	let W = 0, H = 0, k = 1, t = 4, last = 0, paused = false, visible = true, lift = 0, liftTo = 0, detail = 1, slow = 0, seen = 0;
	const glints = [];
	const INKS = PRINTS.map(rgb);

	/* a fine printed texture */
	screen.width = screen.height = 4;
	sx.fillStyle = '#000';
	sx.beginPath(); sx.arc(2, 2, 1.25, 0, 7); sx.fill();
	const dots = ctx.createPattern(screen, 'repeat');

	function size() {
		const q = min(1.25, devicePixelRatio || 1) * detail;
		W = canvas.clientWidth; H = canvas.clientHeight;
		if (!W || !H) return;
		canvas.width = W * q; canvas.height = H * q;
		ctx.setTransform(q, 0, 0, q, 0, 0);
		k = (H * (W < 760 ? 0.7 : 0.83)) / 226;
		fig.width = ceil(FW * k * q);
		fig.height = ceil(FH * k * q);
		fig.q = q;
	}
	function pose(n, p) {
		const at = t / HOLD + n * 0.37;
		const i = floor(at), m = ease(min(1, (at - i) * 2.6));
		const pick = (j) => DANCES[(((j * 2 + n * 3) % DANCES.length) + DANCES.length) % DANCES.length](p);
		const a = pick(i - 1), b = pick(i), c = lift > 0.001 ? ARMS_UP(p) : b;
		return b.map((v, j) => mix(mix(a[j], v, m), c[j], ease(lift)));
	}
	/** Paints dancer n into `fig` as a one-colour print. */
	function print(n, col, night) {
		const q = fig.q, p = (t / SWAY) * PI * 2 + n * 1.1;
		/* day: shadows take the colour and highlights go to paper. night: highlights take the colour and glow */
		DARK = night ? col.map((v) => Math.round(v * 0.3)) : col;
		LIGHT = night ? col.map((v) => Math.round(v + (255 - v) * 0.12)) : [255, 255, 255];
		fx.setTransform(1, 0, 0, 1, 0, 0);
		fx.clearRect(0, 0, fig.width, fig.height);
		fx.setTransform(k * q, 0, 0, k * q, GX * k * q, GY * k * q);
		drawDancer(fx, CREW[n % CREW.length], pose(n, p), p);
	}
	function draw() {
		if (!W) return;
		const night = document.documentElement.dataset.theme === 'dark';
		ctx.globalCompositeOperation = 'source-over';
		ctx.globalAlpha = 1;
		ctx.clearRect(0, 0, W, H);
		const base = H - 15 * k - 12;
		const gap = 50 * k, n = 4 * ceil((W + 2 * gap) / gap / 4 + 0.01), loop = n * gap;
		ctx.globalCompositeOperation = night ? 'screen' : 'multiply';
		/* every other dancer stands a little further back and fainter */
		for (const back of [1, 0]) for (let i = back; i < n; i += 2) {
			const x = ((((i * gap + t * 5) % loop) + loop) % loop) - gap;
			if (x < -GX * k || x > W + GX * k) continue;
			print(i, INKS[i % 4], night);
			const s = back ? 0.94 : 1;
			ctx.globalAlpha = back ? 0.7 : 0.94;
			ctx.drawImage(fig, x - GX * k * s, base - (back ? 9 * k : 0) - GY * k * s, FW * k * s, FH * k * s);
		}
		/* over the whole print: a fine texture, and a fade towards the feet */
		ctx.globalCompositeOperation = 'destination-out';
		ctx.globalAlpha = 0.2;
		ctx.fillStyle = dots;
		ctx.fillRect(0, 0, W, H);
		ctx.globalAlpha = 1;
		const fade = ctx.createLinearGradient(0, H * 0.55, 0, base);
		fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,.42)');
		ctx.fillStyle = fade;
		ctx.fillRect(0, H * 0.55, W, H * 0.45);
		/* soft reflection in the floor */
		ctx.globalCompositeOperation = 'destination-over';
		ctx.globalAlpha = 0.24;
		const q = fig.q, depth = H - base;
		ctx.save();
		ctx.translate(0, 2 * base);
		ctx.scale(1, -1);
		ctx.drawImage(canvas, 0, (base - depth) * q, W * q, depth * q, 0, base - depth, W, depth);
		ctx.restore();
		ctx.globalCompositeOperation = 'source-over';
		for (const g of glints) {
			const r = g.life < 0 ? 0 : g.r * sin(min(1, g.life / g.full) * PI), q = r * 0.12;
			ctx.globalAlpha = 0.9; ctx.fillStyle = g.c;
			ctx.beginPath(); ctx.moveTo(g.x, g.y - r);
			for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) ctx.quadraticCurveTo(g.x + (a - b > 0 ? q : -q), g.y + (a + b > 0 ? (a ? -q : q) : a ? q : -q), g.x + a * r, g.y + b * r);
			ctx.fill();
		}
		ctx.globalAlpha = 1;
	}
	function frame(now) {
		requestAnimationFrame(frame);
		const dt = min(0.05, (now - last) / 1000);
		last = now;
		if (paused || !visible || document.hidden || still.matches) return;
		t += dt;
		/* fluid beats sharp: if this device can't keep up, draw the dancers a little softer */
		slow += dt; seen += 1;
		if (seen === 45) {
			if (slow / seen > 0.024 && detail > 0.45) { detail *= 0.78; size(); }
			slow = seen = 0;
		}
		if (liftTo > 0) liftTo -= dt;
		lift += ((liftTo > 0 ? 1 : 0) - lift) * min(1, dt * 1.7);
		for (let i = glints.length; i--;) { const g = glints[i]; g.life += dt; g.y += 9 * dt; if (g.life > g.full) glints.splice(i, 1); }
		draw();
	}
	new ResizeObserver(() => { size(); draw(); }).observe(canvas);
	new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
	new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
	requestAnimationFrame(frame);

	return {
		/** Everyone drifts into hands-up for a few seconds, with slow glints of light. */
		cheer() {
			if (still.matches) return;
			liftTo = 4.5;
			for (let i = 0; i < 46; i++) glints.push({ x: Math.random() * W, y: Math.random() * H * 0.8, r: 6 + Math.random() * 15, life: -Math.random() * 2.2, full: 1.3 + Math.random() * 1.3, c: PRINTS[i % 3] });
		},
		pause(v) { paused = v; },
	};
}
