// All gallery content lives here. Swapping in real content means editing this file
// and adding images under public/gallery/<piece-id>/ (WebP, wall covers ≤1024px).
//
// Coordinates: the room is centered on (0, 0). Heading 0° faces wall slot 0 (down -z);
// headings increase turning left, and slot n's wall is at heading n × 45°.

export type Spot = { id: string; x: number; z: number };

export type Credit = { role: string; name: string };

export type PhotoPage = {
	src: string;
	alt: string; // required
	caption?: string;
	fit?: 'contain' | 'cover';
};

export type Piece = {
	id: string;
	kind: 'photo' | 'essay';
	slot: number; // wall index, 0–7
	title: string;
	date?: string;
	location?: string;
	credits?: Credit[];
	labelShort: string; // one line on the wall plaque
	labelBody?: string; // markdown, shown on the enlarged label card
	// photo
	cover?: string; // shown in the frame on the wall
	pages?: PhotoPage[];
	// essay
	color?: string; // exact hex for the frame fill and cover
	essayPages?: string[]; // markdown, one string per page
};

export const spots: Spot[] = [
	{ id: 'center', x: 0, z: 0 },
	// Four spots near the corners, each close to a pair of walls.
	{ id: 'near-0-1', x: -1.22, z: -2.96 },
	{ id: 'near-2-3', x: -2.96, z: 1.22 },
	{ id: 'near-4-5', x: 1.22, z: 2.96 },
	{ id: 'near-6-7', x: 2.96, z: -1.22 },
];

export const startSpotId = 'center';
export const startHeading = 0; // degrees

export const pieces: Piece[] = [];
