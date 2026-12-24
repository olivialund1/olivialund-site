// All gallery content lives here. Swapping in real content means editing this file
// and adding images under public/gallery/<piece-id>/ (WebP, wall covers ≤1024px).
//
// The room is an L (see src/lib/modelingGallery/layout.ts). Each piece hangs in a wall slot:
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
// The visitor starts in the hinge, facing up the long hall toward slot 0. Headings are in degrees:
// 0 looks up the hall, and headings increase turning left.

import { cells } from '../lib/modelingGallery/layout';

export type Spot = { id: string; x: number; z: number };

export type Credit = { role: string; name: string };

export type PhotoPage = {
	src: string;
	alt: string; // required
	caption?: string;
	fit?: 'contain' | 'cover';
	/** A scanned magazine page: fills the page edge to edge, with no margin or added folio. */
	bleed?: boolean;
	/** The whole photo inset on white paper, with an even margin and no folio. */
	framed?: boolean;
};

/** A full-body cut-out (transparent background) for the character-select piece. */
export type Character = {
	id: string;
	name: string;
	src: string; // grid-size image
	srcLarge?: string; // for the detail view
	alt: string;
	brand?: string;
	/** Shown as a game stat out of GALLERY.characterSelect.stats.priceMax; null = unknown ("???"). */
	price?: number | null;
	excluded?: boolean; // kept in the data but not shown
};

// How a piece opens. Each type has its own viewer (src/components/modelingGalleryMedia/registry.js).
export type MagazineMedia = {
	type: 'magazine';
	cover: string; // the magazine's front cover (and, without `wall`, the frame on the wall)
	/** The piece cover: the picture in the frame on the wall, on white. */
	wall?: string;
	/** false: the cover image carries its own title, so none is laid over it. */
	coverTitle?: boolean;
	pages: PhotoPage[];
};
export type TextMagazineMedia = {
	type: 'text-magazine';
	color: string; // exact hex for the frame fill and cover
	pages: string[]; // markdown, one string per page
};
export type CharacterSelectMedia = {
	type: 'character-select';
	cover: string;
	columns: number;
	rows: number;
	backFinish: 'silver' | 'iridescent';
	detailView?: boolean;
	characters: Character[];
};
/** One standalone photograph: it hangs in the frame and opens on its own. */
export type PhotoMedia = {
	type: 'photo';
	src: string;
	alt: string;
};
export type Media = MagazineMedia | TextMagazineMedia | CharacterSelectMedia | PhotoMedia;

export type Piece = {
	id: string;
	slot: number; // wall slot, 0–11 (see the map above)
	title: string;
	date?: string;
	location?: string;
	credits?: Credit[];
	labelShort: string; // one line on the wall plaque
	labelBody?: string; // markdown, shown on the enlarged label card
	media: Media;
};

/** One standing spot in the middle of each cell: hall-1 (far end) to hall-3, hinge, wing. */
export const spots: Spot[] = cells.map((c) => ({ id: c.id, x: c.x, z: c.z }));

export const startSpotId = 'hinge';
export const startHeading = 0; // degrees: facing up the long hall

