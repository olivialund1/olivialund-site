import {
	AdditiveBlending,
	BufferAttribute,
	BufferGeometry,
	CanvasTexture,
	CircleGeometry,
	Color,
	Group,
	Mesh,
	MeshBasicMaterial,
	PlaneGeometry,
	Points,
	ShaderMaterial,
	SRGBColorSpace,
	Sprite,
	SpriteMaterial,
	type Object3D,
	type PerspectiveCamera,
	type Scene,
} from 'three';
import type { Spot } from '../../data/modelingGallery';
import { GALLERY } from './config';
import type { GalleryScene } from './scene';

const D = GALLERY.disc;
const TAU = Math.PI * 2;

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const smoothstep = (a: number, b: number, x: number) => {
	const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
	return t * t * (3 - 2 * t);
};

// Smooth 1D value noise in [0, 1], for the shimmer.
function hash(n: number): number {
	const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return s - Math.floor(s);
}
function noise1(x: number): number {
	const i = Math.floor(x);
	const f = x - i;
	const u = f * f * (3 - 2 * f);
	return hash(i) * (1 - u) + hash(i + 1) * u;
}

// Convert to output color space, then dither only where there's glow, so the additive quads
// don't band and their empty corners stay exactly black.
const outputPars = /* glsl */ `
	float ditherNoise(vec2 p) {
		return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
	}
`;
const outputChunks = /* glsl */ `
	#include <colorspace_fragment>
	gl_FragColor.rgb += ditherNoise(gl_FragCoord.xy) / 255.0 * step(0.004, max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)));
`;

// Rim, drifting arcs, inner fill, halo and click ripple, drawn on one flat quad per disc.
const discVertex = /* glsl */ `
	varying vec2 vP;
	void main() {
		vP = position.xy;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`;
const discFragment = /* glsl */ `
	${outputPars}
	uniform vec3 uColor;
	uniform float uTime, uBrightness, uRipple;
	uniform float uR, uRimW, uRimI, uArcN, uArcI, uArcSpeed, uFillI, uHaloR, uHaloI, uHaloFall, uRippleDist;
	varying vec2 vP;
	void main() {
		float r = length(vP);
		float th = atan(vP.y, vP.x);
		float k = (r - uR) / uRimW;
		float rim = exp(-k * k);
		float arcA = pow(0.5 + 0.5 * sin(uArcN * (th - uTime * uArcSpeed)), 8.0);
		float arcB = pow(0.5 + 0.5 * sin((uArcN + 2.0) * (th + uTime * uArcSpeed * 0.6) + 1.3), 14.0);
		float arcs = uArcI * (arcA + 0.6 * arcB);
		float fill = uFillI * pow(clamp(r / uR, 0.0, 1.0), 3.0) * (1.0 - smoothstep(uR - uRimW, uR + uRimW, r));
		float halo = uHaloI * exp(-max(r - uR, 0.0) / uHaloFall)
			* smoothstep(uR * 0.6, uR, r) * (1.0 - smoothstep(uHaloR * 0.8, uHaloR, r));
		vec3 col = uColor * (rim * uRimI + fill + halo) + mix(uColor, vec3(1.0), 0.35) * rim * arcs;
		if (uRipple >= 0.0) {
			float rr = uR + uRipple * uRippleDist;
			float kr = (r - rr) / (uRimW * 2.5);
			float ripple = exp(-kr * kr) * (1.0 - uRipple) * (1.0 - uRipple);
			col += mix(uColor, vec3(1.0), 0.5) * ripple;
		}
		gl_FragColor = vec4(col * uBrightness, 1.0);
		${outputChunks}
	}
`;

// Soft pool of light on the floor under each disc.
const glowFragment = /* glsl */ `
	${outputPars}
	uniform vec3 uColor;
	uniform float uR, uI, uBrightness;
	varying vec2 vP;
	void main() {
		float r = length(vP) / uR;
		float g = exp(-r * r * 4.0) * (1.0 - smoothstep(0.85, 1.0, r));
		gl_FragColor = vec4(uColor * g * uI * uBrightness, 1.0);
		${outputChunks}
	}
`;

