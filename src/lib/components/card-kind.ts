import { isChoice, type Block } from '#lib/schema/content.ts';

export type CardKind = 'fixed' | 'toggle' | 'choice-one' | 'choice-many' | 'list';

/**
 * Which card renders a block (also its CSS class): text blocks → fixed (required) / toggle;
 * choice blocks → option cards, or a compact checkbox list when options have no labels or
 * own entries are allowed.
 */
export function cardKind(block: Block): CardKind {
	if (!isChoice(block)) return block.required ? 'fixed' : 'toggle';
	const compactList =
		block.choose === 'many' &&
		(block.allowCustom !== undefined || block.options.every((o) => o.label === undefined));
	return compactList ? 'list' : `choice-${block.choose}`;
}
