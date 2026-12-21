<script>
	import { buildPhotoPages } from '../../lib/modelingGallery/magazinePages';
	import MagazineBook from './MagazineBook.svelte';

	// media type "magazine": the photo magazine.
	export let piece;
	export let titleId;
	export let reducedMotion = false;

	let book;
	export function handleKey(e) {
		return book?.handleKey(e) ?? false;
	}
</script>

<MagazineBook bind:this={book} {piece} {titleId} {reducedMotion} buildPages={(revokers) => buildPhotoPages(piece, revokers)} />
