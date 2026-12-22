// Every tunable for the modeling gallery lives here. Distances are meters, angles degrees.
export const GALLERY = {
	// An L of square cells (see layout.ts): a long hall, the hinge, and a short wing.
	room: {
		cell: 5.2, // cell size; pieces hang this far apart and are seen from half this distance
		hallCells: 3, // cells in the long hall, not counting the hinge
		wallHeight: 4.5,
		// Shadow-gap reveal: a thin recessed dark line where the walls meet the floor.
		reveal: { height: 0.022, depth: 0.018 },
	},
	// Physically based room surfaces. Colors are linear-light multipliers on top of the maps.
	materials: {
		wall: { color: '#3b3b3b', roughness: 0.9, normalScale: 0.22, plasterTile: 1.4, env: 1 },
		floor: { color: '#0a0a0a', roughnessMin: 0.42, roughnessMax: 0.58, roughnessTile: 2.4, env: 0.04 },
		ceiling: { color: '#151515', roughness: 0.95, env: 0.6 },
		frame: { color: '#0a0a0a', roughness: 0.55 },
	},
	// Fake soft occlusion where surfaces meet: strength is how dark it gets, size how far it reaches.
	ao: {
		wallBottom: { size: 0.45, strength: 0.45 },
		wallTop: { size: 0.8, strength: 0.55 },
		corner: { size: 0.6, strength: 0.45 },
		floorEdge: { size: 0.7, strength: 0.5 },
		ceilingEdge: { size: 0.9, strength: 0.4 },
	},
	environment: { intensity: 0.12 }, // RoomEnvironment, for soft highlights
	toneMappingExposure: 1.6, // Neutral tone mapping; its toe deepens the darks, exposure balances it
	// Blurred floor reflection (high tier only).
	reflection: {
		resolution: 0.5, // of the drawing buffer
		blurResolution: 0.25,
		blurRadius: 1.6,
		strength: 0.5, // kept faint: only the brightest things (pools, discs) show as soft glows
		f0: 0.04, // fresnel reflectance looking straight down
		distort: 0.03,
	},
	ceilingDetail: {
		trackInset: 1.25, // track runs this far in from each wall
		trackSize: [0.05, 0.03], // width, height
		trackColor: '#161616',
		fixture: { radius: 0.035, length: 0.15, tilt: 35, lensColor: '#ffffff' },
		cove: { height: 0.6, intensity: 0.05 }, // faint glow along the top of the walls
	},
	// Film grain and vignette, applied in the room surfaces' shaders only, so art, essays and
	// labels stay pixel-exact.
	finish: {
		grain: 0.012, // ± in output color (~3/255)
		grainFps: 12,
		vignette: 0.42, // darkness at the corners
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
	// Each frame is centered in its wall slot, with its label hanging to the right.
	art: {
		plain: true, // every frame holds a plain white picture instead of its cover or color
		plainColor: '#ffffff',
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
		height: 0.15, // the shortest a plaque gets; longer text makes it taller
		gap: 0.28, // between frame edge and label
		centerHeight: 1.25,
		canvasWidth: 900, // texture px; the height follows the text
		maxLines: 16, // of label text, before it's cut off with …
		brightness: 0.8, // plaques are unlit; this keeps them from glowing
		hoverBrightness: 1,
	},
	// Black specks rising off each frame and twinkling, like the sparkles above the discs. They
	// read as dark motes against the light pool. They leave from the top and outer sides only,
	// so they never pass over the art.
	frameSpecks: {
		color: '#050505',
		opacity: 0.9,
		count: 14, // per frame on the high tier
		lowCount: 7,
		size: 0.016, // meters
		rise: [0.12, 0.35],
		drift: [0.02, 0.08], // outward, away from the frame and the wall
		life: [1.6, 3.2], // seconds
		twinkleHz: [1.2, 3.5],
	},
	// Pools of light on the wall behind each piece and on the floor in front of it.
	// Pools are centered on the painting (not the painting + label).
	pool: {
		marginX: 1.1, // wall pool width = frame + this
		marginY: 1.3, // wall pool height = frame + this
		lift: 0, // pool center above the art center (m)
		topBias: 0, // raise the brightest point (fraction of the pool's half-height); 0 centers it on the art
		intensity: 0.32,
		hoverIntensity: 0.48,
		floorDepth: 1.6, // floor pool depth out from the wall
		floorIntensity: 0.08,
		hoverEaseMs: 150,
	},
	// Floating spot discs. Intensities multiply disc.color. On a dark floor every layer adds light
	// ('add'); on a light floor that would vanish, so they subtract their color instead ('ink').
	disc: {
		color: '#C998DF',
		blend: 'add' as 'add' | 'ink',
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
	// The entry screen: glitter rising off the title and subtitle, like the sparkles above the discs.
	entry: {
		// The discs' lavender, the site's dark-mode accent pink, and a near-white so it sparkles.
		colors: ['#C998DF', '#F4B6ED', '#F7EEFF'],
		blend: 'lighter' as GlobalCompositeOperation, // glows add up on black; plain paint on a light screen
		core: '#ffffff', // the pinpoint at each sparkle's center
		// A faint, floating shimmer rather than crackle: dim specks that breathe slowly in and out,
		// drift upward a touch and sway, and fade in and out softly. No sharp flicks.
		sparkles: {
			title: 90, // alive at once, per line of text
			line: 36,
			size: [1, 2.4], // CSS px
			peak: 0.55, // brightest a speck gets (0 to 1)
			restBrightness: 0.5, // share of peak between shimmers
			twinkleSharpness: 2, // 1 = a smooth breath; higher = shorter, sharper flicks
			fadeShare: 0.3, // share of a speck's life spent fading in (and the same out)
			whiteShare: 0.1, // share of near-white specks (the most eye-catching)
			// They hover around the letters: each appears a little way off a letter stroke, drifts
			// slowly, a little upward on balance, and sways gently as it goes.
			spread: [4, 18], // how far from the letter strokes they appear, CSS px
			speed: [1.5, 5], // drift, CSS px per second
			rise: 2.5, // extra upward drift, CSS px per second
			wander: [2, 6], // gentle sway, CSS px
			wanderHz: [0.08, 0.22],
			life: [4.5, 8.5], // seconds
			twinkleHz: [0.2, 0.55],
		},
		// The occasional 4-point star: rare, small and slow to swell and fade.
		glint: { size: [10, 15], interval: [4, 8], duration: 1.8, peak: 0.6 },
		fadeMs: 450, // the black screen fades away on Enter
	},
	// The character-select screen: a white page of cut-out figures that bob and spin like cards.
	characterSelect: {
		background: '#ffffff',
		fadeMs: 400, // fade to white on open
		aspect: 225 / 500, // card width / height: the shared canvas from scripts/characters.mjs
		gap: { x: 10, y: 14 }, // px between cards
		padding: { top: 64, bottom: 28, x: 24 }, // px around the grid (room for the close button)
		// The game cursor: a rounded, playing-card-shaped outline in the floor discs' glow. The line is
		// a deeper shade of the same hue (#C998DF is too light to outline on white); the glow is the
		// disc color itself.
		selection: { color: '#B16BD1', glow: '#C998DF', width: 3, radius: 14, inset: -5 },
		// The detail view: one character at a time, in a panorama strip.
		detail: {
			height: 0.66, // card height as a share of the screen height
			maxWidth: 0.6, // ...and at most this share of its width
			spacing: 0.38, // neighbours sit this share of the screen width from the middle
			sideAngle: 72, // neighbours turn this far toward the middle, so they peek in as slivers
			sideScale: 0.88,
			slideMs: 600,
			flyMs: 520, // grid cell <-> middle of the screen
			fadeMs: 300,
			bob: { amplitude: 16, period: 4 }, // px peak to peak, seconds
			swipePx: 40,
			name: {
				font: '"Times New Roman", Times, Georgia, serif',
				size: 'clamp(1rem, 2.2vw, 1.4rem)',
				letterSpacing: '0.32em',
			},
			// Brand and price under the name, like a character's stats in a game.
			stats: {
				font: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
				size: '0.72rem',
				priceMax: 1000, // the price bar runs 0..priceMax
				segments: 10,
				fillMs: 650, // the bar fills and the number counts up as a character arrives
				track: '#ebe6ef',
			},
		},
		bob: {
			amplitude: [8, 12], // px, peak to peak (±4–6)
			period: [3, 4], // seconds
			wave: 0.18, // seconds of phase per diagonal step, so they bob in a soft wave
			jitter: 0.5, // plus up to this much random phase
		},
		spin: {
			gain: 1.1, // deg/s of spin per px/s of horizontal sweep
			minSpeed: 720, // deg/s: even a slow pass turns the card at least once
			maxSpeed: 1800,
			friction: 1.6, // exponential decay per second
			settleSpeed: 140, // below this, ease to the nearest front-facing angle ahead
			settleMin: 0.35, // seconds
			settleMax: 1.1,
			keyboardSweep: 900, // px/s equivalent for a keyboard or tap spin
		},
	},
	quality: {
		frameBudgetMs: 20, // average frame time above this drops to the low tier
		warmupMs: 300,
		measureMs: 2000,
	},
	// Scene neutrals derived from the site's dark tokens, plus the light color.
	colors: {
		background: '#0b0b0b',
		label: '#eeeeec',
		labelText: '#161616',
		pool: '#ffffff', // neutral white light, so the walls read as white paint rather than beige
	},
	light: {
		color: '#ffffff',
		ambient: 0.5,
		cell: 5, // a point light (candela) over each cell, so walls fall off between cells
		cellHeight: 3.1, // low enough that it doesn't leave a hot spot on the ceiling
		fogNear: 7,
		fogFar: 26, // the far end of the long hall fades toward black
	},
	glideMs: 1000,
	reducedMotionFadeMs: 160,
	turn: {
		speed: 75, // deg/s while an arrow key is held
		rampMs: 150,
		pitchSpeed: 45, // deg/s while up/down is held
		pitchUp: 30, // max degrees above level
		pitchDown: 35, // max degrees below level
		levelMs: 450, // gliding to a new spot eases the view back to level over about this long
	},
	dragThresholdPx: 6,
	maxDpr: 2,
} as const;

export type GalleryConfig = typeof GALLERY;

type DeepPartial<T> = { -readonly [K in keyof T]?: T[K] extends readonly unknown[] ? T[K] : T[K] extends object ? DeepPartial<T[K]> : T[K] };

/**
 * The light theme: a white, modern gallery. Same room, pieces and movement; only surfaces, light
 * and glow change. Applied by applyGalleryVariant('light') before the room is built.
 */
export const GALLERY_LIGHT: DeepPartial<GalleryConfig> = {
	materials: {
		wall: { color: '#bdbdbb', env: 1 },
		floor: { color: '#787773', roughnessMin: 0.3, roughnessMax: 0.45, env: 0.35 }, // pale polished concrete
		ceiling: { color: '#8e8e8c' },
	},
	ao: {
		wallBottom: { size: 0.45, strength: 0.3 },
		wallTop: { size: 0.8, strength: 0.3 },
		corner: { size: 0.6, strength: 0.3 },
		floorEdge: { size: 0.7, strength: 0.35 },
		ceilingEdge: { size: 0.9, strength: 0.25 },
	},
	environment: { intensity: 0.4 },
	toneMappingExposure: 1.25,
	reflection: { strength: 0.35 },
	ceilingDetail: { trackColor: '#2a2a2a' },
	finish: { vignette: 0.16 },
	pool: { intensity: 0.22, hoverIntensity: 0.34, floorIntensity: 0.04 },
	disc: {
		color: '#9E57C2', // the lavender as ink: a deeper shade, so it reads on a pale floor
		blend: 'ink',
		rim: { width: 0.011, intensity: 0.55 }, // ink stacks up darker than light does, so lighter
		arcs: { count: 3, intensity: 0.45, speed: 0.22 },
		sparkles: { tint: 0.85 },
	},
	entry: {
		colors: ['#B16BD1', '#D77FC8', '#8E5BB8'],
		blend: 'source-over',
		core: '#f7eeff',
	},
	colors: { background: '#f2f2f0', label: '#ffffff' },
	light: { ambient: 1.4, cell: 7, fogNear: 9, fogFar: 40 },
};

// The config as written (the dark room), so switching back from light can restore it.
const GALLERY_DARK = structuredClone(GALLERY) as GalleryConfig;

type Plain = Record<string, unknown>;
function merge(target: Plain, patch: Plain) {
	for (const [k, v] of Object.entries(patch)) {
		const t = target[k];
		if (v && typeof v === 'object' && !Array.isArray(v) && t && typeof t === 'object') merge(t as Plain, v as Plain);
		else target[k] = Array.isArray(v) ? [...v] : v;
	}
}

/**
 * Overwrites GALLERY in place, so modules holding references to its sections see the change.
 * Takes effect for whatever is built next: the caller rebuilds the room after switching.
 */
export function applyGalleryVariant(variant: 'dark' | 'light') {
	merge(GALLERY as unknown as Plain, GALLERY_DARK as unknown as Plain);
	if (variant === 'light') merge(GALLERY as unknown as Plain, GALLERY_LIGHT as Plain);
}
