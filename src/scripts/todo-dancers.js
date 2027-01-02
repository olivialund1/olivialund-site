// The dance floor on /personal/to-do: original pixel dancers, drawn and posed in code, no libraries or images.
// Each dancer is a small skeleton. A dance is a function from the beat to a pose, and dancers blend from one
// dance to the next. Everything is drawn on a small canvas and scaled up so the pixels show.

const { sin, cos, abs, PI, max, min, hypot, atan2, acos, floor } = Math;
const BPM = 122;
const PX = 2; // CSS pixels per drawn pixel
const INK = '#4a0f45';

/* ---------- patterns for tights and tops ---------- */
function tile(w, h, paint) {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const x = c.getContext('2d');
	paint(x);
	return x.createPattern(c, 'repeat');
}
const star = (x, cx, cy, r) => {
	x.beginPath();
	for (let i = 0; i < 10; i++) {
		const a = (i * PI) / 5 - PI / 2;
		const q = i % 2 ? r * 0.45 : r;
		x.lineTo(cx + cos(a) * q, cy + sin(a) * q);
	}
	x.fill();
};
const PATTERNS = {
	dots: (col) => tile(8, 8, (x) => { x.fillStyle = col; x.fillRect(1, 1, 2, 2); x.fillRect(5, 5, 2, 2); }),
	stars: (col) => tile(12, 12, (x) => { x.fillStyle = col; star(x, 3, 3, 3); star(x, 9, 9, 3); }),
	stripes: (col) => tile(8, 8, (x) => { x.fillStyle = col; x.fillRect(0, 0, 8, 4); }),
	argyle: (col) => tile(10, 14, (x) => {
		x.fillStyle = col;
		x.beginPath(); x.moveTo(5, 0); x.lineTo(10, 7); x.lineTo(5, 14); x.lineTo(0, 7); x.fill();
		x.strokeStyle = '#fff9'; x.lineWidth = 0.8;
		x.beginPath(); x.moveTo(0, 0); x.lineTo(10, 14); x.moveTo(10, 0); x.lineTo(0, 14); x.stroke();
	}),
	zebra: (col) => tile(16, 12, (x) => {
		x.strokeStyle = col; x.lineWidth = 2.4;
		for (const y of [-3, 3, 9, 15]) { x.beginPath(); x.moveTo(-2, y); x.quadraticCurveTo(4, y - 4, 8, y); x.quadraticCurveTo(12, y + 4, 18, y); x.stroke(); }
	}),
	net: (col) => tile(6, 6, (x) => { x.strokeStyle = col; x.lineWidth = 0.8; x.beginPath(); x.moveTo(0, 0); x.lineTo(6, 6); x.moveTo(6, 0); x.lineTo(0, 6); x.stroke(); }),
};

