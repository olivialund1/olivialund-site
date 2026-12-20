import {
	BoxGeometry,
	CanvasTexture,
	Group,
	Mesh,
	MeshBasicMaterial,
	MeshLambertMaterial,
	PlaneGeometry,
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
import { createPoolMaterial } from './glow';
import { parsePlaceholder, placeholderCanvas } from './placeholders';
import { apothem, headingDir, wallHeading, type GalleryScene } from './scene';

const A = GALLERY.art;
const L = GALLERY.label;
const P = GALLERY.pool;
const SERIF = '"Times New Roman", Times, Georgia, serif';

export type PieceTarget = 'piece' | 'label';

export interface PieceHandle {
	piece: Piece;
	target: PieceTarget;
	object: Object3D;
	setHover(hover: boolean): void;
}

/** Wraps `text` into at most `maxLines` lines; returns the y below the last line. */
function wrapText(
	ctx: CanvasRenderingContext2D,
	text: string,
	x: number,
	y: number,
	maxWidth: number,
	lineHeight: number,
	maxLines: number,
): number {
	const words = text.split(/\s+/);
	let line = '';
	let lines = 0;
	for (let i = 0; i < words.length; i++) {
		const test = line ? `${line} ${words[i]}` : words[i];
		if (ctx.measureText(test).width > maxWidth && line) {
			if (lines === maxLines - 1) {
				ctx.fillText(`${line}…`, x, y);
				return y + lineHeight;
			}
			ctx.fillText(line, x, y);
			y += lineHeight;
			lines++;
			line = words[i];
		} else {
			line = test;
		}
	}
	if (line) {
		ctx.fillText(line, x, y);
		y += lineHeight;
	}
	return y;
}

/** The small museum plaque: title, date · location, the one-line label, first credit. */
function labelTexture(piece: Piece): CanvasTexture {
	const W = 680;
	const H = Math.round((W * L.height) / L.width);
	const c = document.createElement('canvas');
	c.width = W;
	c.height = H;
	const ctx = c.getContext('2d')!;
	ctx.fillStyle = GALLERY.colors.label;
	ctx.fillRect(0, 0, W, H);
	ctx.fillStyle = GALLERY.colors.labelText;
	ctx.textBaseline = 'top';
	const pad = 44;
	const width = W - pad * 2;
	let y = 44;
	ctx.font = `bold 40px ${SERIF}`;
	y = wrapText(ctx, piece.title, pad, y, width, 46, 2);
	const meta = [piece.date, piece.location].filter(Boolean).join(' · ');
	if (meta) {
		ctx.globalAlpha = 0.65;
		ctx.font = `26px ${SERIF}`;
		y = wrapText(ctx, meta, pad, y + 4, width, 32, 1);
		ctx.globalAlpha = 1;
	}
	ctx.font = `italic 27px ${SERIF}`;
	wrapText(ctx, piece.labelShort, pad, y + 18, width, 34, 3);
	const credit = piece.credits?.[0];
	if (credit) {
		ctx.globalAlpha = 0.65;
		ctx.font = `22px ${SERIF}`;
		ctx.fillText(`${credit.role}: ${credit.name}`, pad, H - pad - 22);
		ctx.globalAlpha = 1;
	}
	const tex = new CanvasTexture(c);
	tex.colorSpace = SRGBColorSpace;
	return tex;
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
	const frameMat = track.material(new MeshLambertMaterial({ color: GALLERY.colors.frame }));
	const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
	const loader = new TextureLoader();
	let motion = true;

	const items = pieces.map((piece) => {
		const heading = wallHeading(piece.slot);
		const d = headingDir(heading);
		// Local space: x runs left→right as you face the wall, y is up, z points into the room.
		const group = new Group();
		group.position.set(d.x * apothem(), 0, d.z * apothem());
		group.rotation.y = heading;
		scene.add(group);

		// Art is unlit so it reads as lit against the dark walls. Essay fills are the exact hex:
		// no lights, fog or tone mapping touch them.
		const artMat = track.material(
			new MeshBasicMaterial({ color: piece.kind === 'essay' ? piece.color : 0xffffff, toneMapped: false, fog: false }),
		);
		const art = new Mesh(unitPlane, artMat);
		const frame = new Mesh(frameGeo, frameMat);
		const labelMat = track.material(
			new MeshBasicMaterial({ map: track.texture(labelTexture(piece)), toneMapped: false, fog: false }),
		);
		labelMat.color.setScalar(L.brightness);
		const plaque = new Mesh(unitPlane, labelMat);
		plaque.scale.set(L.width, L.height, 1);

		const wallPoolMat = track.material(createPoolMaterial(GALLERY.colors.pool, P.intensity, 0.12));
		const wallPool = new Mesh(unitPlane, wallPoolMat);
		const floorPoolMat = track.material(createPoolMaterial(GALLERY.colors.pool, P.floorIntensity));
		const floorPool = new Mesh(unitPlane, floorPoolMat);
		floorPool.rotation.x = -Math.PI / 2;
		group.add(wallPool, floorPool, frame, art, plaque);

		function layout(aspect: number) {
			let w: number;
			let h: number;
			if (piece.kind === 'essay') {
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
			const total = fw + L.gap + L.width;
			const frameX = -total / 2 + fw / 2;
			frame.scale.set(fw, fh, 1);
			frame.position.set(frameX, A.centerHeight, A.frameDepth / 2);
			art.scale.set(w, h, 1);
			art.position.set(frameX, A.centerHeight, A.frameDepth + 0.001);
			plaque.position.set(total / 2 - L.width / 2, L.centerHeight, 0.006);
			wallPool.scale.set(total + P.marginX, fh + P.marginY, 1);
			wallPool.position.set(0, A.centerHeight + P.lift, 0.004);
			floorPool.scale.set(total + P.marginX * 0.6, P.floorDepth, 1);
			floorPool.position.set(0, 0.003, P.floorDepth / 2);
		}

		function useTexture(tex: Texture) {
			tex.colorSpace = SRGBColorSpace;
			tex.anisotropy = anisotropy;
			artMat.map = track.texture(tex);
			artMat.needsUpdate = true;
			art.visible = true;
		}

		if (piece.kind === 'photo' && piece.cover) {
			const info = parsePlaceholder(piece.cover);
			if (info) {
				layout(info.aspect);
				useTexture(new CanvasTexture(placeholderCanvas(info, A.maxTextureSize)));
			} else {
				// Real covers: hide the art until it loads, then fit the frame to its aspect.
				layout(4 / 5);
				art.visible = false;
				loader.load(piece.cover, (tex) => {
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
			frame,
			plaque,
			artMat,
			labelMat,
			wallPoolMat: wallPoolMat as ShaderMaterial,
			floorPoolMat: floorPoolMat as ShaderMaterial,
			hoverPiece: 0,
			hoverPieceTarget: 0,
			hoverLabel: 0,
			hoverLabelTarget: 0,
		};
	});

	/** Eases hover feedback. Returns true while still easing. */
	function update(dt: number): boolean {
		const rate = motion ? 1 - Math.exp(-dt / (P.hoverEaseMs / 1000 / 3)) : 1;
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
			if (it.piece.kind === 'photo') it.artMat.color.setScalar(1 + (A.hoverBrightness - 1) * it.hoverPiece);
			it.labelMat.color.setScalar(L.brightness + (L.hoverBrightness - L.brightness) * it.hoverLabel);
		}
		return busy;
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
	};
}
