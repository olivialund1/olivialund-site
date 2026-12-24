// Magazine page and standalone photo assets for the modeling gallery.
//
//   node scripts/magazines.mjs <modelGalleryDir>
//
// Reads the scans in <modelGalleryDir>/<folder>/ and writes WebP pages into
// public/gallery/<pieceId>/. Nothing in the source folders is ever written, moved or deleted; only
// the converted outputs land in the repo. Rerun whenever the scans change.
//
// Two kinds of source:
//   pages   in reading order (pairs given together land on one spread): a single page by name, or
//           [name, 'left' | 'right'] for one half of a two-page scan
//   spreads two-page scans, split down the middle into left and right pages
// Transparent areas are filled with white.
// Each piece also gets cover.webp, for the magazine's front cover, and wall.webp: its piece cover
// (piece_cover.*) flattened onto white, for the picture in the frame on the wall.
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const PAGE_HEIGHT = 1600; // px; pages show at most about screen height, at up to 2x
const QUALITY = 82;
const WALL_SIZE = 1024; // px on the long side, like the other wall covers
const PAGE_ASPECT = 0.77; // the magazine's page width / height (MagazineBook's ASPECT)

const MAGAZINES = [
	{
		id: 'adam-1',
		folder: 'adam1',
		// Spreads: cupid | plain, gold | flowers, close | pearls, far | cover.
		pages: [
			['cupid_plain', 'left'],
			['cupid_plain', 'right'],
			'gold',
			'flowers',
			['close_pearls', 'left'],
			['close_pearls', 'right'],
			'far',
			'cover',
		],
		cover: { from: 'magazine_cover' },
		wall: 'piece_cover',
	},
	{
		id: 'adam-2',
		folder: 'adam2',
		// Olivia's order (print order is diesel, river, chair, bench).
		spreads: ['diesel', 'chair', 'river', 'bench'],
		cover: { from: 'magazine_cover', logo: true },
		wall: 'piece_cover',
	},
	{
		id: 'mc-2',
		folder: 'mc2',
		// Two-page scans, in the order given: face, bw, wind, boob.
		spreads: ['face', 'bw', 'wind', 'boob'],
		cover: { from: 'magazine_cover' },
		wall: 'piece_cover',
	},
];

const [root] = process.argv.slice(2);
if (!root) {
	console.error('usage: node scripts/magazines.mjs <modelGalleryDir>');
	process.exit(1);
}

/** The file in `dir` whose name (before the extension, any case) is `name`. */
function find(dir, name) {
	const hit = readdirSync(dir).find((f) => /\.(jpe?g|png|tiff?|webp)$/i.test(f) && f.replace(/\.[^.]+$/, '').toLowerCase() === name);
	if (!hit) throw new Error(`no image named "${name}" in ${dir}`);
	return join(dir, hit);
}

/** An oriented copy of the source, optionally its left or right half. */
async function load(path, half) {
	const img = sharp(path).rotate();
	if (!half) return img;
	const { width, height } = await sharp(await img.clone().toBuffer()).metadata();
	const w = Math.floor(width / 2);
	return sharp(path).rotate().extract({ left: half === 'left' ? 0 : width - w, top: 0, width: w, height });
}

async function write(img, out) {
	await img
		.flatten({ background: '#ffffff' })
		.resize({ height: PAGE_HEIGHT, withoutEnlargement: true })
		.webp({ quality: QUALITY })
		.toFile(out);
	const { width, height } = await sharp(out).metadata();
	console.log(`  ${out}  ${width}x${height}  ${Math.round(statSync(out).size / 1024)} KB`);
}

// Standalone photos: one picture, for the frame on the wall and the viewer.
const PHOTOS = [{ id: 'global', folder: 'global', from: 'global1' }];

for (const p of PHOTOS) {
	const src = join(root, p.folder);
	const outDir = join('public', 'gallery', p.id);
	mkdirSync(outDir, { recursive: true });
	console.log(p.id);
	const out = join(outDir, 'photo.webp');
	await sharp(find(src, p.from)).rotate().resize({ height: PAGE_HEIGHT, withoutEnlargement: true }).webp({ quality: 90 }).toFile(out);
	const { width, height } = await sharp(out).metadata();
	console.log(`  ${out}  ${width}x${height}  ${Math.round(statSync(out).size / 1024)} KB`);
}

for (const m of MAGAZINES) {
	const src = join(root, m.folder);
	if (!existsSync(src)) throw new Error(`missing ${src}`);
	const outDir = join('public', 'gallery', m.id);
	mkdirSync(outDir, { recursive: true });
	console.log(m.id);
	const jobs = m.pages
		? m.pages.map((page, i) => {
				const [name, half] = Array.isArray(page) ? page : [page];
				const tag = half ? (name.split('_')[half === 'left' ? 0 : 1] ?? `${name}-${half}`) : name;
				return { name, half, n: i + 1, tag };
			})
		: m.spreads.flatMap((name, i) => [
				{ name, half: 'left', n: i * 2 + 1, tag: `${name}-left` },
				{ name, half: 'right', n: i * 2 + 2, tag: `${name}-right` },
			]);
	for (const j of jobs) {
		await write(await load(find(src, j.name), j.half), join(outDir, `${String(j.n).padStart(2, '0')}-${j.tag}.webp`));
	}
	if (m.cover.logo) {
		// A logo, not a page: centred on a white page of the magazine's proportions, so the cover's
		// object-fit: cover doesn't crop it.
		const h = PAGE_HEIGHT;
		const w = Math.round(h * PAGE_ASPECT);
		const logo = await sharp(find(src, m.cover.from))
			.flatten({ background: '#ffffff' })
			.resize({ width: Math.round(w * 0.8), height: Math.round(h * 0.8), fit: 'inside' })
			.toBuffer();
		const out = join(outDir, 'cover.webp');
		await sharp({ create: { width: w, height: h, channels: 3, background: '#ffffff' } })
			.composite([{ input: logo, gravity: 'center' }])
			.webp({ quality: QUALITY })
			.toFile(out);
		console.log(`  ${out}  ${w}x${h}  ${Math.round(statSync(out).size / 1024)} KB`);
	} else {
		await write(await load(find(src, m.cover.from), m.cover.half), join(outDir, 'cover.webp'));
	}
	if (m.wall) {
		const out = join(outDir, 'wall.webp');
		await sharp(find(src, m.wall))
			.flatten({ background: '#ffffff' })
			.resize({ width: WALL_SIZE, height: WALL_SIZE, fit: 'inside', withoutEnlargement: true })
			.webp({ quality: 90 })
			.toFile(out);
		const { width, height } = await sharp(out).metadata();
		console.log(`  ${out}  ${width}x${height}  ${Math.round(statSync(out).size / 1024)} KB`);
	}
}