/* ---------- the crew ---------- */
const CREW = [
	{ skin: '#f6c9a8', hair: 'pigtails', hc: '#ff6fbe', hh: '#ffc0e4', eye: '#19a9b8', shadow: '#6fe3e6', lips: '#e0328f', top: '#6fe3e6', tp: ['stars', '#fff'], skirt: '#ff8fcf', s2: '#ffd0ec', leg: '#fffdf8', lp: ['dots', '#4a0f45'], shoe: 'platform', sc: '#3a2b3f', sole: '#ff8fcf', wing: ['#ffc4ec', '#ff6fd8'], glow: '#ffe14d' },
	{ skin: '#8a5233', hair: 'puff', hc: '#3a1f2b', hh: '#7b4058', eye: '#7a4a1e', shadow: '#ffd24d', lips: '#c42468', top: '#ffe06b', tp: ['zebra', '#e88a2a'], skirt: '#b4ec7c', s2: '#e2ffc4', leg: '#ff7fc4', lp: ['zebra', '#ffb5de'], shoe: 'platform', sc: '#d9b45a', sole: '#fff0b8', glow: '#7dff9a' },
	{ skin: '#ffd9c2', hair: 'long', hc: '#35c3cf', hh: '#a8f2f2', eye: '#8a3fd0', shadow: '#c59bff', lips: '#ff5fa8', top: '#3a2b3f', tp: null, skirt: '#c59bff', s2: '#ead9ff', leg: '#c9f5a6', lp: ['stars', '#fff'], shoe: 'heel', sc: '#ff8fb8', wing: ['#d2fff4', '#55d6d8'], glow: '#ff7fe0' },
	{ skin: '#c98a5e', hair: 'pony', hc: '#b0447c', hh: '#f08cc0', eye: '#3c7a2e', shadow: '#ff9a5a', lips: '#b3245c', top: '#ff9a5a', tp: ['stripes', '#ffd0ae'], flare: '#9be8f2', lp: ['dots', '#fff'], leg: '#9be8f2', shoe: 'platform', sc: '#ffffff', sole: '#ff9a5a', glow: '#ffe14d' },
	{ skin: '#f2b894', hair: 'buns', hc: '#e9d14a', hh: '#fff7b0', eye: '#2b6fd6', shadow: '#ff8fcf', lips: '#e8467c', top: '#ff6fbe', tp: ['argyle', '#ffb3dc'], skirt: '#3a2b3f', s2: '#8f7a96', leg: '#8ed8d2', lp: ['argyle', '#2f9c96'], shoe: 'fuzzy', sc: '#ffb3e6', wing: ['#ffe9a8', '#ffb04d'], glow: '#7df0ff' },
	{ skin: '#5f3725', hair: 'bob', hc: '#8d5bd6', hh: '#cbb0ff', eye: '#c77a1e', shadow: '#8dffb0', lips: '#ff6f9c', top: '#fff', tp: ['stripes', '#3a2b3f'], skirt: '#ffe06b', s2: '#fff6c4', leg: '#ffa45e', lp: ['net', '#c9561f'], shoe: 'platform', sc: '#a9ecb0', sole: '#e2ffe4', glow: '#ff7fe0' },
	{ skin: '#e0a47c', hair: 'long', hc: '#4b2438', hh: '#a0506f', eye: '#2e8c6a', shadow: '#ffb3e6', lips: '#d3306f', top: '#c8f76a', tp: ['dots', '#fff'], skirt: '#ff7f9f', s2: '#ffc9d6', leg: '#efe67a', lp: ['stripes', '#fffbd0'], shoe: 'heel', sc: '#3a2b3f', wing: ['#eadcff', '#a87df0'], glow: '#7dff9a' },
];

/* ---------- dances: beat -> [x, lift, hip, lean, head, armL, elbowL, armR, elbowR, footLx, footLy, footRx, footRy] ---------- */
const DANCES = {
	groove: (b) => [7 * sin(b), 3 * abs(sin(b)), 0.16 * sin(b), -0.1 * sin(b), 0.18 * sin(b - 0.4), 2.45 + 0.35 * sin(b), 0.5 + 0.5 * cos(b), 0.85, -1.75, -11, 0, 12, max(0, sin(b)) * 5],
	jump: (b) => { const j = abs(sin(b)) * 20; return [2 * sin(b), j, 0, 0.04 * sin(b), 0.12 * sin(2 * b), 2.6 + 0.3 * sin(2 * b), 0.25, 2.6 - 0.3 * sin(2 * b), 0.25, -10 - j * 0.3, j * 0.95, 10 + j * 0.3, j * 0.8]; },
	kick: (b) => { const l = max(0, sin(b)), r = max(0, -sin(b)); return [-5 * sin(b), 2, 0.1 * sin(b), 0.14 * sin(b), -0.1 * sin(b), 1.5 + 0.7 * r, 0.7, 1.5 + 0.7 * l, 0.7, -9 - l * 34, l * 40, 9 + r * 34, r * 40]; },
	twist: (b) => [4 * sin(2 * b), 0, 0.2 * sin(2 * b), -0.16 * sin(2 * b), 0.1 * sin(b), 1.15 + 0.4 * sin(b), 1.5, 1.15 - 0.4 * sin(b), 1.5, -17, 0, 17, 0],
	whip: (b) => [9 * sin(b), 0, 0.14 * sin(b), 0.26 * sin(b), 0.42 * sin(b - 0.5), 0.85, -1.75, 2.3 + 0.5 * sin(b), 0.9, -14, 0, 14, 0],
	wave: (b) => [3 * sin(b), 2 * abs(cos(b)), 0.08 * sin(b), 0.05 * sin(b), -0.16 * sin(b), 1.9 + 0.5 * sin(b), 0.9 * sin(b - 0.9), 1.9 - 0.5 * sin(b), -0.9 * sin(b - 0.9), -10, max(0, sin(b)) * 7, 10, max(0, -sin(b)) * 7],
};
const SETS = Object.keys(DANCES);