/** Entry screen copy. */
export const intro = {
	title: 'Book',
	line: 'A Digital Walkthrough',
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

// The character-select cut-outs, converted by scripts/characters.mjs into
// public/gallery/characters/characters/. Names and alt text are placeholders until the real ones
// are chosen; `i` isn't full-length, so it stays in the data but isn't shown.
const characterLetters = [
	'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q',
	'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
	'aa', 'ab', 'ac', 'ad', 'ae', 'af', 'ag', 'ah',
	'ba', 'bb', 'bc', 'bd', 'be',
];
// Name, brand and price per look, from projects/model-gallery/cyc/cyc_keys.xlsx.
// `i` isn't in the sheet (she's excluded). A null price shows as unknown.
const characterStats: Record<string, [name: string, brand: string, price: number | null]> = {
	a: ['Mule', 'AVAVAV', null],
	aa: ['Peony', 'AVAVAV', 400],
	ab: ['Amazing', 'AVAVAV', 260],
	ac: ['Mini', 'AVAVAV', 200],
	ad: ['Barbara', 'AVAVAV', 895],
	ae: ['Attica', 'Our Legacy', 405],
	af: ['Pearl', 'Our Legacy', 383],
	ag: ['Navy', 'Our Legacy', 415],
	ah: ['Legacy', 'Our Legacy', 266],
	b: ['Postre', 'Paloma Wool', 115],
	c: ['Vito', 'Paloma Wool', 161],
	d: ['Folch', 'Paloma Wool', 190],
	e: ['Dreamy', 'Paloma Wool', 98],
	f: ['Ecru', 'Paloma Wool', 154],
	g: ['Floe', 'Paloma Wool', 98],
	h: ['Coco', 'Paloma Wool', 138],
	j: ['Carli', 'Paloma Wool', 138],
	k: ['Snow', 'Paloma Wool', 276],
	l: ['Tishasu', 'Paloma Wool', 214],
	m: ['Denys', 'Paloma Wool', 195],
	n: ['Max', 'Paloma Wool', 108],
	o: ['Yausi', 'Paloma Wool', 218],
	p: ['Tubey', 'AVAVAV', 490],
	q: ['Baby', 'AVAVAV', 600],
	r: ['Pinstripe', 'AVAVAV', 450],
	s: ['Dusk', 'AVAVAV', 460],
	t: ['Gold Digger', 'AVAVAV', 375],
	u: ['Filthy', 'AVAVAV', 200],
	v: ['Black', 'AVAVAV', 215],
	w: ['Martha', 'AVAVAV', 330],
	x: ['Stone', 'AVAVAV', 315],
	y: ['Ebony', 'AVAVAV', 375],
	z: ['Pink', 'AVAVAV', 215],
	// Over the bar's 1000 maximum: the bar fills, the number shows the real price.
	ba: ['Chiffon', 'Paula Canovas Del Vas', 1075],
	bb: ['Castana', 'Paula Canovas Del Vas', 695],
	bc: ['Nero', 'Blumarine', 1340],
	bd: ['Jasmine', 'Blumarine', 555],
	be: ['Rose', 'Blumarine', 1545],
};

const characters: Character[] = characterLetters.map((letters) => {
	const [name, brand, price] = characterStats[letters] ?? [letters.toUpperCase(), undefined, null];
	return {
		id: letters,
		name,
		brand,
		price,
		src: `/gallery/characters/characters/${letters}.webp`,
		srcLarge: `/gallery/characters/characters/${letters}@large.webp`,
		alt: brand ? `${name}: full-length fashion photograph, wearing ${brand}` : `Full-length fashion photograph, look ${name}`,
		...(letters === 'i' ? { excluded: true } : {}),
	};
});

/** Real magazine pages: full-bleed scans in public/gallery/<piece>/<name>.webp. */
const magazinePages = (piece: string, list: [string, string][]): PhotoPage[] =>
	list.map(([name, alt]) => ({ src: `/gallery/${piece}/${name}.webp`, alt, fit: 'cover', bleed: true }));

const credits = (...pairs: [string, string][]) => pairs.map(([role, name]) => ({ role, name }));

// Ordered by slot; "Piece N" on the placeholder images is slot + 1.
export const pieces: Piece[] = [
	{
		id: 'adam-1',
		slot: 0,
		title: 'Modern Renaissance',
		date: 'February 2021',
		credits: credits(['Photographer', 'Adam Mayer'], ['Makeup & hair', 'Celena San Juan'], ['Magazine', 'Marie Claire Ukraine']),
		labelShort: 'This is the first editorial I ever booked, and remains one of my most cherished experiences from modeling.',
		labelBody:
			'This is the first editorial I ever booked, and remains one of my most cherished experiences from modeling. I remember riding to Chicago with my dad (as I didn’t have my license yet) buzzing with excitement, but also nervous about how the shoot would go. Fortunately the team was nothing short of amazing and comforting, and the toughest challenge I faced was waiting for the photos to be released. These are the first photos I ever posted online, and until that point I had kept modeling a secret from most of my friends.',
		media: {
			type: 'magazine',
			cover: '/gallery/adam-1/cover.webp', // magazine_cover: the masthead page
			coverTitle: false,
			wall: '/gallery/adam-1/wall.webp',
			// Spreads: cupid | plain, gold (framed in white) | flowers, close | pearls, far | cover.
			pages: [
				...magazinePages('adam-1', [
					['01-cupid', 'Opening page: a heart and cupid drawn on the cheek, red lips, a strand of hair across the face, with the headline “Modern Renaissance”'],
					['02-plain', 'Beauty close-up: cheek resting on a hand, flushed cheeks and coral lips'],
				]),
				{ src: '/gallery/adam-1/03-gold.webp', alt: 'Beauty portrait: a hand at the cheek, looking off to the side', framed: true },
				...magazinePages('adam-1', [
					['04-flowers', 'Beauty portrait: pink flower decals beside the eye, hair blowing back'],
					['05-close', 'Extreme close-up: gold brows, pink metallic eyeshadow and glossy lips'],
					['06-pearls', 'Portrait: pearls and white flower clips threaded through long straight hair'],
					['07-far', 'Portrait: chin on hands, gold brows and pink eyeshadow'],
				]),
				{ src: '/gallery/adam-1/08-cover.webp', alt: 'Marie Claire Ukraine cover: head resting on folded arms, flushed cheeks and coral lips', bleed: true },
			],
		},
	},
	{
		id: 'characters',
		slot: 1,
		title: 'Choose Your Character',
		labelShort: 'Inspired by the character selection screen of a video game.',
		labelBody:
			'Inspired by the character selection screen of a video game, this piece shares some of my favorite ecomm looks I’ve shot for [SVRN](https://svrn.com). Never a dull moment (or outfit) with the team, and lots of gratitude to the beloved [Ciana](https://www.instagram.com/cianamai/) for bringing me back so many times.',
		media: {
			type: 'character-select',
			cover: '/gallery/characters/cover.webp',
			columns: 13, // landscape (38 looks, one empty cell); phones get the transpose (3 wide, scrolling)
			rows: 3,
			backFinish: 'iridescent',
			detailView: true,
			characters,
		},
	},
	{
		id: 'essay-1',
		slot: 2,
		title: 'Placeholder Essay One',
		date: '2020',
		labelShort: 'An essay. Placeholder line.',
		labelBody: labelBody(3),
		media: {
			type: 'text-magazine',
			color: '#7A2E3A',
			pages: essayPages(4),
		},
	},
	{
		id: 'piece-5',
		slot: 3,
		title: 'Placeholder Title Five',
		date: '2022',
		location: 'Placeholder Street',
		credits: credits(['Photographer', 'Placeholder Name']),
		labelShort: 'A street-cast shoot. Placeholder line.',
		labelBody: labelBody(7),
		media: {
			type: 'magazine',
			cover: 'placeholder:7:cover:4x5',
			pages: photoPages(7, ['4x5', '4x5', '2x3', '3x2', '4x5']),
		},
	},
	{
		id: 'global',
		slot: 4,
		title: 'Global', // working title
		labelShort: 'Label text to come.',
		media: {
			type: 'photo',
			src: '/gallery/global/photo.webp',
			alt: 'Motion-blurred photograph at night: running through city lights under a clear umbrella, in a striped sweater, pink trousers and white sneakers',
		},
	},
	{
		id: 'essay-2',
		slot: 5,
		title: 'Placeholder Essay Two',
		date: '2021',
		labelShort: 'A second essay. Placeholder line.',
		labelBody: labelBody(6),
		media: {
			type: 'text-magazine',
			color: '#1F5560',
			pages: essayPages(6),
		},
	},
	{
		id: 'adam-2',
		slot: 6,
		title: 'A Dose of Glamour', // the story's headline, “Μια δόση γκλαμουρ”
		date: 'November 2024',
		credits: credits(['Photographer', 'Adam Mayer'], ['Styling', 'Adam Mayer & Alisa Radoi'], ['Magazine', 'InStyle Greece']),
		labelShort: 'It might not be obvious but this shoot was done downtown Chicago when it was 20°F outside.',
		labelBody:
			'It might not be obvious but this shoot was done downtown Chicago when it was 20°F outside. What’s also missing is the puffer I’d throw on between every shot, and the onlookers strolling along the riverwalk trying to mind their business but staring nonetheless.',
		media: {
			type: 'magazine',
			cover: '/gallery/adam-2/cover.webp',
			// No wall cover yet (the marie claire logo in adam2/piece_cover.png is the wrong one), so
			// its frame shows a plain white picture. Add `wall: '/gallery/adam-2/wall.webp'` with the new one.
			// Two-page scans split into pages: diesel, chair, river, bench.
			pages: magazinePages('adam-2', [
				['01-diesel-left', 'Opening page: a sculpted purple metallic strapless dress against red, with the headline “Μια δόση γκλαμουρ”'],
				['02-diesel-right', 'Close-up: blue cat-eye sunglasses and a white knit top with a Diesel logo, against red'],
				['03-chair-left', 'A black velvet tuxedo jacket with white lapels and white tights, seated on a white chair'],
				['04-chair-right', 'A cropped black top with a jewelled collar, black trousers and a quilted bag, by a river railing'],
				['05-river-left', 'A pink satin corset dress and black choker against a concrete wall'],
				['06-river-right', 'A red dress and red tights, one arm raised, under a steel bridge'],
				['07-bench-left', 'A pink tweed jacket and skirt over a black bra top, seated on a bench'],
				['08-bench-right', 'A black strapless dress with pink feather sleeves and a sheer train, with patterned tights'],
			]),
		},
	},
	{
		id: 'piece-6',
		slot: 7,
		title: 'Placeholder Title Six',
		date: '2022',
		location: 'Placeholder Desert',
		credits: credits(['Photographer', 'Placeholder Name'], ['Stylist', 'Placeholder Name']),
		labelShort: 'A lookbook. Placeholder line.',
		labelBody: labelBody(8),
		media: {
			type: 'magazine',
			cover: 'placeholder:8:cover:2x3',
			pages: photoPages(8, ['2x3', '2x3', '4x5', '3x2', '2x3', '4x5', '2x3', '4x5']),
		},
	},
	{
		id: 'mc-2',
		slot: 8,
		title: 'Time Pass By',
		date: 'July 2023',
		credits: credits(['Photographer', 'Carlos Ruizc'], ['Styling', 'Sergio Valenzuela'], ['Magazine', 'Marie Claire Mexico']),
		labelShort: 'June 2023 I went to go ‘on stay’ in Mexico City, which is something a model often does to build experience and develop her portfolio.',
		labelBody:
			'June 2023 I went to go ‘on stay’ in Mexico City, which is something a model often does to build experience and develop her portfolio. It was also my first time leaving the country. Probably one of the hardest but best things I’ve ever done. My first week I booked a runway show, in exchange landing this editorial.',
		media: {
			type: 'magazine',
			cover: '/gallery/mc-2/cover.webp', // magazine_cover: the masthead page
			coverTitle: false,
			wall: '/gallery/mc-2/wall.webp',
			// Two-page scans split into pages, in the order given: face, bw, wind, boob.
			pages: magazinePages('mc-2', [
				['01-face-left', 'Arms folded over the head, a gold chain bracelet on the wrist, in a white top'],
				['02-face-right', 'An oversized pale blue jacket held across the chest, over a satin skirt'],
				['03-bw-left', 'Opening page: a black backless dress and long black gloves, with the headline “Time Pass By”'],
				['04-bw-right', 'Seated in a pale blue satin dress, long hair loose, a watch on the wrist'],
				['05-wind-left', 'Close portrait with long red hair across the shoulders, watches stacked on the wrist'],
				['06-wind-right', 'Black and white: a patterned suit in profile against a white backdrop'],
				['07-boob-left', 'The pale blue jacket held across the chest, a watch on the wrist'],
				['08-boob-right', 'Looking back over the shoulder in black, two watches on the arm'],
			]),
		},
	},
	{
		id: 'piece-7',
		slot: 9,
		title: 'Placeholder Title Seven',
		date: '2023',
		location: 'Placeholder Hotel',
		credits: credits(['Photographer', 'Placeholder Name'], ['Publication', 'Placeholder Magazine']),
		labelShort: 'A cover shoot. Placeholder line.',
		labelBody: labelBody(10),
		media: {
			type: 'magazine',
			cover: 'placeholder:10:cover:4x5',
			pages: photoPages(10, ['4x5', '2x3', '4x5', '4x5']),
		},
	},
	{
		id: 'piece-8',
		slot: 10,
		title: 'Placeholder Title Eight',
		date: '2024',
		location: 'Placeholder Garden',
		credits: credits(['Photographer', 'Placeholder Name']),
		labelShort: 'The last shoot. Placeholder line.',
		labelBody: labelBody(11),
		media: {
			type: 'magazine',
			cover: 'placeholder:11:cover:3x4',
			pages: photoPages(11, ['3x4', '4x5', '2x3', '1x1', '2x3', '4x5']),
		},
	},
	{
		id: 'essay-4',
		slot: 11,
		title: 'Placeholder Essay Four',
		date: '2024',
		labelShort: 'A closing essay. Placeholder line.',
		labelBody: labelBody(12),
		media: {
			type: 'text-magazine',
			color: '#3B3270',
			pages: essayPages(5),
		},
	},
];
