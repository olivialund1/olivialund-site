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
	// Each wall holds one frame with its label to the right; the pair is centered on the wall.
	art: {
		centerHeight: 1.5,
		maxWidth: 1.3, // photo frames fit inside this box at the cover's aspect
		maxHeight: 1.5,
		essayAspect: 0.77, // width / height of an essay frame
		essayHeight: 1.2,
		frameBorder: 0.05,
		frameDepth: 0.04,
		hoverBrightness: 1.08, // photos only; essay fills always stay their exact hex
		maxTextureSize: 1024,
	},
	label: {
		width: 0.34,
		height: 0.22,
		gap: 0.28, // between frame edge and label
		centerHeight: 1.25,
		brightness: 0.8, // plaques are unlit; this keeps them from glowing
		hoverBrightness: 1,
	},
	// A quieter cousin of the disc glow on every frame. Never touches the art itself.
	frameGlow: {
		color: '#C998DF',
		rim: { width: 0.006, intensity: 0.45 },
		face: { intensity: 0.008 }, // faint glow across the frame's face; keep it near zero so frames stay black
		halo: { radius: 0.12, intensity: 0.05, falloff: 0.035 },
		arcs: { count: 2, intensity: 0.7, speed: 0.12 },
		glitter: { cell: 0.016, density: 0.35, intensity: 0.85, tint: 0.3 }, // tint: 0 = white
		glint: { size: 0.13, interval: [4, 9], duration: 0.45 },
		shimmer: { amount: 0.1, speed: 0.3 },
		hoverBrightness: 1.6,
	},
	// Warm pools of light on the wall behind each piece and on the floor in front of it.
	pool: {
		marginX: 0.9, // wall pool width = frame + label + this
		marginY: 1.7, // wall pool height = frame + this
		lift: 0.15, // pool center sits slightly above the art center (m)
		intensity: 0.32,
		hoverIntensity: 0.48,
		floorDepth: 1.6, // floor pool depth out from the wall
		floorIntensity: 0.08,
		hoverEaseMs: 150,
	},
	// Floating spot discs. All layers blend additively; intensities multiply disc.color.
	disc: {
		color: '#C998DF',
		radius: 0.32, // rim radius
		hitRadius: 0.5,
		floatHeight: 0.11,
		bobAmplitude: 0.015,
		bobPeriod: [3, 4.5], // seconds, randomized per disc
		rim: { width: 0.011, intensity: 0.9 },
		arcs: { count: 3, intensity: 0.7, speed: 0.22 }, // brighter arcs drifting round the rim (rad/s)
		fill: { intensity: 0.16 }, // radial gradient, clear at the center, glowing toward the rim
		halo: { radius: 0.62, intensity: 0.08, falloff: 0.1 },
		floorGlow: { radius: 0.6, intensity: 0.12 },
		shimmer: { amount: 0.12, speed: 0.35 }, // ± brightness from smooth noise; noise cycles per second
		sparkles: {
			count: 16, // per disc on the high tier
			lowCount: 8,
			size: 0.022, // meters
			rise: [0.2, 0.5],
			life: [1.6, 3.2], // seconds
			spread: 0.04, // spawn distance from the rim
			twinkleHz: [1.2, 3.5],
			tint: 0.25, // 0 = white, 1 = disc color
		},
		glint: { size: 0.16, interval: [2, 5], duration: 0.42 },
		hover: { brightness: 1.5, scale: 1.08, sparkleSpeed: 1.8, easeMs: 150 },
		ripple: { duration: 0.45, distance: 0.34 },
		// Discs fade out as the camera comes within this range, including the one you're on.
		fade: { near: 0.6, far: 1.4 },
	},
	quality: {
		frameBudgetMs: 20, // average frame time above this drops to the low tier
		warmupMs: 300,
		measureMs: 2000,
	},
	// Scene neutrals derived from the site's dark tokens, plus the warm light tint.
	colors: {
		background: '#0b0b0b',
		wall: '#3a3a3a',
		floor: '#2c2c2c',
		ceiling: '#1a1a1a',
		frame: '#111111',
		label: '#e6e2da',
		labelText: '#161616',
		pool: '#ffe6c2',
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