/* ---------- drawing helpers (1 unit = 1 drawn pixel at scale 1, y down, floor at 0) ---------- */
function shade(c, w) {
	const g = c.createLinearGradient(-w, 0, w, 0);
	g.addColorStop(0, '#ffffff66');
	g.addColorStop(0.4, '#ffffff00');
	g.addColorStop(1, '#4a0f4550');
	c.fillStyle = g;
	c.fill();
}
function limb(c, x1, y1, x2, y2, [a, m, z], col, pat) {
	const L = hypot(x2 - x1, y2 - y1);
	c.save();
	c.translate(x1, y1);
	c.rotate(atan2(y2 - y1, x2 - x1) - PI / 2);
	c.beginPath();
	c.moveTo(-a, 0);
	c.bezierCurveTo(-m, L * 0.28, -m, L * 0.5, -z, L);
	c.arc(0, L, z, PI, 0, true);
	c.bezierCurveTo(m, L * 0.5, m, L * 0.28, a, 0);
	c.arc(0, 0, a, 0, PI, true);
	c.fillStyle = col;
	c.fill();
	if (pat) { c.fillStyle = pat; c.fill(); }
	shade(c, max(a, z));
	c.restore();
}
function strand(c, x, y, dx, len, w, col, bend = 0) {
	c.beginPath();
	c.moveTo(x - w, y);
	c.bezierCurveTo(x - w + bend, y + len * 0.4, x + dx - w * 0.8, y + len * 0.65, x + dx, y + len);
	c.bezierCurveTo(x + dx + w * 0.9, y + len * 0.65, x + w + bend, y + len * 0.4, x + w, y);
	c.fillStyle = col;
	c.fill();
}
const ball = (c, x, y, r, col) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col; c.fill(); };
/** Knee position for a leg of two segments. */
function knee(hx, hy, fx, fy, a, b, side) {
	const d = min(hypot(fx - hx, fy - hy), a + b - 0.1);
	const base = atan2(fy - hy, fx - hx);
	const off = acos(max(-1, min(1, (a * a + d * d - b * b) / (2 * a * d))));
	const t = base - side * off;
	return [hx + cos(t) * a, hy + sin(t) * a];
}

function shoe(c, d, x, y, s, tip) {
	c.save();
	c.translate(x, y);
	c.rotate(s * tip);
	c.scale(s, 1);
	c.fillStyle = d.sc;
	c.beginPath();
	if (d.shoe === 'heel') {
		c.moveTo(-5, -6); c.lineTo(4, -6); c.quadraticCurveTo(9, 3, 19, 10); c.quadraticCurveTo(21, 14, 16, 14); c.lineTo(9, 14);
		c.quadraticCurveTo(3, 5, -3, 5); c.lineTo(-5, 14); c.lineTo(-7.5, 14); c.lineTo(-7, -2); c.fill(); shade(c, 20);
	} else {
		c.moveTo(-7, -7); c.lineTo(6, -7); c.quadraticCurveTo(8, 0, 15, 2); c.quadraticCurveTo(19, 4, 18, 8); c.lineTo(-8, 8); c.fill(); shade(c, 18);
		c.fillStyle = d.sole || '#fff';
		c.fillRect(-8, 7, 26, 7);
		c.fillStyle = '#4a0f4533';
		for (let i = -6; i < 18; i += 5) c.fillRect(i, 7, 2, 7);
	}
	c.restore();
}

