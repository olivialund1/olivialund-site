// Character-select assets for the modeling gallery.
//
//   node scripts/characters.mjs --report <sourceDir>     read-only analysis
//   node scripts/characters.mjs <sourceDir> [pieceId]    convert into public/gallery/<pieceId>/
//
// Sources are the cut-outs (<letters>_clear.*, transparent backgrounds) and the cover (chair.*).
// Nothing in <sourceDir> is ever written, moved or deleted; only the converted outputs land in the
// repo. Rerun the conversion whenever the photos change.
//
// --report lists the files, checks each cut-out really has a transparent background, and measures
// where the person sits in each image.
//
// Conversion normalizes every cut-out onto one shared canvas: trimmed to the person, scaled so
// everyone is the same height, feet on a common baseline, centered. It writes
//   characters/<letters>.webp        grid size (~500px tall)
//   characters/<letters>@large.webp  detail view (~1400px tall, never upscaled)
//   cover.webp                       the wall frame (≤1024px on the long side)
// and checks each WebP's edges against a lossless reference on white.
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const args = process.argv.slice(2);
const report = args.includes('--report');
const [sourceDir, pieceId = 'characters'] = args.filter((a) => !a.startsWith('--'));
if (!sourceDir) {
	console.error('usage: node scripts/characters.mjs [--report] <sourceDir> [pieceId]');
	process.exit(1);
}

const GRID_HEIGHT = 500;
const LARGE_HEIGHT = 1400;
const PERSON = 0.94; // person height as a share of the canvas
const FOOT = 0.03; // gap under the feet, as a share of the canvas
const SIDE = 0.03; // minimum gap either side of the widest pose
const TRIM_ALPHA = 8; // keep soft edges down to this alpha when trimming
const GRID_BUDGET = 40 * 1024;

const IMAGE = /\.(png|webp|tiff?|jpe?g)$/i;
const files = readdirSync(sourceDir).filter((f) => IMAGE.test(f));
const cutouts = files
	.filter((f) => /^[a-z]+_clear\./i.test(f))
	.map((f) => ({ file: f, letters: f.split('_clear')[0].toLowerCase() }))
	.sort((a, b) => a.letters.length - b.letters.length || a.letters.localeCompare(b.letters));
const covers = files.filter((f) => /^chair(\.|_)/i.test(f));

/** Where the person is: alpha statistics and the opaque bounding box. */
async function analyse(path) {
	const meta = await sharp(path).metadata();
	const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	const { width: w, height: h, channels } = info;
	const alphaAt = (x, y) => data[(y * w + x) * channels + channels - 1];
	let clear = 0;
	let solid = 0;
	let haze = 0; // faint, not-quite-transparent pixels (a leftover background would show up here)
	// The soft edge: a dark fringe would show as a halo on the white screen; a light one won't.
	let edge = 0;
	let edgeLum = 0;
	let edgeDark = 0;
	let top = h;
	let bottom = -1;
	let left = w;
	let right = -1;
	const trim = { top: h, bottom: -1, left: w, right: -1 }; // looser box, keeping soft edges
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			const a = alphaAt(x, y);
			if (a === 0) clear++;
			else if (a === 255) solid++;
			else if (a < 24) haze++;
			if (a > 0 && a < 200) {
				const i = (y * w + x) * channels;
				const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
				edge++;
				edgeLum += lum;
				if (lum < 60) edgeDark++;
			}
			if (a >= 24) {
				if (y < top) top = y;
				if (y > bottom) bottom = y;
				if (x < left) left = x;
				if (x > right) right = x;
			}
			if (a >= TRIM_ALPHA) {
				if (y < trim.top) trim.top = y;
				if (y > trim.bottom) trim.bottom = y;
				if (x < trim.left) trim.left = x;
				if (x > trim.right) trim.right = x;
			}
		}
	}
	let borderVisible = 0;
	let borderTotal = 0;
	for (let x = 0; x < w; x++) for (const y of [0, h - 1]) (borderTotal++, alphaAt(x, y) >= 24 && borderVisible++);
	for (let y = 0; y < h; y++) for (const x of [0, w - 1]) (borderTotal++, alphaAt(x, y) >= 24 && borderVisible++);
	const n = w * h;
	return {
		w,
		h,
		hasAlpha: meta.hasAlpha,
		clear: clear / n,
		solid: solid / n,
		haze: haze / n,
		borderVisible: borderVisible / borderTotal,
		edgeLum: edge ? edgeLum / edge : 0,
		edgeDark: edge ? edgeDark / edge : 0,
		top,
		bottom,
		left,
		right,
		trim: { left: trim.left, top: trim.top, width: trim.right - trim.left + 1, height: trim.bottom - trim.top + 1 },
	};
}

