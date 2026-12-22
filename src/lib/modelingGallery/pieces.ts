import {
	BoxGeometry,
	CanvasTexture,
	Group,
	Mesh,
	MeshBasicMaterial,
	MeshStandardMaterial,
	PlaneGeometry,
	BufferAttribute,
	BufferGeometry,
	Points,
	SRGBColorSpace,
	TextureLoader,
	type Object3D,
	type Scene,
	type ShaderMaterial,
	type Texture,
	type WebGLRenderer,
} from 'three';
import type { Piece } from '../../data/modelingGallery';
import { GALLERY } from './config';
import { createPoolMaterial, createSpeckMaterial } from './glow';
import { parsePlaceholder, placeholderCanvas } from './placeholders';
import { slots } from './layout';
import { hasWallCover, wallArt } from './media';
import { FLOOR_DECAL_LAYER, type GalleryScene } from './scene';

const A = GALLERY.art;
const L = GALLERY.label;
const P = GALLERY.pool;
const S = GALLERY.frameSpecks;
const rand = (min: number, max: number) => min + Math.random() * (max - min);
// The plaque matches the open label card: the site's heading face for the title, its mono for the
// rest, all in capitals. ModelingGallery.svelte loads both fonts before the room is built.
const FONT_HEAD = '"Inter Tight", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const FONT_MONO = '"Geist Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

export type PieceTarget = 'piece' | 'label';

interface Speck {
	x: number;
	y: number;
	side: number; // -1 left edge, 1 right edge, 0 top edge
	rise: number;
	drift: number;
	life: number;
	age: number;
	hz: number;
	phase: number;
}

export interface PieceHandle {
	piece: Piece;
	target: PieceTarget;
	object: Object3D;
	setHover(hover: boolean): void;
}

/** Splits `text` into lines no wider than `maxWidth` in the context's current font. */
function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
	const lines: string[] = [];
	let line = '';
	for (const word of text.split(/\s+/).filter(Boolean)) {
		const test = line ? `${line} ${word}` : word;
		if (line && ctx.measureText(test).width > maxWidth) {
			lines.push(line);
			line = word;
		} else line = test;
	}
	if (line) lines.push(line);
	return lines;
}

