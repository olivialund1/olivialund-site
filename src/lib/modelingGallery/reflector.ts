// Soft planar reflection for the floor. Each frame: render the scene from a camera mirrored in the
// floor (half resolution, half-float so dark gradients don't band), blur it in two passes at a
// lower resolution, and let the floor material add it on top of its own shading, weighted by
// fresnel and nudged by its roughness noise. Not a post-processing pipeline: the main canvas still
// renders directly, with its own antialiasing.
import {
	HalfFloatType,
	LinearFilter,
	Matrix4,
	Mesh,
	OrthographicCamera,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	ShaderMaterial,
	UnsignedByteType,
	Vector2,
	Vector3,
	WebGLRenderTarget,
	type Camera,
	type MeshStandardMaterial,
	type Object3D,
	type WebGLRenderer,
} from 'three';
import { GALLERY } from './config';

const R = GALLERY.reflection;

const blurFragment = /* glsl */ `
	uniform sampler2D tInput;
	uniform vec2 uStep; // texel step along the blur direction
	varying vec2 vUv;
	void main() {
		vec4 sum = texture2D(tInput, vUv) * 0.2270270270;
		sum += texture2D(tInput, vUv + uStep * 1.3846153846) * 0.3162162162;
		sum += texture2D(tInput, vUv - uStep * 1.3846153846) * 0.3162162162;
		sum += texture2D(tInput, vUv + uStep * 3.2307692308) * 0.0702702703;
		sum += texture2D(tInput, vUv - uStep * 3.2307692308) * 0.0702702703;
		gl_FragColor = sum;
	}
`;
const blurVertex = /* glsl */ `
	varying vec2 vUv;
	void main() {
		vUv = uv;
		gl_Position = vec4(position.xy, 0.0, 1.0);
	}
`;