if (report) {
	console.log(`source: ${sourceDir}`);
	console.log(`cut-outs (<letters>_clear.*): ${cutouts.length}`);
	console.log(`cover candidates (chair*): ${covers.join(', ') || 'none'}`);
	const pct = (v) => `${(v * 100).toFixed(1)}%`;
	const rows = [];
	for (const c of cutouts) {
		const r = await analyse(join(sourceDir, c.file));
		rows.push({ ...c, ...r });
	}
	console.log('\nletters  size        alpha  clear   haze   edge-touch  person box (l,t,r,b)     person h  feet gap  center x  edge tone (0-255)');
	for (const r of rows) {
		const personH = r.bottom - r.top + 1;
		console.log(
			[
				r.letters.padEnd(8),
				`${r.w}x${r.h}`.padEnd(11),
				String(r.hasAlpha).padEnd(6),
				pct(r.clear).padStart(6),
				pct(r.haze).padStart(6),
				pct(r.borderVisible).padStart(10),
				` ${r.left},${r.top},${r.right},${r.bottom}`.padEnd(24),
				`${pct(personH / r.h)}`.padStart(9),
				`${pct((r.h - 1 - r.bottom) / r.h)}`.padStart(9),
				`${pct((r.left + r.right) / 2 / r.w)}`.padStart(9),
				`  ${Math.round(r.edgeLum)} (${pct(r.edgeDark)} dark)`,
			].join(' '),
		);
	}
	for (const f of covers) {
		const m = await sharp(join(sourceDir, f)).metadata();
		console.log(`\ncover ${f}: ${m.width}x${m.height}, ${m.format}, alpha: ${m.hasAlpha}`);
	}
	console.log('\nJSON:' + JSON.stringify(rows));
}

/** Composite a sharp image onto white and return raw RGB, for comparing edges. */
async function onWhite(input, width, height) {
	return sharp({ create: { width, height, channels: 3, background: '#ffffff' } })
		.composite([{ input }])
		.raw()
		.toBuffer();
}

/**
 * Encode `canvas` (raw RGBA) as WebP. Lossy with lossless alpha first; if that darkens the soft
 * edges on white, or the grid image is over budget, step down to near-lossless.
 */
async function encode(canvas, width, height, budget) {
	const raw = { raw: { width, height, channels: 4 } };
	const reference = await onWhite(await sharp(canvas, raw).png().toBuffer(), width, height);
	const attempts = [
		{ quality: 82, alphaQuality: 100, effort: 6, smartSubsample: true },
		{ quality: 72, alphaQuality: 100, effort: 6, smartSubsample: true },
		{ nearLossless: true, quality: 60, effort: 6 },
	];
	const tried = [];
	for (const options of attempts) {
		const webp = await sharp(canvas, raw).webp(options).toBuffer();
		const decoded = await onWhite(webp, width, height);
		// Edge check: the worst darkening against the lossless reference, on the soft edge only (where
		// a halo would show on the white screen), not inside the photo, where lossy detail is expected.
		let worst = 0;
		for (let p = 0; p < width * height; p++) {
			const a = canvas[p * 4 + 3];
			if (a === 0 || a === 255) continue;
			for (let c = 0; c < 3; c++) worst = Math.max(worst, reference[p * 3 + c] - decoded[p * 3 + c]);
		}
		const result = { webp, options, worst };
		if (worst <= 40 && (!budget || webp.length <= budget)) return result;
		tried.push(result);
	}
	// Nothing passed both checks: keep the cleanest edges that still fit the budget, else the smallest.
	const fits = tried.filter((t) => !budget || t.webp.length <= budget);
	return fits.length
		? fits.reduce((a, b) => (b.worst < a.worst ? b : a))
		: tried.reduce((a, b) => (b.webp.length < a.webp.length ? b : a));
}

