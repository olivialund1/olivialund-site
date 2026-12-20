// Every tunable for the modeling gallery lives here. Distances are meters, angles degrees.
export const GALLERY = {
	room: {
		radius: 6, // center to corner
		wallCount: 8,
		wallHeight: 3.6,
	},
	camera: {
		height: 1.6,
		baseVFov: 55, // used as-is on landscape screens
		minHFov: 60, // portrait screens widen vertical FOV to keep at least this much horizontally
		// Lens shift: the horizon sits this fraction of the viewport height above center, so more
		// floor (and its spots) is in view without tilting the camera.
		horizonShift: 0.1,
		near: 0.05,
		far: 40,
	},
	art: {
		centerHeight: 1.5,
		maxWidth: 1.4,
		maxHeight: 1.7,
		essayAspect: 0.77, // width / height of an essay frame
		frameBorder: 0.05,
		frameDepth: 0.04,
		offsetX: -0.2, // frame sits a little left of wall center to make room for the label
	},
	label: {
		width: 0.34,
		height: 0.22,
		gap: 0.28, // between frame edge and label
		centerHeight: 1.25,
	},
	pool: {
		widthScale: 2.1, // relative to the frame + label group
		heightScale: 1.9,
		lift: 0.15, // pool center sits slightly above the art center
		opacity: 0.55,
		hoverOpacity: 0.8,
		floorOpacity: 0.12,
	},
	spot: {
		radius: 0.32,
		lift: 0.02, // hovers just above the floor
		hitRadius: 0.5,
		opacity: 0.4,
		hoverOpacity: 0.65,
		hideDistance: 1, // discs within this distance of the camera are hidden (incl. the one you're on)
	},
	// Scene neutrals derived from the site's dark tokens, the warm light tint, and the spot discs.
	colors: {
		background: '#0b0b0b',
		wall: '#3a3a3a',
		floor: '#2c2c2c',
		ceiling: '#1a1a1a',
		frame: '#111111',
		label: '#e6e2da',
		labelText: '#161616',
		pool: '#ffe6c2',
		spot: '#C998DF',
	},
	light: {
		ambient: 0.5,
		center: 14, // point light (candela) at the ceiling so walls fall off toward the corners
		fogNear: 5,
		fogFar: 16,
	},
	glideMs: 1000,
	reducedMotionFadeMs: 160,
	turn: {
		speed: 75, // deg/s while an arrow key is held
		rampMs: 150,
	},
	dragThresholdPx: 6,
	maxDpr: 2,
} as const;

export type GalleryConfig = typeof GALLERY;
