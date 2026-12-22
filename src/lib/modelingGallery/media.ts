// What each media type looks like outside its viewer: what hangs on the wall, and how the list view
// offers it. The viewers themselves are registered in src/components/modelingGalleryMedia/registry.js.
import type { Media } from '../../data/modelingGallery';

/** A framed image, or a frame filled with one exact color. */
export type WallArt = { kind: 'image'; src: string } | { kind: 'color'; color: string };

export function wallArt(media: Media): WallArt {
	switch (media.type) {
		case 'text-magazine':
			return { kind: 'color', color: media.color };
		case 'magazine':
			return { kind: 'image', src: media.wall ?? media.cover };
		case 'character-select':
			return { kind: 'image', src: media.cover };
		case 'photo':
			return { kind: 'image', src: media.src };
	}
}

/**
 * A picture made for the wall, shown even when the frames are plain white: a standalone photo, the
 * character-select cover (the chair), or a magazine's piece cover.
 */
export function hasWallCover(media: Media): boolean {
	return media.type === 'photo' || media.type === 'character-select' || (media.type === 'magazine' && !!media.wall);
}

/** The list view's button for opening a piece. */
export function openLabel(media: Media): string {
	switch (media.type) {
		case 'magazine':
			return 'Open the photographs';
		case 'text-magazine':
			return 'Read the essay';
		case 'character-select':
			return 'Choose a character';
		case 'photo':
			return 'View the photograph';
	}
}
