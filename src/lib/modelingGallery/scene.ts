import {
	AmbientLight,
	BoxGeometry,
	BufferAttribute,
	CircleGeometry,
	Color,
	CylinderGeometry,
	Fog,
	Mesh,
	MeshBasicMaterial,
	MeshStandardMaterial,
	NeutralToneMapping,
	PerspectiveCamera,
	PlaneGeometry,
	PMREMGenerator,
	PointLight,
	Scene,
	SRGBColorSpace,
	Vector2,
	Vector3,
	WebGLRenderer,
	type BufferGeometry,
	type Material,
	type Texture,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GALLERY } from './config';
import { createCoveMaterial } from './glow';
import { createReflector } from './reflector';
import { edgeShadeMap, plasterNormalMap, roughnessNoiseMap } from './textures';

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

/** Layer for things lying on the floor (light pools, disc glows): drawn, but not reflected. */
export const FLOOR_DECAL_LAYER = 1;

const smooth = (t: number) => {
	const x = Math.min(Math.max(t, 0), 1);
	return x * x * (3 - 2 * x);
};

export type GalleryScene = ReturnType<typeof createGalleryScene>;

export function createGalleryScene(canvas: HTMLCanvasElement) {
	const { room, camera: cam, colors, light, materials: M, ao, ceilingDetail: C } = GALLERY;
	const W = wallWidth();
	const H = room.wallHeight;
	const reveal = room.reveal;

	const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	renderer.outputColorSpace = SRGBColorSpace;
	renderer.toneMapping = NeutralToneMapping;
	renderer.toneMappingExposure = GALLERY.toneMappingExposure;
	renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, GALLERY.maxDpr));
	renderer.setClearColor(colors.background);

	const scene = new Scene();
	scene.background = new Color(colors.background);
	scene.fog = new Fog(colors.background, light.fogNear, light.fogFar);

	const camera = new PerspectiveCamera(cam.baseVFov, 1, cam.near, cam.far);
	camera.position.set(0, cam.height, 0);
	camera.rotation.order = 'YXZ';
	camera.layers.enable(FLOOR_DECAL_LAYER);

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

	// Soft environment highlights, so surfaces aren't flat.
	const pmrem = new PMREMGenerator(renderer);
	const roomEnv = new RoomEnvironment();
	const envMap = track.texture(pmrem.fromScene(roomEnv, 0.04).texture);
	roomEnv.dispose();
	pmrem.dispose();
	scene.environment = envMap;
	scene.environmentIntensity = GALLERY.environment.intensity;

	scene.add(new AmbientLight(0xffffff, light.ambient));
	const centerLight = new PointLight(light.color, light.center, 0, 2);
	centerLight.position.set(0, H - 0.3, 0);
	scene.add(centerLight);

	const wallNormals = Array.from({ length: room.wallCount }, (_, i) => headingDir(wallHeading(i)));

	// Walls: matte plaster, darkened by vertex color toward the floor, ceiling and corners.
	const wallH = H - reveal.height;
	const wallGeo = track.geometry(new PlaneGeometry(W, wallH, 24, 24));
	{
		const pos = wallGeo.getAttribute('position');
		const shade = new Float32Array(pos.count * 3);
		for (let i = 0; i < pos.count; i++) {
			const x = pos.getX(i);
			const y = pos.getY(i) + wallH / 2; // 0 at the bottom of the wall
			const s =
				(1 - ao.wallBottom.strength * (1 - smooth(y / ao.wallBottom.size))) *
				(1 - ao.wallTop.strength * (1 - smooth((wallH - y) / ao.wallTop.size))) *
				(1 - ao.corner.strength * (1 - smooth((W / 2 - Math.abs(x)) / ao.corner.size)));
			shade[i * 3] = shade[i * 3 + 1] = shade[i * 3 + 2] = s;
		}
		wallGeo.setAttribute('color', new BufferAttribute(shade, 3));
	}
	const plaster = track.texture(plasterNormalMap());
	plaster.repeat.set(W / M.wall.plasterTile, wallH / M.wall.plasterTile);
	const wallMat = track.material(
		new MeshStandardMaterial({
			color: M.wall.color,
			roughness: M.wall.roughness,
			metalness: 0,
			normalMap: plaster,
			normalScale: new Vector2(M.wall.normalScale, M.wall.normalScale),
			envMapIntensity: M.wall.env,
			vertexColors: true,
			dithering: true,
		}),
	);
	// The shadow gap: a near-black strip set back behind the bottom of each wall.
	const revealGeo = track.geometry(new PlaneGeometry(W + 0.1, reveal.height));
	const revealMat = track.material(new MeshBasicMaterial({ color: 0x030303 }));
	const coveGeo = track.geometry(new PlaneGeometry(W, C.cove.height));
	const coveMat = track.material(createCoveMaterial(colors.pool, C.cove.intensity));
	for (let i = 0; i < room.wallCount; i++) {
		const h = wallHeading(i);
		const d = wallNormals[i];
		const wall = new Mesh(wallGeo, wallMat);
		wall.position.set(d.x * apothem(), reveal.height + wallH / 2, d.z * apothem());
		wall.rotation.y = h;
		const gap = new Mesh(revealGeo, revealMat);
		const back = apothem() + reveal.depth;
		gap.position.set(d.x * back, reveal.height / 2, d.z * back);
		gap.rotation.y = h;
		const cove = new Mesh(coveGeo, coveMat);
		const front = apothem() - 0.002;
		cove.position.set(d.x * front, H - C.cove.height / 2, d.z * front);
		cove.rotation.y = h;
		scene.add(wall, gap, cove);
	}

	// Floor and ceiling are oversized squares; the walls hide everything past the corners.
	// Keep their vertices far from the camera: triangles with a vertex right under the eye
	// (e.g. a disc's center) get broken depth and draw over the walls.
	const extent = (room.radius + 1) * 2;
	const slabGeo = track.geometry(new PlaneGeometry(extent, extent));
	const floorRoughness = track.texture(roughnessNoiseMap(M.floor.roughnessMin, M.floor.roughnessMax));
	floorRoughness.repeat.set(extent / M.floor.roughnessTile, extent / M.floor.roughnessTile);
	const floorMat = track.material(
		new MeshStandardMaterial({
			color: M.floor.color,
			map: track.texture(edgeShadeMap(extent, apothem(), wallNormals, ao.floorEdge.size, ao.floorEdge.strength)),
			roughness: 1, // the map holds the actual roughness
			roughnessMap: floorRoughness,
			metalness: 0,
			envMapIntensity: M.floor.env,
			dithering: true,
		}),
	);
	const floor = new Mesh(slabGeo, floorMat);
	floor.rotation.x = -Math.PI / 2;
	scene.add(floor);
	const ceilingMat = track.material(
		new MeshStandardMaterial({
			color: M.ceiling.color,
			map: track.texture(edgeShadeMap(extent, apothem(), wallNormals, ao.ceilingEdge.size, ao.ceilingEdge.strength)),
			roughness: M.ceiling.roughness,
			metalness: 0,
			envMapIntensity: M.ceiling.env,
			dithering: true,
		}),
	);
	const ceiling = new Mesh(slabGeo, ceilingMat);
	ceiling.rotation.x = Math.PI / 2;
	ceiling.position.y = H;
	scene.add(ceiling);

	// Ceiling: a slim track running round the room, with a spot fixture aimed at each wall.
	const trackDist = apothem() - C.trackInset;
	const trackLen = 2 * trackDist * Math.tan(Math.PI / room.wallCount);
	const [trackW, trackH] = C.trackSize;
	const trackGeo = track.geometry(new BoxGeometry(trackLen + trackW, trackH, trackW));
	const metalMat = track.material(
		new MeshStandardMaterial({ color: C.trackColor, roughness: 0.45, metalness: 0.6, dithering: true }),
	);
	const bodyGeo = track.geometry(
		new CylinderGeometry(C.fixture.radius, C.fixture.radius * 0.85, C.fixture.length, 20)
			.rotateX(Math.PI / 2)
			.translate(0, 0, C.fixture.length / 2),
	);
	const lensGeo = track.geometry(new CircleGeometry(C.fixture.radius * 0.8, 20).translate(0, 0, C.fixture.length + 0.001));
	const lensMat = track.material(new MeshBasicMaterial({ color: C.fixture.lensColor, toneMapped: false }));
	const aim = new Vector3();
	for (let i = 0; i < room.wallCount; i++) {
		const d = wallNormals[i];
		const rail = new Mesh(trackGeo, metalMat);
		rail.position.set(d.x * trackDist, H - trackH / 2 - 0.004, d.z * trackDist);
		rail.rotation.y = wallHeading(i);
		const body = new Mesh(bodyGeo, metalMat);
		body.position.set(d.x * trackDist, H - trackH - 0.02, d.z * trackDist);
		body.lookAt(aim.set(d.x * apothem(), GALLERY.art.centerHeight + 0.4, d.z * apothem()));
		body.add(new Mesh(lensGeo, lensMat));
		scene.add(rail, body);
	}

	const reflector = createReflector(renderer);
	reflector.patch(floorMat);
	let reflections = true;

	// Finish for the room surfaces only (art and labels must stay pixel-exact): a soft vignette and
	// animated film grain, applied after color conversion.
	const F = GALLERY.finish;
	const finish = {
		uGrain: { value: F.grain },
		uGrainTime: { value: 0 },
		uVignette: { value: F.vignette },
		uResolution: { value: new Vector2(1, 1) },
		uFinishOn: { value: 1 },
	};
	function addFinish(material: Material) {
		const previous = material.onBeforeCompile;
		const previousKey = material.customProgramCacheKey;
		material.onBeforeCompile = (shader, r) => {
			previous.call(material, shader, r);
			Object.assign(shader.uniforms, finish);
			shader.fragmentShader = shader.fragmentShader
				.replace(
					'#include <common>',
					`#include <common>
					uniform float uGrain, uGrainTime, uVignette, uFinishOn;
					uniform vec2 uResolution;`,
				)
				.replace(
					'#include <dithering_fragment>',
					`#include <dithering_fragment>
					if (uFinishOn > 0.5) {
						vec2 sp = gl_FragCoord.xy / uResolution;
						vec2 e = vec2((sp.x - 0.5) / 0.9, (0.55 - sp.y) / 0.8);
						gl_FragColor.rgb *= 1.0 - uVignette * clamp((length(e) - 0.55) / 0.45, 0.0, 1.0);
						vec2 g = gl_FragCoord.xy + uGrainTime * vec2(37.0, 17.0);
						gl_FragColor.rgb += (fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * uGrain;
					}`,
				);
		};
		material.customProgramCacheKey = () => `${previousKey.call(material)}|finish`;
	}
	[wallMat, floorMat, ceilingMat].forEach(addFinish);

	function resize(width: number, height: number) {
		// Re-read the pixel ratio every time: browser zoom and moving to another monitor change it.
		renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, GALLERY.maxDpr));
		const aspect = width / Math.max(height, 1);
		// Keep the horizontal FOV at least minHFov on narrow (portrait) screens.
		const minV = 2 * Math.atan(Math.tan((cam.minHFov * DEG) / 2) / aspect);
		camera.fov = Math.max(cam.baseVFov * DEG, minV) / DEG;
		// setViewOffset sets the aspect from its full size and updates the projection.
		camera.setViewOffset(width, height, 0, cam.horizonShift * height, width, height);
		renderer.setSize(width, height, false);
		reflector.setSize(canvas.width, canvas.height);
		finish.uResolution.value.set(canvas.width, canvas.height);
	}

	/** Horizontal field of view in radians, for mapping drag pixels to yaw. */
	function horizontalFov(): number {
		return 2 * Math.atan(Math.tan((camera.fov * DEG) / 2) * camera.aspect);
	}

	function render() {
		if (reflections) {
			// The finish is screen-space; keep it out of the reflection's smaller render target.
			finish.uFinishOn.value = 0;
			reflector.update(scene, camera, [floor]);
			finish.uFinishOn.value = 1;
		}
		renderer.render(scene, camera);
	}

	function dispose() {
		geometries.forEach((g) => g.dispose());
		materials.forEach((m) => m.dispose());
		textures.forEach((t) => t.dispose());
		reflector.dispose();
		renderer.dispose();
		renderer.forceContextLoss();
	}

	return {
		renderer,
		scene,
		camera,
		track,
		resize,
		horizontalFov,
		render,
		/** Advance the film grain; left alone under reduced motion, so the grain holds still. */
		setGrainTime(seconds: number) {
			finish.uGrainTime.value = Math.floor(seconds * F.grainFps) % 997;
		},
		/** Planar floor reflection: on for the high tier, off for low. */
		setReflections(on: boolean) {
			reflections = on;
			reflector.setEnabled(on);
		},
		dispose,
	};
}
