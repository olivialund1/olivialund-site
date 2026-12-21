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

/** Entry screen copy (placeholder). */
export const intro = {
	title: 'Placeholder Gallery Title',
	line: 'A placeholder line about what this room holds.',
};

// ---- Placeholder content (v1) ----
// Images use `placeholder:<piece>:<page>:<w>x<h>` and are drawn at runtime. Real images go in
// public/gallery/<piece-id>/ and are referenced as "/gallery/<piece-id>/<file>.webp".

const labelBody = (n: number) =>
	`Placeholder label text for piece ${n}. This is where the longer wall text goes: a few sentences ` +
	`about the shoot, the people involved, and what the day was actually like.\n\n` +
	`A second paragraph can add *context* or a **detail** worth lingering on. ` +
	`[Links](https://example.com) work too.`;

const photoPages = (n: number, ratios: string[]) =>
	ratios.map((r, i) => ({
		src: `placeholder:${n}:${i + 1}:${r}`,
		alt: `Placeholder photograph, piece ${n}, page ${i + 1}`,
		caption: i % 3 === 1 ? `Placeholder caption for page ${i + 1}.` : undefined,
		fit: (r === '1x1' && i % 2 === 0 ? 'cover' : 'contain') as 'cover' | 'contain',
	}));

const filler = [
	`Placeholder essay text. The real essay will replace this paragraph. For now it only needs to be long enough to show how a page of text sits in the magazine: the margins, the line length, and the rhythm of the paragraphs as they run down the page.`,
	`Another paragraph of filler. It talks about nothing in particular, which is the point. Some sentences are short. Others wander on a little longer than they need to, the way a first draft does, circling a thought before finally landing on it.`,
	`A third paragraph, with a bit of *emphasis* and a **strong** phrase, so the inline styles get exercised. The page should still feel calm and readable, like the text page of a good magazine rather than a web page.`,
	`> A pulled quote can sit between paragraphs when an essay wants one.`,
	`And a closing paragraph for this page. When pagination becomes automatic in a later version, these manual page breaks go away; for now each page is authored by hand in the data file.`,
];

const essayPages = (count: number) =>
	Array.from({ length: count }, (_, i) =>
		(i === 0 ? filler : [filler[(i + 1) % 5], filler[(i + 2) % 5], filler[(i + 4) % 5]]).join('\n\n'),
	);

export const pieces: Piece[] = [
	{
		id: 'piece-1',
		kind: 'photo',
		slot: 0,
		title: 'Placeholder Title One',
		date: '2019',
		location: 'Placeholder City',
		credits: [
			{ role: 'Photographer', name: 'Placeholder Name' },
			{ role: 'Agency', name: 'Placeholder Agency' },
		],
		labelShort: 'A first test shoot. Placeholder line.',
		labelBody: labelBody(1),
		cover: 'placeholder:1:cover:4x5',
		pages: photoPages(1, ['4x5', '2x3', '4x5', '3x2', '4x5', '2x3']),
	},
	{
		id: 'essay-1',
		kind: 'essay',
		slot: 1,
		title: 'Placeholder Essay One',
		date: '2021',
		labelShort: 'An essay. Placeholder line.',
		labelBody: labelBody(2),
		color: '#7A2E3A',
		essayPages: essayPages(4),
	},
	{
		id: 'piece-2',
		kind: 'photo',
		slot: 2,
		title: 'Placeholder Title Two',
		date: '2020',
		location: 'Placeholder Studio',
		credits: [
			{ role: 'Photographer', name: 'Placeholder Name' },
			{ role: 'Publication', name: 'Placeholder Magazine' },
			{ role: 'Stylist', name: 'Placeholder Name' },
		],
		labelShort: 'An editorial. Placeholder line.',
		labelBody: labelBody(3),
		cover: 'placeholder:3:cover:2x3',
		pages: photoPages(3, ['2x3', '4x5', '1x1', '2x3', '3x4', '4x5', '3x2', '2x3', '4x5', '2x3']),
	},
	{
		id: 'piece-3',
		kind: 'photo',
		slot: 3,
		title: 'Placeholder Title Three',
		date: '2020',
		location: 'Placeholder Beach',
		credits: [
			{ role: 'Photographer', name: 'Placeholder Name' },
			{ role: 'Client', name: 'Placeholder Brand' },
		],
		labelShort: 'A campaign. Placeholder line.',
		labelBody: labelBody(4),
		cover: 'placeholder:4:cover:3x2',
		pages: photoPages(4, ['3x2', '4x5', '2x3', '4x5']),
	},
	{
		id: 'essay-2',
		kind: 'essay',
		slot: 4,
		title: 'Placeholder Essay Two',
		date: '2022',
		labelShort: 'A second essay. Placeholder line.',
		labelBody: labelBody(5),
		color: '#1F5560',
		essayPages: essayPages(6),
	},
	{
		id: 'piece-4',
		kind: 'photo',
		slot: 5,
		title: 'Placeholder Title Four',
		date: '2022',
		location: 'Placeholder Runway',
		credits: [
			{ role: 'Photographer', name: 'Placeholder Name' },
			{ role: 'Designer', name: 'Placeholder House' },
		],
		labelShort: 'A runway season. Placeholder line.',
		labelBody: labelBody(6),
		cover: 'placeholder:6:cover:3x4',
		pages: photoPages(6, ['3x4', '2x3', '2x3', '4x5', '1x1', '2x3', '4x5']),
	},
	{
		id: 'essay-3',
		kind: 'essay',
		slot: 6,
		title: 'Placeholder Essay Three',
		date: '2023',
		labelShort: 'A third essay. Placeholder line.',
		labelBody: labelBody(7),
		color: '#C9A13B',
		essayPages: essayPages(3),
	},
	{
		id: 'piece-5',
		kind: 'photo',
		slot: 7,
		title: 'Placeholder Title Five',
		date: '2024',
		location: 'Placeholder Street',
		credits: [{ role: 'Photographer', name: 'Placeholder Name' }],
		labelShort: 'The last shoot. Placeholder line.',
		labelBody: labelBody(8),
		cover: 'placeholder:8:cover:4x5',
		pages: photoPages(8, ['4x5', '4x5', '2x3', '3x2', '4x5']),
	},
];