/** The label's markdown as plain paragraphs: links keep their text, emphasis and quote marks go. */
function plainParagraphs(md: string): string[] {
	return md
		.trim()
		.split(/\n\s*\n/)
		.map((block) =>
			block
				.replace(/^#{1,6}\s+|^>\s?/gm, '')
				.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
				.replace(/\*\*([^*]+)\*\*/g, '$1')
				.replace(/\*([^*]+)\*/g, '$1')
				.replace(/\s+/g, ' ')
				.trim(),
		)
		.filter(Boolean);
}

/** letterSpacing is newer than some TypeScript DOM typings; browsers without it just ignore it. */
function setFont(ctx: CanvasRenderingContext2D, font: string, tracking: string) {
	ctx.font = font;
	(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = tracking;
}

/**
 * The wall plaque, laid out like the open label card: title, date · location, the whole label
 * text, credits. Its height follows the text; `aspect` is height / width.
 */
function labelTexture(piece: Piece): { texture: CanvasTexture; aspect: number } {
	const W = L.canvasWidth;
	const pad = 56;
	const width = W - pad * 2;
	const c = document.createElement('canvas');
	const ctx = c.getContext('2d')!;
	type Run = { font: string; tracking: string; lines: string[]; lineHeight: number; alpha: number; gap: number };
	const runs: Run[] = [];
	let bodyLines = 0;
	const add = (text: string, font: string, tracking: string, lineHeight: number, alpha: number, gap: number, maxLines = Infinity) => {
		setFont(ctx, font, tracking);
		let lines = wrapLines(ctx, text.toUpperCase(), width);
		if (lines.length > maxLines) {
			lines = lines.slice(0, Math.max(maxLines, 0));
			if (lines.length) lines[lines.length - 1] += '…';
		}
		if (lines.length) runs.push({ font, tracking, lines, lineHeight, alpha, gap });
		return lines.length;
	};
	const mono = (px: number) => `${px}px ${FONT_MONO}`;
	add(piece.title, `600 48px ${FONT_HEAD}`, '0px', 54, 1, 0, 3);
	const meta = [piece.date, piece.location].filter(Boolean).join(' · ');
	if (meta) add(meta, mono(22), '0.08em', 32, 0.55, 8);
	plainParagraphs(piece.labelBody ?? piece.labelShort).forEach((para, i) => {
		bodyLines += add(para, mono(25), '0.08em', 40, 1, i === 0 ? 28 : 20, L.maxLines - bodyLines);
	});
	piece.credits?.forEach((cr, i) => add(`${cr.role}: ${cr.name}`, mono(20), '0.08em', 30, 0.55, i === 0 ? 26 : 0, 2));

	const textH = runs.reduce((h, r) => h + r.gap + r.lines.length * r.lineHeight, 0);
	const H = Math.max(Math.round(W * (L.height / L.width)), Math.ceil(pad * 2 + textH));
	c.width = W;
	c.height = H; // resets the context
	ctx.fillStyle = GALLERY.colors.label;
	ctx.fillRect(0, 0, W, H);
	ctx.fillStyle = GALLERY.colors.labelText;
	ctx.textBaseline = 'top';
	let y = pad;
	for (const r of runs) {
		y += r.gap;
		setFont(ctx, r.font, r.tracking);
		ctx.globalAlpha = r.alpha;
		for (const line of r.lines) {
			ctx.fillText(line, pad, y);
			y += r.lineHeight;
		}
	}
	ctx.globalAlpha = 1;
	const texture = new CanvasTexture(c);
	texture.colorSpace = SRGBColorSpace;
	return { texture, aspect: H / W };
}

export function createPieces(
	scene: Scene,
	track: GalleryScene['track'],
	renderer: WebGLRenderer,
	pieces: Piece[],
	requestRender: () => void,
) {
	const unitPlane = track.geometry(new PlaneGeometry(1, 1));
	const frameGeo = track.geometry(new BoxGeometry(1, 1, A.frameDepth));
	const { frame: F } = GALLERY.materials;
	const frameMat = track.material(
		new MeshStandardMaterial({ color: F.color, roughness: F.roughness, metalness: 0, dithering: true }),
	);
	const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
	const loader = new TextureLoader();
	const speckMat = track.material(createSpeckMaterial(S.color, S.opacity));
	let motion = true;
	let specksPerFrame: number = S.count;
	let time = 0;

	const hung = pieces.filter((piece) => {
		if (slots[piece.slot]) return true;
		console.warn(`[gallery] ${piece.id} has slot ${piece.slot}, but the layout has slots 0–${slots.length - 1}`);
		return false;
	});

	const items = hung.map((piece) => {
		const slot = slots[piece.slot];
		// Local space: x runs left→right as you face the wall, y is up, z points into the room.
		const group = new Group();
		group.position.set(slot.x, 0, slot.z);
		group.rotation.y = slot.heading;
		scene.add(group);

		// Art is unlit so it reads as lit against the dark walls. Color fills (essays) are the exact
		// hex: no lights, fog or tone mapping touch them.
		// A.plain: every frame holds a plain white picture, photo and essay pieces alike, unless the
		// piece has a cover made for the wall (on white already), which shows instead.
		const wall = wallArt(piece.media);
		const plain = A.plain && !hasWallCover(piece.media);
		const artColor = plain ? A.plainColor : wall.kind === 'color' ? wall.color : 0xffffff;
		const artMat = track.material(new MeshBasicMaterial({ color: artColor, toneMapped: false, fog: false }));
		const art = new Mesh(unitPlane, artMat);
		const frame = new Mesh(frameGeo, frameMat);
		const label = labelTexture(piece);
		const labelMat = track.material(
			new MeshBasicMaterial({ map: track.texture(label.texture), toneMapped: false, fog: false }),
		);
		labelMat.color.setScalar(L.brightness);
		const plaque = new Mesh(unitPlane, labelMat);
		plaque.scale.set(L.width, L.width * label.aspect, 1);

		const wallPoolMat = track.material(createPoolMaterial(GALLERY.colors.pool, P.intensity, P.topBias));
		const wallPool = new Mesh(unitPlane, wallPoolMat);
		const floorPoolMat = track.material(createPoolMaterial(GALLERY.colors.pool, P.floorIntensity));
		const floorPool = new Mesh(unitPlane, floorPoolMat);
		floorPool.rotation.x = -Math.PI / 2;
		floorPool.layers.set(FLOOR_DECAL_LAYER);
		// Black specks rising off the frame, in the group's local space.
		const speckGeo = track.geometry(new BufferGeometry());
		speckGeo.setAttribute('position', new BufferAttribute(new Float32Array(S.count * 3), 3));
		speckGeo.setAttribute('aAlpha', new BufferAttribute(new Float32Array(S.count), 1));
		speckGeo.setAttribute('aSize', new BufferAttribute(new Float32Array(S.count), 1));
		const specks = new Points(speckGeo, speckMat);
		specks.frustumCulled = false;
		group.add(wallPool, floorPool, frame, art, plaque, specks);
		// Frame geometry from the last layout, for spawning specks.
		const dims = { x: 0, fw: 0, fh: 0 };

		function layout(aspect: number) {
			let w: number;
			let h: number;
			if (wall.kind === 'color') {
				h = A.essayHeight;
				w = h * A.essayAspect;
			} else {
				w = A.maxWidth;
				h = w / aspect;
				if (h > A.maxHeight) {
					h = A.maxHeight;
					w = h * aspect;
				}
			}
			const fw = w + A.frameBorder * 2;
			const fh = h + A.frameBorder * 2;
			// The frame is centered in the slot, so the ceiling fixture and its pool land on it.
			const frameX = 0;
			frame.scale.set(fw, fh, 1);
			frame.position.set(frameX, A.centerHeight, A.frameDepth / 2);
			Object.assign(dims, { x: frameX, fw, fh });
			art.scale.set(w, h, 1);
			art.position.set(frameX, A.centerHeight, A.frameDepth + 0.001);
			plaque.position.set(fw / 2 + L.gap + L.width / 2, L.centerHeight, 0.006);
			wallPool.scale.set(fw + P.marginX, fh + P.marginY, 1);
			wallPool.position.set(frameX, A.centerHeight + P.lift, 0.004);
			floorPool.scale.set(fw + P.marginX, P.floorDepth, 1);
			floorPool.position.set(frameX, 0.003, P.floorDepth / 2);
		}

		function useTexture(tex: Texture) {
			tex.colorSpace = SRGBColorSpace;
			tex.anisotropy = anisotropy;
			artMat.map = track.texture(tex);
			artMat.needsUpdate = true;
			art.visible = true;
		}

		if (plain && wall.kind === 'image') {
			// Keep each frame at its cover's proportions; only the picture inside goes plain.
			const info = parsePlaceholder(wall.src);
			if (info) layout(info.aspect);
			else {
				layout(4 / 5);
				const img = new Image();
				img.onload = () => {
					layout(img.naturalWidth / img.naturalHeight);
					requestRender();
				};
				img.src = wall.src;
			}
		} else if (wall.kind === 'image') {
			const info = parsePlaceholder(wall.src);
			if (info) {
				layout(info.aspect);
				useTexture(new CanvasTexture(placeholderCanvas(info, A.maxTextureSize)));
			} else {
				// Real covers: hide the art until it loads, then fit the frame to its aspect.
				layout(4 / 5);
				art.visible = false;
				loader.load(wall.src, (tex) => {
					const img = tex.image as { width: number; height: number };
					layout(img.width / img.height);
					useTexture(tex);
					requestRender();
				});
			}
		} else {
			layout(A.essayAspect);
		}

		return {
			piece,
			brightensOnHover: wall.kind === 'image' && !plain, // color fills always stay their exact hex
			frame,
			plaque,
			artMat,
			labelMat,
			wallPoolMat: wallPoolMat as ShaderMaterial,
			floorPoolMat: floorPoolMat as ShaderMaterial,
			specks,
			dims,
			speckState: Array.from({ length: S.count }, () => ({} as Speck)),
			hoverPiece: 0,
			hoverPieceTarget: 0,
			hoverLabel: 0,
			hoverLabelTarget: 0,
		};
	});

	for (const it of items) for (const sp of it.speckState) spawn(sp, it.dims, true);

	/**
	 * Eases hover feedback and moves the specks. `pointScale` converts a speck's size in meters to
	 * pixels at 1m. Returns true while hover is still easing.
	 */
	function update(dt: number, pointScale: number): boolean {
		speckMat.uniforms.uScale.value = pointScale;
		const rate = motion ? 1 - Math.exp(-dt / (P.hoverEaseMs / 1000 / 3)) : 1;
		if (motion) time += dt;
		let busy = false;
		for (const it of items) {
			it.hoverPiece += (it.hoverPieceTarget - it.hoverPiece) * rate;
			it.hoverLabel += (it.hoverLabelTarget - it.hoverLabel) * rate;
			if (Math.abs(it.hoverPieceTarget - it.hoverPiece) > 0.002 || Math.abs(it.hoverLabelTarget - it.hoverLabel) > 0.002) {
				busy = true;
			} else {
				it.hoverPiece = it.hoverPieceTarget;
				it.hoverLabel = it.hoverLabelTarget;
			}
			const pool = P.intensity + (P.hoverIntensity - P.intensity) * it.hoverPiece;
			it.wallPoolMat.uniforms.uIntensity.value = pool;
			it.floorPoolMat.uniforms.uIntensity.value = P.floorIntensity * (pool / P.intensity);
			if (it.brightensOnHover) it.artMat.color.setScalar(1 + (A.hoverBrightness - 1) * it.hoverPiece);
			it.labelMat.color.setScalar(L.brightness + (L.hoverBrightness - L.brightness) * it.hoverLabel);
			updateSpecks(it, dt);
		}
		return busy;
	}

	// Specks leave from the top edge or the outer sides (never the bottom, so they can't drift over
	// the art), then rise and move outward while fading and twinkling.
	function spawn(sp: Speck, dims: { x: number; fw: number; fh: number }, staggered: boolean) {
		const { fw, fh } = dims;
		const t = Math.random() * (fw + fh);
		if (t < fw) {
			sp.x = t - fw / 2;
			sp.y = fh / 2;
			sp.side = 0;
		} else {
			sp.side = Math.random() < 0.5 ? -1 : 1;
			sp.x = (sp.side * fw) / 2;
			sp.y = fh / 2 - (t - fw);
		}
		sp.x += dims.x;
		sp.y += A.centerHeight;
		sp.rise = rand(S.rise[0], S.rise[1]);
		sp.drift = rand(S.drift[0], S.drift[1]);
		sp.life = rand(S.life[0], S.life[1]);
		sp.age = staggered ? Math.random() * sp.life : 0;
		sp.hz = rand(S.twinkleHz[0], S.twinkleHz[1]);
		sp.phase = Math.random() * Math.PI * 2;
	}

	function updateSpecks(it: (typeof items)[number], dt: number) {
		it.specks.visible = motion;
		if (!motion) return;
		const geo = it.specks.geometry;
		const pos = geo.getAttribute('position').array as Float32Array;
		const alpha = geo.getAttribute('aAlpha').array as Float32Array;
		const size = geo.getAttribute('aSize').array as Float32Array;
		it.speckState.forEach((sp, i) => {
			if (i >= specksPerFrame) {
				alpha[i] = 0;
				return;
			}
			sp.age += dt;
			if (sp.age >= sp.life) spawn(sp, it.dims, false);
			const a = sp.age / sp.life;
			const out = sp.drift * a;
			pos[i * 3] = sp.x + sp.side * out;
			pos[i * 3 + 1] = sp.y + sp.rise * (1 - (1 - a) * (1 - a));
			pos[i * 3 + 2] = A.frameDepth + 0.01 + out;
			const spike = Math.pow(0.5 + 0.5 * Math.sin(Math.PI * 2 * sp.hz * time + sp.phase), 12);
			alpha[i] = Math.min(a / 0.12, 1) * Math.pow(1 - a, 1.3) * (0.35 + 0.65 * spike);
			size[i] = S.size * (0.75 + 0.5 * spike);
		});
		for (const name of ['position', 'aAlpha', 'aSize']) geo.getAttribute(name).needsUpdate = true;
	}

	const handles: PieceHandle[] = items.flatMap((it) => [
		{
			piece: it.piece,
			target: 'piece' as const,
			object: it.frame,
			setHover(h: boolean) {
				it.hoverPieceTarget = h ? 1 : 0;
			},
		},
		{
			piece: it.piece,
			target: 'label' as const,
			object: it.plaque,
			setHover(h: boolean) {
				it.hoverLabelTarget = h ? 1 : 0;
			},
		},
	]);

	return {
		handles,
		update,
		setMotion(value: boolean) {
			motion = value;
		},
		setQuality(tier: 'high' | 'low') {
			specksPerFrame = tier === 'high' ? S.count : S.lowCount;
		},
	};
}
