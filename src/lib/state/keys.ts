/**
 * Key helpers and a lookup index over the content config (UI side).
 * Key formats follow src/lib/schema/state.ts.
 */
import { walkBlocks } from '#lib/engine/compile.ts';
import type { Block, ContentConfig } from '#lib/schema/content.ts';
import type { RichText, RtInline } from '#lib/model.ts';

export const blockKey = (section: string, block: string) => `${section}.${block}`;
export const variantKey = (section: string, block: string, variant: string) =>
	`${section}.${block}.${variant}`;
/** owner = "section.block" or "section.block.variant" */
export const inputKey = (owner: string, input: string) => `${owner}.${input}`;

/** DOM ids used as scroll / gap-link targets. */
export const anchor = {
	block: (ref: string) => `b-${ref}`,
	field: (owner: string, input: string) => `f-${owner}.${input}`,
	variable: (id: string) => `var-${id}`
};

export interface IndexedBlock {
	section: string;
	subsection: string | null;
	block: Block;
	/** parent block key, or null for top-level blocks */
	parent: string | null;
	/** variant id when the block is a child of a variant */
	parentVariant: string | null;
}

/** "section.block" → block info, for every block incl. nested children. */
export function indexBlocks(config: ContentConfig): Map<string, IndexedBlock> {
	const map = new Map<string, IndexedBlock>();
	for (const s of config.sections) {
		for (const { block, parent, subsection } of walkBlocks(s)) {
			let parentKey: string | null = null;
			let parentVariant: string | null = null;
			if (parent) {
				const [b, v] = parent.split('.');
				parentKey = blockKey(s.id, b);
				parentVariant = v ?? null;
			}
			map.set(blockKey(s.id, block.id), {
				section: s.id,
				subsection,
				block,
				parent: parentKey,
				parentVariant
			});
		}
	}
	return map;
}

function hasToken(nodes: RtInline[], t: RtInline['t']): boolean {
	return nodes.some(
		(n) => n.t === t || ((n.t === 'bold' || n.t === 'italic' || n.t === 'link') && hasToken(n.c, t))
	);
}

/** true if a RichText contains a token of the given kind anywhere. */
export function richHas(rich: RichText | undefined, t: RtInline['t']): boolean {
	if (!rich) return false;
	return rich.some((b) => (b.t === 'p' ? hasToken(b.c, t) : b.items.some((i) => hasToken(i, t))));
}

/** ISO yyyy-mm-dd → dd.mm.yyyy (input that isn't ISO is returned unchanged). */
export function displayDate(iso: string): string {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
	return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
}

/** Local date as ISO yyyy-mm-dd. */
export function todayIso(d = new Date()): string {
	const p = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
