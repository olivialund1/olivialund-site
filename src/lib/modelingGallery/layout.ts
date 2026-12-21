// The gallery's floor plan: an L of square cells. The visitor starts in the hinge, facing up the
// long hall (heading 0, looking down -z); the short wing runs off to the right (+x).
//
//             [0]
//        ┌─────────┐
//   [11] │ hall-1  │ [1]
//   [10] │ hall-2  │ [2]
//    [9] │ hall-3  │ [3]
//        │         └─────────┐   [4] = the wing's top wall, at the inner corner
//    [8] │ hinge      wing   │ [5]
//        └─────────┴─────────┘
//             [7]       [6]
//
// [n] are the wall slots pieces hang in (Piece.slot). Each cell has one standing spot at its center.
import { GALLERY } from './config';

export interface Wall {
	ax: number;
	az: number;
	bx: number;
	bz: number;
	length: number;
	nx: number; // inward unit normal
	nz: number;
	heading: number; // camera heading that faces this wall
	concaveStart: boolean; // an inside corner at a / b (soft shadow there); false at the L's outside corner
	concaveEnd: boolean;
}

export interface Slot {
	x: number; // a point on the wall surface
	z: number;
	heading: number;
	nx: number;
	nz: number;
}

export interface Cell {
	id: string;
	x: number;
	z: number;
}

const S = GALLERY.room.cell;
const N = GALLERY.room.hallCells;
const h = S / 2;
const farZ = -h - N * S;

// Outline, clockwise as drawn above (x right, z down the page).
const outline: [number, number][] = [
	[-h, farZ], // far end, left
	[h, farZ], // far end, right
	[h, -h], // the inner corner of the L
	[h + S, -h], // wing, top right
	[h + S, h], // wing, bottom right
	[-h, h], // hinge, bottom left
];

export const walls: Wall[] = outline.map(([ax, az], i) => {
	const [bx, bz] = outline[(i + 1) % outline.length];
	const [px, pz] = outline[(i + outline.length - 1) % outline.length];
	const [qx, qz] = outline[(i + 2) % outline.length];
	const length = Math.hypot(bx - ax, bz - az);
	const dx = (bx - ax) / length;
	const dz = (bz - az) / length;
	// Turning right (clockwise) at a corner means an inside corner.
	const cross = (ux: number, uz: number, vx: number, vz: number) => ux * vz - uz * vx;
	return {
		ax,
		az,
		bx,
		bz,
		length,
		nx: -dz,
		nz: dx,
		heading: Math.atan2(-dz, dx),
		concaveStart: cross(ax - px, az - pz, dx, dz) > 0,
		concaveEnd: cross(dx, dz, qx - bx, qz - bz) > 0,
	};
});

function slotOn(wallIndex: number, distance: number): Slot {
	const w = walls[wallIndex];
	const t = distance / w.length;
	return { x: w.ax + (w.bx - w.ax) * t, z: w.az + (w.bz - w.az) * t, heading: w.heading, nx: w.nx, nz: w.nz };
}

const hallRun = (wallIndex: number, from: number) => Array.from({ length: N }, (_, k) => slotOn(wallIndex, from + (k + 0.5) * S));

/** Wall slots in the order numbered above. */
export const slots: Slot[] = [
	slotOn(0, h), // far end wall
	...hallRun(1, 0), // right side of the long hall, far to near
	slotOn(2, h), // wing, top wall
	slotOn(3, h), // wing, end wall
	slotOn(4, h), // bottom wall, wing
	slotOn(4, S + h), // bottom wall, hinge
	slotOn(5, h), // left wall, hinge
	...hallRun(5, S), // left side of the long hall, near to far
];

/** One standing spot per cell. */
export const cells: Cell[] = [
	...Array.from({ length: N }, (_, k) => ({ id: `hall-${k + 1}`, x: 0, z: farZ + (k + 0.5) * S })),
	{ id: 'hinge', x: 0, z: 0 },
	{ id: 'wing', x: S, z: 0 },
];

export const bounds = { minX: -h, maxX: h + S, minZ: farZ, maxZ: h };

/** The outline pulled in by `inset` meters (for the ceiling track). */
export function insetOutline(inset: number): [number, number][] {
	return outline.map(([x, z], i) => {
		const incoming = walls[(i + walls.length - 1) % walls.length];
		const outgoing = walls[i];
		return [x + (incoming.nx + outgoing.nx) * inset, z + (incoming.nz + outgoing.nz) * inset];
	});
}
