import {
	AdditiveBlending,
	CanvasTexture,
	Color,
	CustomBlending,
	NormalBlending,
	OneFactor,
	AddEquation,
	ReverseSubtractEquation,
	ZeroFactor,
	ShaderMaterial,
	SRGBColorSpace,
} from 'three';

const TAU = Math.PI * 2;

/** Shared material options for additive glow layers. */
export const additive = { transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false } as const;

/**
 * The light-room counterpart of `additive`: the layer is subtracted from what's behind it, like
 * ink on paper. Feed it inkOf(color) so the result tints toward `color` rather than its opposite.
 */
export const ink = {
	transparent: true,
	depthWrite: false,
	blending: CustomBlending,
	blendEquation: ReverseSubtractEquation,
	blendSrc: OneFactor,
	blendDst: OneFactor,
	// Leave the canvas opaque: subtracting alpha too would let the page show through.
	blendEquationAlpha: AddEquation,
	blendSrcAlpha: ZeroFactor,
	blendDstAlpha: OneFactor,
	toneMapped: false,
} as const;

/** What to subtract from white to land on `color` (per sRGB channel). */
export function inkOf(color: Color): Color {
	const c = color.clone().convertLinearToSRGB();
	return new Color().setRGB(1 - c.r, 1 - c.g, 1 - c.b, SRGBColorSpace);
}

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

// Size-attenuated points; aAlpha 0 hides a point. Shared by the disc sparkles and frame specks.
export const sparkleVertex = /* glsl */ `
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

// Dark specks: soft round points drawn with normal blending, since black can't be added.
const speckFragment = /* glsl */ `
	uniform vec3 uColor;
	uniform float uOpacity;
	varying float vAlpha;
	void main() {
		vec2 c = gl_PointCoord * 2.0 - 1.0;
		float a = (1.0 - smoothstep(0.25, 1.0, dot(c, c))) * vAlpha * uOpacity;
		if (a < 0.003) discard;
		gl_FragColor = vec4(uColor, a);
		#include <colorspace_fragment>
	}
`;

export function createSpeckMaterial(color: string, opacity: number) {
	return new ShaderMaterial({
		uniforms: { uColor: { value: new Color(color) }, uOpacity: { value: opacity }, uScale: { value: 1 } },
		vertexShader: sparkleVertex,
		fragmentShader: speckFragment,
		transparent: true,
		depthWrite: false,
		blending: NormalBlending,
		toneMapped: false,
	});
}

// Cove glow: light washing down from a hidden ceiling cove, brightest at the top of its quad.
const coveFragment = /* glsl */ `
	${outputPars}
	uniform vec3 uColor;
	uniform float uIntensity;
	varying vec2 vUv;
	void main() {
		float g = pow(vUv.y, 3.0) * (1.0 - smoothstep(0.92, 1.0, abs(vUv.x * 2.0 - 1.0)));
		gl_FragColor = vec4(uColor * g * uIntensity, 1.0);
		${outputChunks}
	}
`;

export function createCoveMaterial(color: string, intensity: number) {
	return new ShaderMaterial({
		uniforms: { uColor: { value: new Color(color) }, uIntensity: { value: intensity } },
		vertexShader: quadVertex,
		fragmentShader: coveFragment,
		...additive,
	});
}