if (!report) {
	const outDir = join('public', 'gallery', pieceId);
	const charDir = join(outDir, 'characters');
	mkdirSync(charDir, { recursive: true });

	// Pass 1: measure everyone, so one canvas shape fits the widest pose.
	const measured = [];
	for (const c of cutouts) measured.push({ ...c, ...(await analyse(join(sourceDir, c.file))) });
	const widest = Math.max(...measured.map((m) => m.trim.width / m.trim.height));
	const aspect = widest * PERSON + SIDE * 2;
	console.log(`${measured.length} cut-outs; canvas aspect 1:${(1 / aspect).toFixed(2)} (widest pose ${(widest).toFixed(3)})`);

	// Pass 2: trim, scale to a common height, stand on a common baseline, encode.
	const rows = [];
	for (const m of measured) {
		const person = await sharp(join(sourceDir, m.file)).ensureAlpha().extract(m.trim).png().toBuffer();
		const out = {};
		for (const [label, target, budget] of [
			['grid', GRID_HEIGHT, GRID_BUDGET],
			['large', LARGE_HEIGHT, 0],
		]) {
			// Never upscale: the large canvas is capped by the source's own resolution.
			const height = Math.min(target, Math.floor(m.trim.height / PERSON));
			const width = Math.round(height * aspect);
			const personH = Math.round(height * PERSON);
			const scaled = await sharp(person).resize({ height: personH }).png().toBuffer();
			const { width: pw } = await sharp(scaled).metadata();
			const canvas = await sharp({
				create: { width, height, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0 } },
			})
				.composite([{ input: scaled, left: Math.round((width - pw) / 2), top: Math.round(height * (1 - FOOT)) - personH }])
				.raw()
				.toBuffer();
			const { webp, options, worst } = await encode(canvas, width, height, budget);
			const name = label === 'grid' ? `${m.letters}.webp` : `${m.letters}@large.webp`;
			await sharp(webp).toFile(join(charDir, name));
			out[label] = { width, height, kb: webp.length / 1024, mode: options.nearLossless ? 'near-lossless' : `q${options.quality}`, worst, small: height < target };
		}
		rows.push({ letters: m.letters, ...out });
	}

	console.log('\nletters  grid               large                    edge check (worst darkening, 0-255)');
	for (const r of rows) {
		console.log(
			[
				r.letters.padEnd(8),
				`${r.grid.width}x${r.grid.height} ${r.grid.kb.toFixed(1)}KB ${r.grid.mode}`.padEnd(18),
				`${r.large.width}x${r.large.height} ${r.large.kb.toFixed(0)}KB ${r.large.mode}${r.large.small ? ' (below 1400)' : ''}`.padEnd(24),
				`grid ${r.grid.worst} / large ${r.large.worst}`,
			].join(' '),
		);
	}
	const over = rows.filter((r) => r.grid.kb > GRID_BUDGET / 1024);
	const small = rows.filter((r) => r.large.small);
	console.log(`\ngrid images over ${GRID_BUDGET / 1024}KB: ${over.map((r) => r.letters).join(', ') || 'none'}`);
	console.log(`large images below ${LARGE_HEIGHT}px (not upscaled): ${small.length} of ${rows.length}`);

	for (const f of covers.slice(0, 1)) {
		const file = join(outDir, 'cover.webp');
		await sharp(join(sourceDir, f))
			.resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true })
			.webp({ quality: 85, effort: 6 })
			.toFile(file);
		const m = await sharp(file).metadata();
		console.log(`cover: ${f} -> ${file} ${m.width}x${m.height} ${(statSync(file).size / 1024).toFixed(1)}KB`);
	}
}
