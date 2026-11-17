/**
 * CONTRACT — compiled content (build time). Owner: supervisor; Stream A wires it into the Vite plugin.
 *
 * The Vite plugin parses content/<locale>.yaml, validates it, and emits a CompiledContent JSON module.
 * Every text in the config is pre-tokenized into RichText and stored in `rich` under a key:
 *
 *   "<section>.<block>"                 block text (fixed/toggle/list lead)
 *   "<section>.<block>.<variant>"       variant text
 *   "<section>.<block>.<item>"          list item text
 *   "<section>#intro"                   section intro
 *   "<section>/<subsection>#intro"      subsection intro
 *   "meta#documentTitle" | "meta#disclaimer" | "meta#footerNote" | "ui#intro"
 *
 * Child blocks use the same scheme: their ids are unique per section, so "<section>.<childId>".
 */
import type { ContentConfig, Block, Section } from '#lib/schema/content.ts';
import type { RichText } from '#lib/model.ts';
import { tokenize } from './tokenize.ts';

export interface CompiledContent {
	config: ContentConfig;
	rich: Record<string, RichText>;
}

export const richKey = {
	block: (section: string, block: string) => `${section}.${block}`,
	variant: (section: string, block: string, variant: string) => `${section}.${block}.${variant}`,
	item: (section: string, block: string, item: string) => `${section}.${block}.${item}`,
	sectionIntro: (section: string) => `${section}#intro`,
	subsectionIntro: (section: string, sub: string) => `${section}/${sub}#intro`
};

/** Walks every block of a section, including subsections and nested children (of blocks and variants). */
export function* walkBlocks(
	section: Section
): Generator<{ block: Block; parent: string | null; subsection: string | null }> {
	function* rec(
		blocks: Block[],
		parent: string | null,
		subsection: string | null
	): Generator<{ block: Block; parent: string | null; subsection: string | null }> {
		for (const block of blocks) {
			yield { block, parent, subsection };
			if (block.children) yield* rec(block.children, block.id, subsection);
			for (const v of block.variants ?? [])
				if (v.children) yield* rec(v.children, `${block.id}.${v.id}`, subsection);
		}
	}
	yield* rec(section.blocks ?? [], null, null);
	for (const sub of section.subsections ?? []) yield* rec(sub.blocks, null, sub.id);
}

/** Throws TokenizeError on the first bad text. Assumes config already passed ContentConfigSchema. */
export function compileContent(config: ContentConfig): CompiledContent {
	const rich: Record<string, RichText> = {};
	const add = (key: string, text: string | undefined) => {
		if (text !== undefined) rich[key] = tokenize(text, key);
	};
	add('meta#documentTitle', config.meta.documentTitle);
	add('meta#disclaimer', config.meta.disclaimer);
	add('meta#footerNote', config.meta.footerNote);
	add('ui#intro', config.ui.intro);
	for (const s of config.sections) {
		add(richKey.sectionIntro(s.id), s.intro);
		for (const sub of s.subsections ?? []) add(richKey.subsectionIntro(s.id, sub.id), sub.intro);
		for (const { block } of walkBlocks(s)) {
			add(richKey.block(s.id, block.id), block.text);
			for (const v of block.variants ?? []) add(richKey.variant(s.id, block.id, v.id), v.text);
			for (const it of block.items ?? []) add(richKey.item(s.id, block.id, it.id), it.text);
		}
	}
	return { config, rich };
}
