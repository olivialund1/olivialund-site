// Builds the page elements for the photo and essay magazines. Pages are plain DOM so page-flip can
// own them; the magazine component styles them with :global rules under its root.
import type { Piece } from '../../data/modelingGallery';
import { renderMarkdown } from './markdown';
import { imageUrl } from './placeholders';

export interface MagazinePage {
	el: HTMLElement; // a template; mount clones of it
	label: string; // "Cover", "3", "Back cover"
}

function make(tag: string, className: string, text?: string): HTMLElement {
	const el = document.createElement(tag);
	el.className = className;
	if (text) el.textContent = text;
	return el;
}

/**
 * A page and the inner box that lays out its content. page-flip sets `display` on the page itself
 * while it's showing, so the layout lives one level down.
 */
function page(className: string, hard: boolean): { el: HTMLElement; inner: HTMLElement } {
	const el = make('div', 'mg-page');
	el.dataset.density = hard ? 'hard' : 'soft';
	const inner = make('div', `mg-inner ${className}`);
	el.append(inner);
	return { el, inner };
}

/** Dark or light ink, whichever reads better on `hex`. */
function inkOn(hex: string): string {
	const n = parseInt(hex.replace('#', ''), 16);
	const lin = (c: number) => {
		const s = c / 255;
		return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	};
	const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
	return L > 0.3 ? '#111111' : '#FAFAF8';
}

function coverTitle(piece: Piece): HTMLElement {
	const box = make('div', 'mg-cover-title');
	box.append(make('h3', '', piece.title));
	const meta = [piece.date, piece.location].filter(Boolean).join(' · ');
	if (meta) box.append(make('p', '', meta));
	return box;
}

function folio(n: number): HTMLElement {
	return make('div', 'mg-folio', String(n));
}

/** Pads the interior to an even count, so spreads line up and the back cover stands alone. */
function withBackCover(interior: MagazinePage[], back: HTMLElement, blankClass: string): MagazinePage[] {
	const pages = [...interior];
	if (pages.length % 2 === 1) pages.push({ el: page(blankClass, false).el, label: String(pages.length + 1) });
	pages.push({ el: back, label: 'Back cover' });
	return pages;
}

/** Photo magazine: cover photo with title, then one photo per page. Images load now, not before. */
export async function buildPhotoPages(piece: Piece, revokers: (() => void)[]): Promise<MagazinePage[]> {
	if (piece.media.type !== 'magazine') return [];
	const media = piece.media;
	const sources = [media.cover, ...media.pages.map((p) => p.src)];
	const urls = await Promise.all(
		sources.map(async (src) => {
			const { url, revoke } = await imageUrl(src);
			revokers.push(revoke);
			return url;
		}),
	);

	const cover = page('mg-cover mg-photo-cover', true);
	const coverImg = make('img', 'mg-cover-img') as HTMLImageElement;
	coverImg.src = urls[0];
	coverImg.alt = '';
	cover.inner.append(coverImg);
	if (media.coverTitle !== false) cover.inner.append(coverTitle(piece));

	const interior = media.pages.map((p, i) => {
		const kind = p.bleed ? ' mg-bleed' : p.framed ? ' mg-framed' : '';
		const { el, inner } = page(`mg-paper mg-photo${p.fit === 'cover' ? ' mg-fit-cover' : ''}${kind}`, false);
		const figure = make('figure', 'mg-figure');
		const box = make('div', 'mg-imgbox');
		const img = make('img', '') as HTMLImageElement;
		img.src = urls[i + 1];
		img.alt = p.alt;
		img.decoding = 'async';
		box.append(img);
		figure.append(box);
		if (p.caption) figure.append(make('figcaption', 'mg-caption', p.caption));
		inner.append(figure);
		if (!p.bleed && !p.framed) inner.append(folio(i + 1));
		return { el, label: String(i + 1) };
	});

	const back = page('mg-cover mg-photo-back', true);
	back.inner.append(make('p', 'mg-colophon', [piece.title, piece.date].filter(Boolean).join(' · ')));
	return [{ el: cover.el, label: 'Cover' }, ...withBackCover(interior, back.el, 'mg-paper')];
}

/** Essay magazine: flat-color cover with the title, then text pages as authored. */
export function buildEssayPages(piece: Piece): MagazinePage[] {
	if (piece.media.type !== 'text-magazine') return [];
	const color = piece.media.color;
	const ink = inkOn(color);

	const cover = page('mg-cover mg-essay-cover', true);
	cover.inner.style.background = color;
	cover.inner.style.color = ink;
	cover.inner.append(coverTitle(piece));

	const interior = piece.media.pages.map((md, i) => {
		const { el, inner } = page(`mg-paper mg-text${i === 0 ? ' mg-first' : ''}`, false);
		const body = make('div', 'mg-body');
		body.innerHTML = renderMarkdown(md);
		inner.append(make('div', 'mg-head', piece.title), body, folio(i + 1));
		return { el, label: String(i + 1) };
	});

	const back = page('mg-cover mg-essay-back', true);
	back.inner.style.background = color;
	return [{ el: cover.el, label: 'Cover' }, ...withBackCover(interior, back.el, 'mg-paper mg-text')];
}

/**
 * The largest font size (shared by all pages) at which every authored essay page fits its page.
 * Measures clones in a hidden probe inside `host`, so the magazine's styles apply.
 */
export function fitEssayFont(host: HTMLElement, pages: MagazinePage[], pageW: number, pageH: number): number {
	const probe = make('div', 'mg-probe');
	probe.style.cssText = `position:absolute;left:-100000px;top:0;width:${pageW}px;height:${pageH}px;visibility:hidden;`;
	host.append(probe);
	const max = Math.min(21, Math.max(13, pageW / 26));
	const min = 11;
	let size = max;
	for (const p of pages) {
		const body = p.el.querySelector('.mg-body');
		if (!body || !body.textContent?.trim()) continue;
		const clone = p.el.cloneNode(true) as HTMLElement;
		clone.style.width = `${pageW}px`;
		clone.style.height = `${pageH}px`;
		probe.replaceChildren(clone);
		const b = clone.querySelector('.mg-body') as HTMLElement;
		const overflows = () => b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1;
		probe.style.setProperty('--mg-font', `${size}px`);
		while (size > min && overflows()) {
			size -= 0.5;
			probe.style.setProperty('--mg-font', `${size}px`);
		}
	}
	probe.remove();
	return size;
}
