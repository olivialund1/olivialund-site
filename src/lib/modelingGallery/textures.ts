// Procedural textures for the room, generated at runtime so there are no image assets.
import { DataTexture, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, type Texture } from 'three';

/** Seeded PRNG (mulberry32), so the textures look the same on every visit. */
function rng(seed: number) {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Tileable fractal value noise in [0, 1], `size` × `size`. */
function tileableNoise(size: number, baseCells: number, octaves: number, seed: number): Float32Array {
	const out = new Float32Array(size * size);
	const random = rng(seed);
	let amp = 1;
	let total = 0;
	for (let o = 0; o < octaves; o++) {
		const cells = baseCells << o;
		const grid = new Float32Array(cells * cells).map(() => random());
		for (let y = 0; y < size; y++) {
			const gy = (y / size) * cells;
			const y0 = Math.floor(gy);
			const fy = gy - y0;
			const sy = fy * fy * (3 - 2 * fy);
			const r0 = y0 % cells;
			const r1 = (y0 + 1) % cells;
			for (let x = 0; x < size; x++) {
				const gx = (x / size) * cells;
				const x0 = Math.floor(gx);
				const fx = gx - x0;
				const sx = fx * fx * (3 - 2 * fx);
				const c0 = x0 % cells;
				const c1 = (x0 + 1) % cells;
				const top = grid[r0 * cells + c0] * (1 - sx) + grid[r0 * cells + c1] * sx;
				const bottom = grid[r1 * cells + c0] * (1 - sx) + grid[r1 * cells + c1] * sx;
				out[y * size + x] += (top * (1 - sy) + bottom * sy) * amp;
			}
		}
		total += amp;
		amp *= 0.5;
	}
	for (let i = 0; i < out.length; i++) out[i] /= total;
	return out;
}

function dataTexture(data: Uint8Array, size: number, repeat: boolean): Texture {
	const tex = new DataTexture(data, size, size);
	tex.colorSpace = NoColorSpace;
	tex.generateMipmaps = true;
	tex.minFilter = LinearMipmapLinearFilter;
	if (repeat) tex.wrapS = tex.wrapT = RepeatWrapping;
	tex.needsUpdate = true;
	return tex;
}

/** A faint plaster surface: normals from fractal noise. Tiles seamlessly. */
export function plasterNormalMap(size = 512): Texture {
	const h = tileableNoise(size, 8, 5, 7);
	const data = new Uint8Array(size * size * 4);
	const strength = 2.5;
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			const l = h[y * size + ((x - 1 + size) % size)];
			const r = h[y * size + ((x + 1) % size)];
			const d = h[((y - 1 + size) % size) * size + x];
			const u = h[((y + 1) % size) * size + x];
			let nx = (l - r) * strength;
			let ny = (d - u) * strength;
			const len = Math.hypot(nx, ny, 1);
			nx /= len;
			ny /= len;
			const i = (y * size + x) * 4;
			data[i] = (nx * 0.5 + 0.5) * 255;
			data[i + 1] = (ny * 0.5 + 0.5) * 255;
			data[i + 2] = (0.5 / len + 0.5) * 255;
			data[i + 3] = 255;
		}
	}
	return dataTexture(data, size, true);
}

/** Roughness in the green channel, varying between min and max, so reflections aren't perfect. */
export function roughnessNoiseMap(min: number, max: number, size = 256): Texture {
	const n = tileableNoise(size, 4, 5, 21);
	const data = new Uint8Array(size * size * 4);
	for (let i = 0; i < n.length; i++) {
		const v = (min + (max - min) * n[i]) * 255;
		data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v;
		data[i * 4 + 3] = 255;
	}
	return dataTexture(data, size, true);
}

/**
 * A color map that darkens a floor or ceiling slab near the walls, faking the soft occlusion where
 * surfaces meet. The slab covers `rect` (world x/z); shade depends on distance to the nearest wall.
 * The floor's texture rows run from max z down, the ceiling's from min z up (`ceiling`).
 */
export function edgeShadeMap(
	rect: { minX: number; maxX: number; minZ: number; maxZ: number },
	walls: { ax: number; az: number; bx: number; bz: number }[],
	falloff: number,
	strength: number,
	ceiling = false,
	pxPerMeter = 24,
): Texture {
	const w = rect.maxX - rect.minX;
	const d = rect.maxZ - rect.minZ;
	const cols = Math.ceil(w * pxPerMeter);
	const rows = Math.ceil(d * pxPerMeter);
	const data = new Uint8Array(cols * rows * 4);
	for (let j = 0; j < rows; j++) {
		const v = (j + 0.5) / rows;
		const z = ceiling ? rect.minZ + v * d : rect.maxZ - v * d;
		for (let i = 0; i < cols; i++) {
			const x = rect.minX + ((i + 0.5) / cols) * w;
			let dist = Infinity;
			for (const s of walls) {
				const sx = s.bx - s.ax;
				const sz = s.bz - s.az;
				const t = Math.min(Math.max(((x - s.ax) * sx + (z - s.az) * sz) / (sx * sx + sz * sz), 0), 1);
				dist = Math.min(dist, Math.hypot(x - (s.ax + sx * t), z - (s.az + sz * t)));
			}
			const t = Math.min(dist / falloff, 1);
			const shade = 1 - strength * (1 - t * t * (3 - 2 * t));
			const k = (j * cols + i) * 4;
			data[k] = data[k + 1] = data[k + 2] = shade * 255;
			data[k + 3] = 255;
		}
	}
	const tex = new DataTexture(data, cols, rows);
	tex.colorSpace = NoColorSpace;
	tex.generateMipmaps = true;
	tex.minFilter = LinearMipmapLinearFilter;
	tex.needsUpdate = true;
	return tex;
}
