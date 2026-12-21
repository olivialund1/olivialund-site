<script>
	import { buildEssayPages } from '../../lib/modelingGallery/magazinePages';
	import MagazineBook from './MagazineBook.svelte';

	// media type "text-magazine": the essay, as text pages behind a flat-color cover.
	export let piece;
	export let titleId;
	export let reducedMotion = false;

	let book;
	export function handleKey(e) {
		return book?.handleKey(e) ?? false;
	}
</script>

<MagazineBook bind:this={book} {piece} {titleId} {reducedMotion} buildPages={async () => buildEssayPages(piece)} fitText />