// Sparkles: size-attenuated soft points; alpha 0 hides a point.
const sparkleVertex = /* glsl */ `
	attribute float aAlpha;
	attribute float aSize;
	uniform float uScale;
	varying float vAlpha;
	void main() {
		vec4 mv = modelViewMatrix * vec4(position, 1.0);
		gl_Position = projectionMatrix * mv;
		gl_PointSize = aAlpha > 0.0 ? max(aSize * uScale / -mv.z, 1.5) : 0.0;
		vAlpha = aAlpha;
	}
`;
const sparkleFragment = /* glsl */ `
	${outputPars}
	uniform vec3 uColor;
	varying float vAlpha;
	void main() {
		vec2 c = gl_PointCoord * 2.0 - 1.0;
		float d = dot(c, c);
		float a = exp(-d * 5.0) + 0.6 * exp(-d * 40.0);
		gl_FragColor = vec4(uColor * a * vAlpha, 1.0);
		${outputChunks}
	}
`;

/** A 4-point star with a soft core, drawn once for every glint. */
function starTexture(): CanvasTexture {
	const size = 128;
	const c = document.createElement('canvas');
	c.width = c.height = size;
	const ctx = c.getContext('2d')!;
	const mid = size / 2;
	const core = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid * 0.35);
	core.addColorStop(0, 'rgba(255,255,255,1)');
	core.addColorStop(1, 'rgba(255,255,255,0)');
	ctx.fillStyle = core;
	ctx.fillRect(0, 0, size, size);
	ctx.globalCompositeOperation = 'lighter';
	for (const [w, h] of [
		[mid, 3],
		[3, mid],
	]) {
		const g = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid);
		g.addColorStop(0, 'rgba(255,255,255,0.95)');
		g.addColorStop(1, 'rgba(255,255,255,0)');
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.ellipse(mid, mid, w, h, 0, 0, TAU);
		ctx.fill();
	}
	const tex = new CanvasTexture(c);
	tex.colorSpace = SRGBColorSpace;
	return tex;
}

interface Sparkle {
	angle: number;
	radius: number;
	y0: number;
	rise: number;
	drift: number;
	life: number;
	age: number;
	hz: number;
	phase: number;
}

export interface DiscHandle {
	spot: Spot;
	/** Invisible tap target that floats with the disc. */
	hit: Object3D;
	readonly fade: number;
	setHover(hover: boolean): void;
	ripple(): void;
}

