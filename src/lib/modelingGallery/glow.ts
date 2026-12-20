import { AdditiveBlending, Color, ShaderMaterial } from 'three';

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
