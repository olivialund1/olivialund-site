// One viewer per media type (Piece.media.type). Adding a type means adding its component here; the
// overlay shell (ModelingGalleryMediaOverlay.svelte) handles everything around it.
//
// A viewer gets { piece, titleId, reducedMotion, onClose } as props, must render an element with
// id={titleId} that names the dialog, and may export handleKey(e), returning true for keys it used
// (arrows, or Esc to step back a level before the shell closes).
//
// variant: 'stage' (dark, dimmed backdrop; click outside to close) or 'screen' (fills the viewport).

export const viewers = {
	magazine: { variant: 'stage', load: () => import('./MagazineViewer.svelte') },
	'text-magazine': { variant: 'stage', load: () => import('./TextMagazineViewer.svelte') },
	'character-select': { variant: 'screen', load: () => import('./CharacterSelectViewer.svelte') },
};