function hairBack(c, d, sw) {
	const H = d.hc, L = d.hh;
	if (d.hair === 'long') {
		ball(c, 0, -5, 19, H);
		for (let i = -4; i <= 4; i++) strand(c, i * 4, -6, i * 2.4 - sw * 13, 62 - abs(i) * 2, 5, i % 3 ? H : L, i);
	} else if (d.hair === 'puff') {
		for (let i = 0; i < 15; i++) { const a = (i / 15) * PI * 2; ball(c, cos(a) * 20 - sw * 2, -9 + sin(a) * 18, 9.5 + (i % 3), i % 4 === 1 ? L : H); }
		ball(c, 0, -9, 21, H);
	} else if (d.hair === 'pigtails') {
		ball(c, 0, -5, 17.5, H);
		for (const s of [-1, 1]) for (let i = 0; i < 4; i++) strand(c, s * (17 + i * 1.5), -12, s * (9 + i * 6) - sw * 15, 54 - i * 6, 5, i % 2 ? L : H, s * 9);
	} else if (d.hair === 'pony') {
		ball(c, 0, -5, 17.5, H);
		for (let i = 0; i < 5; i++) strand(c, (i - 2) * 2, -22, (i - 2) * 6 - sw * 36, 60 - i * 4, 5, i % 2 ? L : H, -sw * 30 + (i - 2) * 7);
		ball(c, 0, -22, 5, L);
	} else if (d.hair === 'buns') {
		ball(c, 0, -5, 17.5, H);
		for (const s of [-1, 1]) { ball(c, s * 13, -20, 9, H); ball(c, s * 12, -22, 4, L); strand(c, s * 15, 0, s * 4 - sw * 6, 30, 4, H); }
	} else {
		ball(c, 0, -4, 19, H);
		for (const s of [-1, 1]) for (let i = 0; i < 3; i++) strand(c, s * (10 + i * 3), -4, s * (6 + i * 4) - sw * 5, 27, 6, i % 2 ? L : H, s * 3);
	}
}
function hairFront(c, d, sw) {
	const H = d.hc, L = d.hh;
	c.fillStyle = H;
	if (d.hair === 'puff') {
		c.beginPath(); c.moveTo(-17, -4); c.bezierCurveTo(-18, -26, 18, -26, 17, -4); c.quadraticCurveTo(10, -15, 0, -14); c.quadraticCurveTo(-10, -15, -17, -4); c.fill();
		for (let i = -3; i <= 3; i++) ball(c, i * 5, -16 + abs(i) * 1.4, 4, i % 2 ? L : H);
		return;
	}
	c.beginPath();
	c.moveTo(-18, 2);
	c.bezierCurveTo(-21, -28, 21, -28, 18, 2);
	if (d.hair === 'pony') { c.quadraticCurveTo(13, -13, 3, -14); c.quadraticCurveTo(-10, -13, -18, 2); } else {
		c.lineTo(13, -6);
		for (const [x, y] of [[9, -4], [6, -8], [2, -4], [-2, -8], [-6, -4], [-10, -8], [-13, -4]]) c.lineTo(x, y);
	}
	c.fill();
	c.strokeStyle = L;
	c.lineWidth = 1.6;
	for (const i of [-8, -2, 5]) { c.beginPath(); c.moveTo(i * 0.7, -20); c.quadraticCurveTo(i * 1.2, -15, i * 1.3, -9); c.stroke(); }
	if (d.hair === 'long' || d.hair === 'pigtails') for (const s of [-1, 1]) strand(c, s * 16, -6, s * 2 - sw * 7, d.hair === 'long' ? 44 : 22, 3, H);
	if (d.hair === 'pigtails') for (const s of [-1, 1]) ball(c, s * 17, -12, 4, d.top);
}
function face(c, d, blink) {
	c.beginPath();
	c.moveTo(-15.5, -4); c.bezierCurveTo(-16, -22, 16, -22, 15.5, -4); c.bezierCurveTo(15, 7, 6, 16, 0, 16.5); c.bezierCurveTo(-6, 16, -15, 7, -15.5, -4);
	c.fillStyle = d.skin; c.fill();
	shade(c, 18);
	c.globalAlpha = 0.45; ball(c, -10, 6.5, 3.4, '#ff6f9c'); ball(c, 10, 6.5, 3.4, '#ff6f9c'); c.globalAlpha = 1;
	for (const s of [-1, 1]) {
		c.save();
		c.translate(s * 7.2, 0.5);
		c.scale(s, 1);
		c.rotate(-0.05);
		c.beginPath(); c.ellipse(0.4, -2.2, 6.4, 4.6, 0, 0, 7); c.fillStyle = d.shadow; c.fill();
		if (!blink) {
			c.beginPath(); c.moveTo(-5.4, 0.6); c.quadraticCurveTo(-0.5, -8.4, 5.8, 0); c.quadraticCurveTo(0.5, 6, -5.4, 0.6); c.fillStyle = '#fff'; c.fill();
			c.save(); c.clip(); ball(c, 0.1, -0.4, 3.7, d.eye); ball(c, 0.1, -0.4, 1.8, '#1d0d1f'); ball(c, 1.5, -2, 1.3, '#fff'); ball(c, -1.3, 1.2, 0.7, '#fff'); c.restore();
		}
		c.strokeStyle = '#1d0d1f'; c.lineWidth = 1.5;
		c.beginPath(); c.moveTo(-5.4, blink ? 1 : 0.6); c.quadraticCurveTo(-0.5, blink ? 4 : -8.6, 5.9, -0.2); c.lineTo(8.2, -2.2); c.stroke();
		c.strokeStyle = d.hair === 'puff' ? '#1d0d1f' : d.hc; c.lineWidth = 1.2;
		c.beginPath(); c.moveTo(-3.5, -8.6); c.quadraticCurveTo(2, -12.4, 7, -7.4); c.stroke();
		c.restore();
	}
	c.fillStyle = '#4a0f4555'; c.fillRect(-1, 5, 2.4, 1);
	c.fillStyle = d.lips;
	c.beginPath(); c.moveTo(-5.6, 8.2); c.quadraticCurveTo(-2.2, 8, 0, 9); c.quadraticCurveTo(2.2, 8, 5.6, 8.2); c.quadraticCurveTo(0, 16.4, -5.6, 8.2); c.fill();
	c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-3.6, 9.3); c.quadraticCurveTo(0, 10.4, 3.6, 9.3); c.quadraticCurveTo(0, 12.2, -3.6, 9.3); c.fill();
	}
