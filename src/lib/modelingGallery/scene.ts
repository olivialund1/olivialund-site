import {
	AmbientLight,
	CircleGeometry,
	Color,
	Fog,
	Mesh,
	MeshBasicMaterial,
	MeshLambertMaterial,
	PerspectiveCamera,
	PlaneGeometry,
	PointLight,
	Scene,
	SRGBColorSpace,
	WebGLRenderer,
	type BufferGeometry,
	type Material,
	type Object3D,
	type Texture,
} from 'three';
import type { Spot } from '../../data/modelingGallery';
import { GALLERY } from './config';

const DEG = Math.PI / 180;

/** Unit vector on the floor for a heading. Heading 0 looks down -z; positive turns left. */
export function headingDir(heading: number): { x: number; z: number } {
	return { x: -Math.sin(heading), z: -Math.cos(heading) };
}

/** Heading that faces the center of wall `slot`. */
export function wallHeading(slot: number): number {
	return (slot * 2 * Math.PI) / GALLERY.room.wallCount;
}

export function apothem(): number {
	const { radius, wallCount } = GALLERY.room;
	return radius * Math.cos(Math.PI / wallCount);
}

export function wallWidth(): number {
	const { radius, wallCount } = GALLERY.room;
	return 2 * radius * Math.sin(Math.PI / wallCount);
}

export type GalleryScene = ReturnType<typeof createGalleryScene>;

export function createGalleryScene(canvas: HTMLCanvasElement) {
	const { room, camera: cam, colors, light } = GALLERY;

	const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	renderer.outputColorSpace = SRGBColorSpace;
	renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, GALLERY.maxDpr));
	renderer.setClearColor(colors.background);

	const scene = new Scene();
	scene.background = new Color(colors.background);
	scene.fog = new Fog(colors.background, light.fogNear, light.fogFar);

	const camera = new PerspectiveCamera(cam.baseVFov, 1, cam.near, cam.far);
	camera.position.set(0, cam.height, 0);
	camera.rotation.order = 'YXZ';

	// Everything allocated here is tracked so dispose() can free it.
	const geometries = new Set<BufferGeometry>();
	const materials = new Set<Material>();
	const textures = new Set<Texture>();
	const track = {
		geometry<T extends BufferGeometry>(g: T): T {
			geometries.add(g);
			return g;
		},
		material<T extends Material>(m: T): T {
			materials.add(m);
			return m;
		},
		texture<T extends Texture>(t: T): T {
			textures.add(t);
			return t;
		},
	};

	scene.add(new AmbientLight(0xffffff, light.ambient));
	const centerLight = new PointLight(colors.pool, light.center, 0, 2);
	centerLight.position.set(0, room.wallHeight - 0.2, 0);
	scene.add(centerLight);

	// Walls: one plane per side, facing inward.
	const wallGeo = track.geometry(new PlaneGeometry(wallWidth(), room.wallHeight));
	const wallMat = track.material(new MeshLambertMaterial({ color: colors.wall }));
	for (let i = 0; i < room.wallCount; i++) {
		const h = wallHeading(i);
		const d = headingDir(h);
		const wall = new Mesh(wallGeo, wallMat);
		wall.position.set(d.x * apothem(), room.wallHeight / 2, d.z * apothem());
		wall.rotation.y = h;
		scene.add(wall);
	}

	// Floor and ceiling are oversized squares; the walls hide everything past the corners.
	// Keep their vertices far from the camera: triangles with a vertex right under the eye
	// (e.g. a disc's center) get broken depth and draw over the walls.
	const slabGeo = track.geometry(new PlaneGeometry((room.radius + 1) * 2, (room.radius + 1) * 2));
	const floor = new Mesh(slabGeo, track.material(new MeshLambertMaterial({ color: colors.floor })));
	floor.rotation.x = -Math.PI / 2;
	scene.add(floor);
	const ceiling = new Mesh(slabGeo, track.material(new MeshLambertMaterial({ color: colors.ceiling })));
	ceiling.rotation.x = Math.PI / 2;
	ceiling.position.y = room.wallHeight;
	scene.add(ceiling);

	function resize(width: number, height: number) {
		const aspect = width / Math.max(height, 1);
		// Keep the horizontal FOV at least minHFov on narrow (portrait) screens.
		const minV = 2 * Math.atan(Math.tan((cam.minHFov * DEG) / 2) / aspect);
		camera.fov = Math.max(cam.baseVFov * DEG, minV) / DEG;
		// setViewOffset sets the aspect from its full size and updates the projection.
		camera.setViewOffset(width, height, 0, cam.horizonShift * height, width, height);
		renderer.setSize(width, height, false);
	}

	/** Horizontal field of view in radians, for mapping drag pixels to yaw. */
	function horizontalFov(): number {
		return 2 * Math.atan(Math.tan((camera.fov * DEG) / 2) * camera.aspect);
	}

	/** Translucent floor discs for the standing spots, each with a larger invisible tap target. */
	function addSpots(list: Spot[]) {
		const { spot } = GALLERY;
		const discGeo = track.geometry(new CircleGeometry(spot.radius, 64));
		const hitGeo = track.geometry(new CircleGeometry(spot.hitRadius, 24));
		const hitMat = track.material(new MeshBasicMaterial({ visible: false }));
		return list.map((s) => {
			const material = track.material(
				new MeshBasicMaterial({
					color: colors.spot,
					transparent: true,
					opacity: spot.opacity,
					depthWrite: false,
					fog: false,
				}),
			);
			const disc = new Mesh(discGeo, material);
			disc.rotation.x = -Math.PI / 2;
			disc.position.set(s.x, spot.lift, s.z);
			const hit: Object3D = new Mesh(hitGeo, hitMat);
			disc.add(hit);
			scene.add(disc);
			return {
				spot: s,
				hit,
				get visible() {
					return disc.visible;
				},
				setVisible(v: boolean) {
					disc.visible = v;
				},
				setHover(h: boolean) {
					material.opacity = h ? spot.hoverOpacity : spot.opacity;
				},
			};
		});
	}

	function render() {
		renderer.render(scene, camera);
	}

	function dispose() {
		geometries.forEach((g) => g.dispose());
		materials.forEach((m) => m.dispose());
		textures.forEach((t) => t.dispose());
		renderer.dispose();
		renderer.forceContextLoss();
	}

	return { renderer, scene, camera, track, resize, horizontalFov, addSpots, render, dispose };
}
