// Placeholder images are drawn on a canvas at runtime, so no image assets are needed until real
// content lands. In the data file they look like `placeholder:<piece>:<page or "cover">:<w>x<h>`;
// any other src is a real path and passes straight through.

export interface PlaceholderInfo {
	piece: number;
	page: string; // a page number or "cover"
	aspect: number; // width / height
	ratio: string; // e.g. "4:5"
}

export function parsePlaceholder(src: string): PlaceholderInfo | null {
	const m = /^placeholder:(\d+):(\w+):(\d+)x(\d+)$/.exec(src);
	if (!m) return null;
	const w = Number(m[3]);
	const h = Number(m[4]);
	return { piece: Number(m[1]), page: m[2], aspect: w / h, ratio: `${w}:${h}` };
}

export function placeholderCanvas(info: PlaceholderInfo, maxDim = 1024): HTMLCanvasElement {
	const w = Math.round(info.aspect >= 1 ? maxDim : maxDim * info.aspect);
	const h = Math.round(info.aspect >= 1 ? maxDim / info.aspect : maxDim);
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const ctx = c.getContext('2d')!;

	// A muted tone per piece so neighbouring frames are easy to tell apart.
	const hue = (info.piece * 47) % 360;
	const bg = ctx.createLinearGradient(0, 0, w, h);
	bg.addColorStop(0, `hsl(${hue} 14% 34%)`);
	bg.addColorStop(1, `hsl(${(hue + 30) % 360} 12% 18%)`);
	ctx.fillStyle = bg;
	ctx.fillRect(0, 0, w, h);

	const unit = Math.min(w, h);
	ctx.strokeStyle = 'rgba(255,255,255,0.35)';
	ctx.lineWidth = Math.max(2, unit * 0.006);
	const inset = unit * 0.05;
	ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);

	ctx.fillStyle = 'rgba(255,255,255,0.88)';
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	const page = info.page === 'cover' ? 'Cover' : `Page ${info.page}`;
	ctx.font = `${Math.round(unit * 0.085)}px "Times New Roman", Times, Georgia, serif`;
	ctx.fillText(`Piece ${info.piece} · ${page}`, w / 2, h / 2);
	ctx.fillStyle = 'rgba(255,255,255,0.55)';
	ctx.font = `italic ${Math.round(unit * 0.045)}px "Times New Roman", Times, Georgia, serif`;
	ctx.fillText(`placeholder · ${info.ratio}`, w / 2, h / 2 + unit * 0.09);
	return c;
}

/** URL for an <img>: a blob URL for placeholders (call the returned revoke when done). */
export async function imageUrl(src: string): Promise<{ url: string; revoke: () => void }> {
	const info = parsePlaceholder(src);
	if (!info) return { url: src, revoke: () => {} };
	const blob = await new Promise<Blob | null>((resolve) => placeholderCanvas(info, 1400).toBlob(resolve, 'image/webp', 0.9));
	if (!blob) return { url: '', revoke: () => {} };
	const url = URL.createObjectURL(blob);
	return { url, revoke: () => URL.revokeObjectURL(url) };
}