function wings(c, [a, z], flap) {
	for (const s of [-1, 1]) {
		c.save();
		c.scale(s * flap, 1);
		const g = c.createLinearGradient(0, 0, 50, -30);
		g.addColorStop(0, '#fff6ff'); g.addColorStop(0.55, a); g.addColorStop(1, z);
		c.fillStyle = g;
		c.beginPath();
		c.moveTo(0, 2); c.quadraticCurveTo(14, -34, 44, -58); c.quadraticCurveTo(44, -40, 38, -30); c.quadraticCurveTo(52, -40, 62, -38); c.quadraticCurveTo(58, -8, 20, 4);
		c.quadraticCurveTo(44, 8, 46, 30); c.quadraticCurveTo(36, 24, 30, 24); c.quadraticCurveTo(10, 20, 0, 8);
		c.fill();
		c.strokeStyle = z; c.lineWidth = 1.2;
		for (const [x, y] of [[40, -50], [54, -34], [40, 22]]) { c.beginPath(); c.moveTo(3, 2); c.quadraticCurveTo(x * 0.4, y * 0.7, x, y); c.stroke(); }
		c.restore();
	}
}

/** Draws one dancer with the floor at 0,0. Returns where the hands are. */
function drawDoll(c, d, p, b, plain) {
	const [x, lift, hip, lean, head, la, le, ra, re, lx, ly, rx, ry] = p;
	const hipY = -113.5 - lift + 3.5 * abs(sin(b));
	const lag = sin(b - 0.8);
	const hands = [];
	const chest = [x + sin(lean) * 33, hipY - 3 - cos(lean) * 32];

	c.save(); c.translate(chest[0], chest[1] - 20); c.rotate(head * 0.55 + lean); if (d.hair !== 'puff') hairBack(c, d, lag); c.restore();
	if (d.wing) { c.save(); c.translate(chest[0], chest[1] + 8); c.rotate(lean); wings(c, d.wing, 0.78 + 0.22 * sin(2 * b + 1)); c.restore(); }

	/* legs */
	for (const [s, fx, fy] of [[-1, lx, ly], [1, rx, ry]]) {
		const h = [x + s * 7 * cos(hip), hipY + s * 7 * sin(hip)];
		const reach = hypot(fx - h[0], -14 - fy - h[1]);
		const q = min(1, 101 / reach);
		const f = [h[0] + (fx - h[0]) * q, h[1] + (-14 - fy - h[1]) * q];
		/* knees sway in and out with the beat; a lifted leg always bends outwards */
		const out = knee(h[0], h[1], f[0], f[1], 50, 52, s), inn = knee(h[0], h[1], f[0], f[1], 50, 52, -s);
		const m = max(0.5 + 0.5 * sin(b + s), min(1, fy / 12));
		const k = [inn[0] + (out[0] - inn[0]) * m, inn[1] + (out[1] - inn[1]) * m];
		const tip = min(0.7, fy * 0.02);
		const pat = d.lp && d.pats[0];
		if (!d.flare) shoe(c, d, f[0], f[1], s, tip);
		limb(c, h[0], h[1], k[0], k[1], [9, 9.5, 6.4], d.leg, pat);
		if (d.flare) { shoe(c, d, f[0], f[1], s, tip); limb(c, k[0], k[1], f[0], f[1] + 4, [6.6, 7, 15], d.flare, pat); } else {
			limb(c, k[0], k[1], f[0], f[1], [6.2, 8, 4], d.leg, pat);
			const m = d.shoe === 'heel' ? 0 : d.shoe === 'fuzzy' ? 0.42 : 0.3;
			if (m) {
				const a = [k[0] + (f[0] - k[0]) * m, k[1] + (f[1] - k[1]) * m];
				if (d.shoe === 'fuzzy') for (let i = 0; i < 16; i++) { const t = i / 15; ball(c, a[0] + (f[0] - a[0]) * t + (i % 2 ? 5 : -5), a[1] + (f[1] - a[1]) * t, 5.5, i % 3 ? d.sc : '#ffe0f6'); } else limb(c, a[0], a[1], f[0], f[1], [8.6, 7, 6], d.sc);
			}
		}
	}

	/* torso */
	c.save();
	c.translate(x, hipY);
	c.rotate(lean);
	limb(c, 0, -30, 0, -42, [4, 3.6, 4], d.skin);
	c.beginPath();
	c.moveTo(-12.5, -32); c.quadraticCurveTo(-13, -22, -8, -10); c.quadraticCurveTo(-11, -3, -13, 4); c.lineTo(13, 4); c.quadraticCurveTo(11, -3, 8, -10); c.quadraticCurveTo(13, -22, 12.5, -32);
	c.quadraticCurveTo(0, -37, -12.5, -32);
	c.fillStyle = d.skin; c.fill(); shade(c, 14);
	c.save(); c.clip();
	c.fillStyle = d.top; c.fillRect(-14, -29, 28, 15);
	if (d.tp) { c.fillStyle = d.pats[1]; c.fillRect(-14, -29, 28, 15); }
	c.fillRect(-9, -36, 2.5, 9); c.fillRect(6.5, -36, 2.5, 9);
	c.fillStyle = '#4a0f4530'; c.fillRect(-14, -16, 28, 2);
	c.fillRect(-0.8, -7, 1.6, 2);
	c.restore();
	/* skirt or waistband */
	c.rotate(hip - lean * 0.6);
	if (d.skirt) {
		const sw = -cos(b - 0.3) * 5, up = lift * 0.3;
		for (const [w, l, col] of [[29, 20, d.s2], [25, 14, d.skirt]]) {
			c.beginPath();
			c.moveTo(-10.5, -6);
			c.quadraticCurveTo(-w * 0.7, 0, -w + sw, l - up);
			for (let i = 0; i < 6; i++) { const x0 = -w + sw + (i * w) / 3; c.quadraticCurveTo(x0 + w / 6, l - up + 6, x0 + w / 3, l - up + (i % 2 ? 0 : 1)); }
			c.quadraticCurveTo(w * 0.7, 0, 10.5, -6);
			c.fillStyle = col; c.fill(); shade(c, w);
			c.strokeStyle = '#4a0f4526'; c.lineWidth = 1.2;
			for (const i of [-0.55, -0.15, 0.3, 0.65]) { c.beginPath(); c.moveTo(i * 12, -4); c.lineTo(i * w + sw, l - up + 2); c.stroke(); }
		}
		c.fillStyle = d.top; c.fillRect(-11, -8, 22, 4);
	} else {
		c.beginPath(); c.moveTo(-11.5, -4); c.lineTo(11.5, -4); c.lineTo(16.5, 9); c.quadraticCurveTo(0, 15, -16.5, 9); c.fillStyle = d.leg; c.fill(); shade(c, 16);
		c.fillStyle = d.top; c.fillRect(-12, -5, 24, 3.5);
	}
	c.restore();

	/* head */
	c.save();
	c.translate(chest[0] + sin(lean) * 20, chest[1] - 20);
	c.rotate(head + lean * 0.5);
	c.scale(1.26, 1.26);
	if (d.hair === 'puff') hairBack(c, d, lag);
	if (!plain) face(c, d, sin(b * 0.37 + d.n * 2) > 0.985); else { ball(c, 0, 0, 15, d.skin); face(c, d, false); }
	hairFront(c, d, lag);
	c.restore();

	/* arms */
	for (const [s, a, e] of [[-1, la, le], [1, ra, re]]) {
		const sh = [chest[0] + s * 12 * cos(lean), chest[1] + 4 + s * 12 * sin(lean)];
		const A = a + s * lean * -1;
		const el = [sh[0] + s * sin(A) * 23, sh[1] + cos(A) * 23];
		const hd = [el[0] + s * sin(A + e) * 23, el[1] + cos(A + e) * 23];
		limb(c, sh[0], sh[1], el[0], el[1], [4.4, 4, 3.3], d.skin);
		limb(c, el[0], el[1], hd[0], hd[1], [3.3, 3.2, 2.6], d.skin);
		for (const t of [0.72, 0.86]) ball(c, el[0] + (hd[0] - el[0]) * t, el[1] + (hd[1] - el[1]) * t, 3.7, t < 0.8 ? d.glow : d.top);
		ball(c, hd[0], hd[1], 3.9, d.skin);
		if (e > -1) {
			const g = atan2(hd[1] - el[1], hd[0] - el[0]) + s * 0.9;
			c.strokeStyle = d.glow; c.lineWidth = 3.4; c.lineCap = 'round';
			c.beginPath(); c.moveTo(hd[0] - cos(g) * 4, hd[1] - sin(g) * 4); c.lineTo(hd[0] + cos(g) * 13, hd[1] + sin(g) * 13); c.stroke();
			c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke();
			hands.push([hd[0] + cos(g) * 13, hd[1] + sin(g) * 13]);
		}
	}
	return hands;
}

