import { createControls } from './controls';
import { createGalleryScene } from './scene';

const DEG = Math.PI / 180;

export interface MountOptions {
	startHeading: number; // degrees
}

/** Builds the room inside `canvas` and renders only when something changes. */
export function mountGallery(canvas: HTMLCanvasElement, opts: MountOptions) {
	const gallery = createGalleryScene(canvas);
	const { camera } = gallery;

	let frame = 0;
	let lastTime = 0;

	function requestRender() {
		if (frame) return;
		frame = requestAnimationFrame(tick);
	}

	function tick(time: number) {
		frame = 0;
		// Clamp dt so a backgrounded tab doesn't jump on return.
		const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 1 / 60;
		const animating = controls.update(dt);
		camera.rotation.y = controls.heading;
		gallery.render();
		if (animating) {
			lastTime = time;
			requestRender();
		} else {
			lastTime = 0;
		}
	}

	const controls = createControls({
		canvas,
		radiansPerPixel: () => gallery.horizontalFov() / Math.max(canvas.clientWidth, 1),
		requestRender,
		startHeading: opts.startHeading * DEG,
	});

	const resizeObserver = new ResizeObserver(() => {
		gallery.resize(canvas.clientWidth, canvas.clientHeight);
		requestRender();
	});
	resizeObserver.observe(canvas);

	return {
		setInputEnabled: controls.setEnabled,
		dispose() {
			if (frame) cancelAnimationFrame(frame);
			resizeObserver.disconnect();
			controls.dispose();
			gallery.dispose();
		},
	};
}
