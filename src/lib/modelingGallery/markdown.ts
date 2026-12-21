// A deliberately tiny markdown renderer for label and essay text: paragraphs, ## / ### headings,
// > quotes, **strong**, *em*, [links](url) and single line breaks. Everything is HTML-escaped
// first, and links only allow http(s), mailto, and site-relative URLs.

const escapeHtml = (s: string) =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(text: string): string {
	return escapeHtml(text)
		.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, href: string) => {
			if (!/^(https?:|mailto:|\/|#)/.test(href)) return label;
			const external = /^https?:/.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
			return `<a href="${href}"${external}>${label}</a>`;
		})
		.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
		.replace(/\*([^*]+)\*/g, '<em>$1</em>')
		.replace(/\n/g, '<br>');
}

export function renderMarkdown(source: string): string {
	return source
		.trim()
		.split(/\n\s*\n/)
		.map((block) => {
			if (block.startsWith('### ')) return `<h4>${inline(block.slice(4))}</h4>`;
			if (block.startsWith('## ')) return `<h3>${inline(block.slice(3))}</h3>`;
			if (block.startsWith('>')) return `<blockquote>${inline(block.replace(/^>\s?/gm, ''))}</blockquote>`;
			return `<p>${inline(block)}</p>`;
		})
		.join('\n');
}