/* ---------- the stage ---------- */
export function startDancers(canvas) {
	const ctx = canvas.getContext('2d');
	const still = matchMedia('(prefers-reduced-motion: reduce)');
	const FW = 190, FH = 250, GX = 95, GY = 236;
	const layer = () => { const c = document.createElement('canvas'); return [c, c.getContext('2d')]; };
	const [fig, fx] = layer(), [mask, mx] = layer(), [ghost, gx] = layer();
	CREW.forEach((d, n) => {
		d.n = n;
		d.pats = [d.lp && PATTERNS[d.lp[0]](d.lp[1]), d.tp && PATTERNS[d.tp[0]](d.tp[1])];
	});
	let W = 0, H = 0, k = 1, t = 3.1, last = 0, paused = false, visible = true, cheer = 0;
	const bits = [];
	const trails = new Map();

	function size() {
		W = Math.round(canvas.clientWidth / PX);
		H = Math.round(canvas.clientHeight / PX);
		if (!W || !H) return;
		canvas.width = W;
		canvas.height = H;
		k = (H * (canvas.clientWidth < 760 ? 0.7 : 0.87)) / 222; // leaves room for the title on phones
		for (const c of [fig, mask, ghost]) { c.width = Math.ceil(FW * k); c.height = Math.ceil(FH * k); }
		trails.clear();
	}
	function pose(n, beat) {
		if (cheer > 0) return DANCES.jump(beat * PI + n * 0.5);
		const at = (beat + n * 3) / 8;
		const set = (q) => DANCES[SETS[(((floor(q) * 5 + n * 2) % SETS.length) + SETS.length) % SETS.length]];
		const a = set(at - 1)(beat * PI), z = set(at)(beat * PI);
		const m = min(1, (at - floor(at)) * 8);
		const e = m * m * (3 - 2 * m);
		return z.map((v, i) => a[i] + (v - a[i]) * e);
	}
	function figure(d, beat, plain) {
		fx.setTransform(1, 0, 0, 1, 0, 0);
		fx.clearRect(0, 0, fig.width, fig.height);
		fx.setTransform(k, 0, 0, k, GX * k, GY * k);
		return drawDoll(fx, d, pose(d.n, beat), beat * PI, plain);
	}
	const flat = (col) => {
		mx.globalCompositeOperation = 'copy'; mx.drawImage(fig, 0, 0);
		mx.globalCompositeOperation = 'source-in'; mx.fillStyle = col; mx.fillRect(0, 0, mask.width, mask.height);
	};
	function place(x, y) {
		/* sticker edge, then a one-pixel outline, then the dancer */
		flat('#fff');
		for (const [a, b] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, -2], [-2, 2], [2, 2]]) ctx.drawImage(mask, x + a, y + b);
		flat(INK);
		for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(mask, x + a, y + b);
		ctx.drawImage(fig, x, y);
	}
	/** One-colour overprint of whatever is in fig. */
	function tint(col) {
		gx.globalCompositeOperation = 'copy'; gx.drawImage(fig, 0, 0);
		gx.fillStyle = col;
		for (const op of ['color', 'screen']) { gx.globalCompositeOperation = op; gx.fillRect(0, 0, ghost.width, ghost.height); }
		gx.globalCompositeOperation = 'destination-in'; gx.drawImage(fig, 0, 0);
	}

	const TILES = ['#ff8fcf', '#8feef0', '#ffe477', '#c9a6ff', '#b4f58a', '#ffb27d'];
	function floorTiles(beat, dark) {
		const top = H - 30 * k, n = Math.ceil(W / (34 * k)) + 2;
		for (let r = 0; r < 3; r++) {
			const y0 = top + [0, 7, 17][r] * k, y1 = top + [7, 17, 31][r] * k;
			for (let i = -n; i < n; i++) {
				const on = (((i * 7 + r * 5 + floor(beat * 2)) % 6) + 6) % 6;
				const X = (q, y) => W / 2 + q * 34 * k * (0.62 + (0.38 * (y - top)) / (31 * k));
				ctx.globalAlpha = dark ? (on < 2 ? 0.95 : 0.34) : on < 2 ? 1 : 0.5;
				ctx.fillStyle = TILES[(((i * 5 + r * 2) % 6) + 6) % 6];
				ctx.beginPath(); ctx.moveTo(X(i, y0) + 1, y0); ctx.lineTo(X(i + 1, y0), y0); ctx.lineTo(X(i + 1, y1), y1 - 1); ctx.lineTo(X(i, y1) + 1, y1 - 1); ctx.fill();
			}
		}
		ctx.globalAlpha = 1;
	}

	function draw() {
		if (!W) return;
		const dark = document.documentElement.dataset.theme === 'dark';
		const beat = (t * BPM) / 60;
		ctx.clearRect(0, 0, W, H);
		floorTiles(beat, dark);
		const narrow = W * PX < 760;
		const x0 = narrow ? 30 : W * 0.35, span = W - x0;
		const gap = (narrow ? 66 : 68) * k;
		const count = max(3, floor(span / gap));
		const step = span / count;

		/* overprinted crowd drifting behind */
		const cols = ['#d6c93a', '#58dfe2', '#ff5fb8', '#b7b2bd'];
		ctx.globalCompositeOperation = dark ? 'lighten' : 'multiply';
		ctx.globalAlpha = dark ? 0.7 : 0.85;
		const gs = 96 * k, loop = Math.ceil(W / gs + 2) * gs;
		for (let i = 0; i * gs < loop; i++) {
			const x = ((i * gs + t * 14 * k) % loop) - gs;
			figure(CREW[(i * 3 + 1) % CREW.length], beat - 0.35, true);
			tint(cols[i % 4]);
			ctx.drawImage(ghost, x - GX * k + gs / 2, H - 22 * k - GY * k);
		}
		ctx.globalCompositeOperation = 'source-over';
		ctx.globalAlpha = 1;

		/* the crew */
		for (let i = 0; i < count; i++) {
			const d = CREW[i % CREW.length];
			const cx = x0 + step * (i + 0.5), fy = H - (i % 2 ? 9 : 15) * k;
			const hands = figure(d, beat, false);
			const key = i, tr = trails.get(key) || [];
			tr.unshift(hands.map(([a, b]) => [cx + a * k, fy + b * k]));
			tr.length = min(tr.length, 9);
			trails.set(key, tr);
			ctx.strokeStyle = d.glow; ctx.lineCap = 'round';
			for (let j = 1; j < tr.length; j++) for (let h = 0; h < tr[j].length; h++) {
				const a = tr[j - 1][h], b = tr[j][h];
				if (!a || hypot(a[0] - b[0], a[1] - b[1]) > 40 * k) continue;
				ctx.globalAlpha = (1 - j / tr.length) * 0.8; ctx.lineWidth = 4 * k * (1 - j / 12);
				ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
			}
			ctx.globalAlpha = 1;
			place(Math.round(cx - GX * k), Math.round(fy - GY * k));
		}
		for (const p of bits) { ctx.fillStyle = p.c; if (p.s) star(ctx, p.x, p.y, 4 * k); else ctx.fillRect(p.x, p.y, 3, 3); }
	}
	function frame(now) {
		requestAnimationFrame(frame);
		if (now - last < 30 || paused || !visible || document.hidden || still.matches) return;
		const dt = min(0.06, (now - last) / 1000);
		last = now;
		t += dt;
		cheer = max(0, cheer - dt);
		for (let i = bits.length; i--;) { const p = bits[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; if (p.y > H) bits.splice(i, 1); }
		draw();
	}
	new ResizeObserver(() => { size(); draw(); }).observe(canvas);
	new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
	new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
	requestAnimationFrame(frame);

	return {
		/** Everyone jumps, with confetti. */
		cheer() {
			if (still.matches) return;
			cheer = 3;
			for (let i = 0; i < 90; i++) bits.push({ x: Math.random() * W, y: -Math.random() * H * 0.5, vx: (Math.random() - 0.5) * 50, vy: 30 + Math.random() * 60, c: TILES[i % 6], s: i % 3 === 0 });
		},
		pause(v) { paused = v; },
	};
}