export function createDiscs(scene: Scene, track: GalleryScene['track'], spots: Spot[]) {
	const color = new Color(D.color);
	const sparkleColor = new Color(0xffffff).lerp(color, D.sparkles.tint);
	const quadHalf = Math.max(D.halo.radius, D.radius + D.ripple.distance + 0.05);

	const discGeo = track.geometry(new PlaneGeometry(quadHalf * 2, quadHalf * 2));
	const glowGeo = track.geometry(new PlaneGeometry(D.floorGlow.radius * 2, D.floorGlow.radius * 2));
	const hitGeo = track.geometry(new CircleGeometry(D.hitRadius, 24));
	const hitMat = track.material(new MeshBasicMaterial({ visible: false }));
	const starTex = track.texture(starTexture());

	const additive = { transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false };

	let motion = true; // false under prefers-reduced-motion: static glow, no bob/sparkles/glints
	let sparklesPerDisc: number = D.sparkles.count;
	let time = 0;

	const discs = spots.map((spot) => {
		const uniforms = {
			uColor: { value: color },
			uTime: { value: 0 },
			uBrightness: { value: 1 },
			uRipple: { value: -1 },
			uR: { value: D.radius },
			uRimW: { value: D.rim.width },
			uRimI: { value: D.rim.intensity },
			uArcN: { value: D.arcs.count },
			uArcI: { value: D.arcs.intensity },
			uArcSpeed: { value: D.arcs.speed },
			uFillI: { value: D.fill.intensity },
			uHaloR: { value: D.halo.radius },
			uHaloI: { value: D.halo.intensity },
			uHaloFall: { value: D.halo.falloff },
			uRippleDist: { value: D.ripple.distance },
		};
		const discMat = track.material(
			new ShaderMaterial({ uniforms, vertexShader: discVertex, fragmentShader: discFragment, ...additive }),
		);
		const glowUniforms = {
			uColor: { value: color },
			uR: { value: D.floorGlow.radius },
			uI: { value: D.floorGlow.intensity },
			uBrightness: { value: 1 },
		};
		const glowMat = track.material(
			new ShaderMaterial({
				uniforms: glowUniforms,
				vertexShader: discVertex,
				fragmentShader: glowFragment,
				...additive,
			}),
		);

		// The group floats and bobs; the floor glow stays on the floor.
		const group = new Group();
		group.position.set(spot.x, D.floatHeight, spot.z);
		const disc = new Mesh(discGeo, discMat);
		disc.rotation.x = -Math.PI / 2;
		group.add(disc);
		const hit = new Mesh(hitGeo, hitMat);
		hit.rotation.x = -Math.PI / 2;
		group.add(hit);
		const glow = new Mesh(glowGeo, glowMat);
		glow.rotation.x = -Math.PI / 2;
		glow.position.set(spot.x, 0.004, spot.z);
		const glint = new Sprite(
			track.material(new SpriteMaterial({ map: starTex, color: sparkleColor, fog: false, ...additive })),
		);
		glint.visible = false;
		scene.add(group, glow, glint);

		return {
			spot,
			hit,
			group,
			disc,
			glow,
			glint,
			uniforms,
			glowUniforms,
			phase: Math.random() * TAU,
			bobPeriod: rand(D.bobPeriod[0], D.bobPeriod[1]),
			seed: Math.random() * 100,
			hoverTarget: 0,
			hover: 0,
			ripple: -1,
			fade: 1,
			nextGlint: rand(D.glint.interval[0], D.glint.interval[1]),
			glintAge: -1,
			sparkles: [] as Sparkle[],
		};
	});

	// One point cloud holds every disc's sparkles.
	const maxPerDisc = D.sparkles.count;
	const total = discs.length * maxPerDisc;
	const positions = new Float32Array(total * 3);
	const alphas = new Float32Array(total);
	const sizes = new Float32Array(total);
	const sparkleGeo = track.geometry(new BufferGeometry());
	sparkleGeo.setAttribute('position', new BufferAttribute(positions, 3));
	sparkleGeo.setAttribute('aAlpha', new BufferAttribute(alphas, 1));
	sparkleGeo.setAttribute('aSize', new BufferAttribute(sizes, 1));
	const sparkleUniforms = { uColor: { value: sparkleColor }, uScale: { value: 1 } };
	const points = new Points(
		sparkleGeo,
		track.material(
			new ShaderMaterial({
				uniforms: sparkleUniforms,
				vertexShader: sparkleVertex,
				fragmentShader: sparkleFragment,
				...additive,
			}),
		),
	);
	points.frustumCulled = false;
	scene.add(points);

	function spawn(s: Sparkle, y: number, staggered: boolean) {
		s.angle = Math.random() * TAU;
		s.radius = D.radius + rand(-D.sparkles.spread, D.sparkles.spread);
		s.y0 = y;
		s.rise = rand(D.sparkles.rise[0], D.sparkles.rise[1]);
		s.drift = rand(0, 0.06);
		s.life = rand(D.sparkles.life[0], D.sparkles.life[1]);
		s.age = staggered ? Math.random() * s.life : 0;
		s.hz = rand(D.sparkles.twinkleHz[0], D.sparkles.twinkleHz[1]);
		s.phase = Math.random() * TAU;
	}
	for (const d of discs) {
		for (let i = 0; i < maxPerDisc; i++) {
			const s = {} as Sparkle;
			spawn(s, D.floatHeight, true);
			d.sparkles.push(s);
		}
	}

	/**
	 * Advance animations. Returns true while something still needs frames even without the
	 * continuous loop (hover easing, ripple).
	 */
	function update(dt: number, camera: PerspectiveCamera, viewHeightPx: number) {
		if (motion) time += dt;
		let busy = false;
		const hoverRate = 1 - Math.exp(-dt / (D.hover.easeMs / 1000 / 3));
		sparkleUniforms.uScale.value = camera.projectionMatrix.elements[5] * viewHeightPx * 0.5;

		discs.forEach((d, di) => {
			// Fade by distance to the camera; the disc you're on (or arriving at) disappears.
			const dist = Math.hypot(d.spot.x - camera.position.x, d.spot.z - camera.position.z);
			d.fade = smoothstep(D.fade.near, D.fade.far, dist);
			const visible = d.fade > 0.001;
			d.group.visible = d.glow.visible = visible;

			if (motion) {
				d.hover += (d.hoverTarget - d.hover) * hoverRate;
				if (Math.abs(d.hoverTarget - d.hover) > 0.002) busy = true;
				else d.hover = d.hoverTarget;
			} else {
				d.hover = d.hoverTarget;
			}
			if (d.ripple >= 0) {
				d.ripple += dt / D.ripple.duration;
				if (d.ripple >= 1 || !motion) d.ripple = -1;
				else busy = true;
			}

			const shimmer = motion
				? 1 + D.shimmer.amount * (2 * (0.65 * noise1(time * D.shimmer.speed + d.seed) + 0.35 * noise1(time * D.shimmer.speed * 2.3 + d.seed * 1.7)) - 1)
				: 1;
			const brightness = shimmer * (1 + (D.hover.brightness - 1) * d.hover) * d.fade;
			d.uniforms.uTime.value = time;
			d.uniforms.uBrightness.value = brightness;
			d.uniforms.uRipple.value = d.ripple;
			d.glowUniforms.uBrightness.value = brightness;
			d.disc.scale.setScalar(1 + (D.hover.scale - 1) * d.hover);
			const y = D.floatHeight + (motion ? D.bobAmplitude * Math.sin((TAU * time) / d.bobPeriod + d.phase) : 0);
			d.group.position.y = y;

			// Sparkles drift up from the rim, fading out and twinkling with sharp spikes.
			const speed = 1 + (D.hover.sparkleSpeed - 1) * d.hover;
			d.sparkles.forEach((s, si) => {
				const i = di * maxPerDisc + si;
				if (!motion || !visible || si >= sparklesPerDisc) {
					alphas[i] = 0;
					return;
				}
				s.age += dt * speed;
				if (s.age >= s.life) spawn(s, y, false);
				const a = s.age / s.life;
				const r = s.radius + s.drift * a;
				positions[i * 3] = d.spot.x + Math.cos(s.angle) * r;
				positions[i * 3 + 1] = s.y0 + s.rise * (1 - (1 - a) * (1 - a));
				positions[i * 3 + 2] = d.spot.z + Math.sin(s.angle) * r;
				const twinkle = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(TAU * s.hz * time + s.phase), 16);
				alphas[i] = smoothstep(0, 0.12, a) * Math.pow(1 - a, 1.5) * twinkle * d.fade;
				sizes[i] = D.sparkles.size * (0.7 + 0.5 * twinkle);
			});

			// Occasional 4-point star glint on the rim.
			if (motion && visible) {
				d.nextGlint -= dt;
				if (d.nextGlint <= 0 && d.glintAge < 0) {
					d.glintAge = 0;
					const ang = Math.random() * TAU;
					d.glint.position.set(d.spot.x + Math.cos(ang) * D.radius, 0, d.spot.z + Math.sin(ang) * D.radius);
					d.glint.material.rotation = Math.random() * 0.6 - 0.3;
				}
			}
			if (d.glintAge >= 0 && motion && visible) {
				d.glintAge += dt;
				const t = d.glintAge / D.glint.duration;
				if (t >= 1) {
					d.glintAge = -1;
					d.nextGlint = rand(D.glint.interval[0], D.glint.interval[1]);
					d.glint.visible = false;
				} else {
					const env = t < 0.15 ? t / 0.15 : Math.exp(-(t - 0.15) * 5);
					d.glint.visible = true;
					d.glint.position.y = y;
					d.glint.scale.setScalar(D.glint.size * (0.5 + 0.5 * env));
					d.glint.material.opacity = env * d.fade;
				}
			} else {
				d.glint.visible = false;
			}
		});

		for (const name of ['position', 'aAlpha', 'aSize']) sparkleGeo.getAttribute(name).needsUpdate = true;
		points.visible = motion;
		return busy;
	}

	const handles: DiscHandle[] = discs.map((d) => ({
		spot: d.spot,
		hit: d.hit,
		get fade() {
			return d.fade;
		},
		setHover(h: boolean) {
			d.hoverTarget = h ? 1 : 0;
		},
		ripple() {
			if (motion) d.ripple = 0;
		},
	}));

	return {
		handles,
		update,
		setMotion(value: boolean) {
			motion = value;
		},
		setQuality(tier: 'high' | 'low') {
			sparklesPerDisc = tier === 'high' ? D.sparkles.count : D.sparkles.lowCount;
		},
	};
}

export type Discs = ReturnType<typeof createDiscs>;
