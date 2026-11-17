/** Pure helpers for the block preview: cut a DocModel body down to one block. */
import type { DocBlock, DocInline, DocListItem } from '#lib/model.ts';
import type { IndexedBlock } from '#lib/state/keys.ts';

/** The block itself and all blocks nested under it (children of the block or of its variants). */
export function blockRefs(index: Map<string, IndexedBlock>, ref: string): string[] {
	const out = [ref];
	for (const [key] of index) {
		let cur = index.get(key)?.parent;
		while (cur) {
			if (cur === ref) {
				out.push(key);
				break;
			}
			cur = index.get(cur)?.parent;
		}
	}
	return out;
}

const matches = (src: string | undefined, refs: string[]) =>
	src !== undefined && refs.some((r) => src === r || src.startsWith(r + '.'));

function filterItems(items: DocListItem[], refs: string[]): DocListItem[] {
	return items.flatMap((it): DocListItem[] => {
		if (matches(it.src, refs)) return [it];
		// not itself selected: look for selected descendants in its nested lists
		return it.c.flatMap((b) => (b.t === 'ul' ? filterItems(b.items, refs) : []));
	});
}

function filterBlocks(list: DocBlock[], refs: string[]): DocBlock[] {
	return list.flatMap((b): DocBlock[] => {
		if (b.t === 'p') return matches(b.src, refs) ? [b] : [];
		if (b.t === 'ul') {
			const items = filterItems(b.items, refs);
			return items.length ? [{ t: 'ul', items }] : [];
		}
		return [];
	});
}

/**
 * Parts of `body` that belong to the block `ref` (and its nested blocks), preceded by the headings
 * of its section (and subsection). Empty when the block is not part of the document.
 */
export function filterBody(
	body: DocBlock[],
	index: Map<string, IndexedBlock>,
	ref: string
): DocBlock[] {
	const info = index.get(ref);
	if (!info) return [];
	const refs = blockRefs(index, ref);
	const content = filterBlocks(body, refs);
	if (!content.length) return [];
	const heading = (id: string) => body.find((b) => b.t === 'heading' && b.id === id);
	const heads = [
		heading(info.section),
		info.subsection ? heading(`${info.section}/${info.subsection}`) : undefined
	].filter((h): h is DocBlock => !!h);
	return [...heads, ...content];
}

export const inlineText = (nodes: DocInline[]): string =>
	nodes
		.map((n) => (n.t === 'text' ? n.v : n.t === 'gap' ? `[${n.label}]` : inlineText(n.c)))
		.join('');

/** Plain text of blocks, for the debounced screen reader announcement. */
export function plainText(list: DocBlock[]): string {
	return list
		.map((b) => (b.t === 'ul' ? b.items.map((it) => plainText(it.c)).join(' ') : inlineText(b.c)))
		.join(' ')
		.trim();
}

/** The part of `body` belonging to one section: its heading up to the next section heading. */
export function sectionBody(body: DocBlock[], sectionId: string): DocBlock[] {
	const start = body.findIndex((b) => b.t === 'heading' && b.level === 2 && b.id === sectionId);
	if (start < 0) return [];
	const rest = body.slice(start + 1);
	const end = rest.findIndex((b) => b.t === 'heading' && b.level === 2);
	return [body[start], ...(end < 0 ? rest : rest.slice(0, end))];
}

/** True if a `data-src` value belongs to one of `refs` (the block or anything nested in it). */
export const srcMatches = (src: string | undefined, refs: string[]): boolean => matches(src, refs);
