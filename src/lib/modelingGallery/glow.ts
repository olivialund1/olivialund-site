import { AdditiveBlending, CanvasTexture, Color, ShaderMaterial, SRGBColorSpace } from 'three';

const TAU = Math.PI * 2;

/** Shared material options for additive glow layers. */
export const additive = { transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false } as const;

// Convert to output color space, then dither only where there's glow, so additive quads
// don't band and their empty corners stay exactly black.
export const outputPars = /* glsl */ `
	float ditherNoise(vec2 p) {
		return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
	}
`;
export const outputChunks = /* glsl */ `
	#include <colorspace_fragment>
	gl_FragColor.rgb += ditherNoise(gl_FragCoord.xy) / 255.0 * step(0.004, max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)));
`;

export const quadVertex = /* glsl */ `
	varying vec2 vP;
	varying vec2 vUv;
	void main() {
		vP = position.xy;
		vUv = uv;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`;

// Soft elliptical light pool filling its quad: brightest a little above center (`uLift`, in
// uv units), fading to nothing at the edges.
const poolFragment = /* glsl */ `
	${outputPars}
	uniform vec3 uColor;
	uniform float uIntensity, uLift;
	varying vec2 vUv;
	void main() {
		vec2 p = vUv * 2.0 - 1.0;
		p.y -= uLift;
		float d = length(p);
		float g = pow(1.0 - smoothstep(0.0, 1.0, d), 1.8);
		g *= 1.0 - smoothstep(0.85, 1.0, max(abs(vUv.x * 2.0 - 1.0), abs(vUv.y * 2.0 - 1.0)));
		gl_FragColor = vec4(uColor * g * uIntensity, 1.0);
		${outputChunks}
	}
`;

export function createPoolMaterial(color: string, intensity: number, lift = 0) {
	return new ShaderMaterial({
		uniforms: {
			uColor: { value: new Color(color) },
			uIntensity: { value: intensity },
			uLift: { value: lift },
		},
		vertexShader: quadVertex,
		fragmentShader: poolFragment,
		...additive,
	});
}

// Smooth 1D value noise in [0, 1], for the shimmer.
export function hash(n: number): number {
	const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return s - Math.floor(s);
}
export function noise1(x: number): number {
	const i = Math.floor(x);
	const f = x - i;
	const u = f * f * (3 - 2 * f);
	return hash(i) * (1 - u) + hash(i + 1) * u;
}

/** A 4-point star with a soft core, drawn once for every glint. */
export function starTexture(): CanvasTexture {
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

// Frame glow: a rim along the frame's outer edge with a highlight drifting round it, a faint
// halo outside, a whisper of glow on the frame face, and glitter points twinkling on the face.
// It sits just behind the art and outputs nothing under it, so essay fills keep their exact hex.
const frameFragment = /* glsl */ `
	${outputPars}
	uniform vec3 uColor, uSparkColor;
	uniform vec2 uQuad, uFrame, uArt; // full quad size, frame and art half-sizes (m)
	uniform float uTime, uBrightness, uRimW, uRimI, uFaceI, uHaloI, uHaloFall;
	uniform float uArcN, uArcI, uArcSpeed, uCell, uDensity, uGlitterI;
	varying vec2 vP;
	float sdBox(vec2 p, vec2 b) {
		vec2 d = abs(p) - b;
		return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
	}
	float hash2(vec2 p) {
		return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
	}
	void main() {
		vec2 p = vP * uQuad;
		if (sdBox(p, uArt) < 0.0) {
			gl_FragColor = vec4(0.0);
			return;
		}
		float dOut = sdBox(p, uFrame);
		float k = dOut / uRimW;
		float rim = exp(-k * k);
		float th = atan(p.y / uFrame.y, p.x / uFrame.x);
		float arcs = uArcI * pow(0.5 + 0.5 * sin(uArcN * (th - uTime * uArcSpeed)), 10.0);
		float edgeFade = 1.0 - smoothstep(0.8, 1.0, max(abs(vP.x), abs(vP.y)) * 2.0);
		float face = step(dOut, 0.0);
		float halo = uHaloI * exp(-max(dOut, 0.0) / uHaloFall) * edgeFade * (1.0 - face);

		vec2 g = p / uCell;
		vec2 cell = floor(g);
		vec2 f = fract(g) - 0.5;
		float glitter = 0.0;
		if (hash2(cell) < uDensity) {
			float phase = hash2(cell + 7.3) * 6.2832;
			float rate = 1.0 + 2.5 * hash2(cell + 3.1);
			float tw = pow(max(0.0, sin(uTime * rate + phase)), 24.0);
			vec2 o = (vec2(hash2(cell + 1.7), hash2(cell + 5.9)) - 0.5) * 0.5;
			float dd = length(f - o);
			glitter = tw * exp(-dd * dd * 60.0);
		}

		vec3 col = uColor * (rim * (uRimI + arcs) + halo + face * uFaceI) + uSparkColor * glitter * face * uGlitterI;
		gl_FragColor = vec4(col * uBrightness, 1.0);
		${outputChunks}
	}
`;

export function createFrameGlowMaterial(color: string, sparkTint: number) {
	const base = new Color(color);
	return new ShaderMaterial({
		uniforms: {
			uColor: { value: base },
			uSparkColor: { value: new Color(0xffffff).lerp(base, sparkTint) },
			uQuad: { value: [1, 1] },
			uFrame: { value: [0.5, 0.5] },
			uArt: { value: [0.4, 0.4] },
			uTime: { value: 0 },
			uBrightness: { value: 1 },
			uRimW: { value: 0 },
			uRimI: { value: 0 },
			uFaceI: { value: 0 },
			uHaloI: { value: 0 },
			uHaloFall: { value: 1 },
			uArcN: { value: 0 },
			uArcI: { value: 0 },
			uArcSpeed: { value: 0 },
			uCell: { value: 1 },
			uDensity: { value: 0 },
			uGlitterI: { value: 0 },
		},
		vertexShader: quadVertex,
		fragmentShader: frameFragment,
		...additive,
	});
}