export function createReflector(renderer: WebGLRenderer) {
	const virtualCamera = new PerspectiveCamera();
	virtualCamera.layers.set(0); // floor-level decals live on layer 1 and aren't reflected
	const textureMatrix = new Matrix4();
	// Half-float keeps the dark reflection from banding, but not every GPU can render to it (some
	// older iPhones); the reflection is blurred and faint, so 8-bit is a fine fallback.
	const halfFloat =
		renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
	const targetOptions = {
		type: halfFloat ? HalfFloatType : UnsignedByteType,
		minFilter: LinearFilter,
		magFilter: LinearFilter,
	};
	const sceneTarget = new WebGLRenderTarget(1, 1, { ...targetOptions, depthBuffer: true });
	const blurA = new WebGLRenderTarget(1, 1, { ...targetOptions, depthBuffer: false });
	const blurB = new WebGLRenderTarget(1, 1, { ...targetOptions, depthBuffer: false });

	const blurMat = new ShaderMaterial({
		uniforms: { tInput: { value: null }, uStep: { value: new Vector2() } },
		vertexShader: blurVertex,
		fragmentShader: blurFragment,
		depthTest: false,
		depthWrite: false,
	});
	const quadGeo = new PlaneGeometry(2, 2);
	const quad = new Mesh(quadGeo, blurMat);
	quad.frustumCulled = false;
	const quadScene = new Scene();
	quadScene.add(quad);
	const quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

	// Uniforms shared with the floor shader.
	const uniforms = {
		tReflection: { value: blurB.texture },
		uReflMatrix: { value: textureMatrix },
		uReflStrength: { value: R.strength },
		uReflF0: { value: R.f0 },
		uReflDistort: { value: R.distort },
		uReflOn: { value: 1 },
	};

	const camPos = new Vector3();
	const lookAt = new Vector3();
	const target = new Vector3();
	const rotation = new Matrix4();
	const normal = new Vector3(0, 1, 0);

	function setSize(width: number, height: number) {
		sceneTarget.setSize(Math.max(1, Math.round(width * R.resolution)), Math.max(1, Math.round(height * R.resolution)));
		const bw = Math.max(1, Math.round(width * R.blurResolution));
		const bh = Math.max(1, Math.round(height * R.blurResolution));
		blurA.setSize(bw, bh);
		blurB.setSize(bw, bh);
	}

	function blurPass(input: WebGLRenderTarget, output: WebGLRenderTarget, dx: number, dy: number) {
		blurMat.uniforms.tInput.value = input.texture;
		blurMat.uniforms.uStep.value.set((dx * R.blurRadius) / output.width, (dy * R.blurRadius) / output.height);
		renderer.setRenderTarget(output);
		renderer.render(quadScene, quadCamera);
	}

	/** Renders the reflection for `camera`, hiding `hide` (the floor itself) during the pass. */
	function update(scene: Scene, camera: Camera & { projectionMatrix: Matrix4 }, hide: Object3D[]) {
		// Mirror the camera in the floor plane (y = 0), as three's Reflector does.
		camPos.setFromMatrixPosition(camera.matrixWorld);
		rotation.extractRotation(camera.matrixWorld);
		lookAt.set(0, 0, -1).applyMatrix4(rotation).add(camPos);
		virtualCamera.position.copy(camPos).setY(-camPos.y);
		target.copy(lookAt).setY(-lookAt.y);
		virtualCamera.up.set(0, 1, 0).applyMatrix4(rotation).reflect(normal);
		virtualCamera.lookAt(target);
		virtualCamera.far = (camera as PerspectiveCamera).far;
		virtualCamera.updateMatrixWorld();
		virtualCamera.projectionMatrix.copy(camera.projectionMatrix);
		virtualCamera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

		// World position → reflection texture coordinates.
		textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
		textureMatrix.multiply(virtualCamera.projectionMatrix).multiply(virtualCamera.matrixWorldInverse);

		const previous = renderer.getRenderTarget();
		const visible = hide.map((o) => o.visible);
		hide.forEach((o) => (o.visible = false));
		renderer.setRenderTarget(sceneTarget);
		renderer.clear();
		renderer.render(scene, virtualCamera);
		hide.forEach((o, i) => (o.visible = visible[i]));

		blurPass(sceneTarget, blurA, 1, 0);
		blurPass(blurA, blurB, 0, 1);
		renderer.setRenderTarget(previous);
	}

	/** Teaches a floor material to add the reflection to its shading. */
	function patch(material: MeshStandardMaterial) {
		material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, uniforms);
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nvarying vec3 vReflWorld;')
				.replace(
					'#include <project_vertex>',
					'#include <project_vertex>\nvReflWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;',
				);
			shader.fragmentShader = shader.fragmentShader
				.replace(
					'#include <common>',
					`#include <common>
					varying vec3 vReflWorld;
					uniform sampler2D tReflection;
					uniform mat4 uReflMatrix;
					uniform float uReflStrength, uReflF0, uReflDistort, uReflOn;`,
				)
				.replace(
					'#include <opaque_fragment>',
					`if (uReflOn > 0.5) {
						vec4 rc = uReflMatrix * vec4(vReflWorld, 1.0);
						vec2 ruv = rc.xy / rc.w;
						// Roughness noise bends the reflection a little, so it isn't a perfect mirror.
						ruv += (roughnessFactor - 0.5) * uReflDistort * vec2(1.0, -0.6);
						float ndv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
						float fresnel = uReflF0 + (1.0 - uReflF0) * pow(1.0 - ndv, 5.0);
						vec3 refl = texture2D(tReflection, ruv).rgb;
						outgoingLight += refl * fresnel * uReflStrength * (1.0 - roughnessFactor);
					}
					#include <opaque_fragment>`,
				);
		};
		material.customProgramCacheKey = () => 'gallery-floor-reflector';
	}

	return {
		uniforms,
		setSize,
		update,
		patch,
		setEnabled(on: boolean) {
			uniforms.uReflOn.value = on ? 1 : 0;
		},
		dispose() {
			sceneTarget.dispose();
			blurA.dispose();
			blurB.dispose();
			blurMat.dispose();
			quadGeo.dispose();
		},
	};
}

export type Reflector = ReturnType<typeof createReflector>;
