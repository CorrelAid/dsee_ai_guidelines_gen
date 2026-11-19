/**
 * CONTRACT — compiled content (build time). The Vite plugin loads content/<locale>/, validates it,
 * and emits a CompiledContent JSON module.
 *
 * Every text in the config is pre-tokenized into RichText and stored in `rich` under a key:
 *
 *   "<section>.<block>"                 block text (text block, or lead text of a choice block)
 *   "<section>.<block>.<option>"        option text
 *   "<section>#intro"                   section intro
 *   "<section>/<subsection>#intro"      subsection intro
 *   "meta#documentTitle" | "meta#disclaimer" | "meta#footerNote" | "ui#intro"
 *
 * Child blocks use the same scheme: their ids are unique per section, so "<section>.<childId>".
 *
 * `conditions` holds each block's condition as one JSON Logic rule (onlyIf / hiddenIf / when combined),
 * keyed by "<section>.<block>", plus the shorthand refs so the form can explain why a block is off.
 */
import {
	isChoice,
	type Block,
	type ContentConfig,
	type JsonLogic,
	type Section
} from '#lib/schema/content.ts';
import type { RichText } from '#lib/model.ts';
import type { Changelog } from '#lib/schema/changelog.ts';
import { tokenize } from './tokenize.ts';
import { variablePlaceholders } from './placeholders.ts';

export interface CompiledCondition {
	/** combined JSON Logic rule */
	logic: JsonLogic;
	/** refs from `onlyIf` (all must be selected) */
	onlyIf: string[];
	/** refs from `hiddenIf` (none may be selected) */
	hiddenIf: string[];
	/** true if a full `when` rule is part of the condition */
	custom: boolean;
}

export interface CompiledContent {
	config: ContentConfig;
	rich: Record<string, RichText>;
	conditions: Record<string, CompiledCondition>;
	/** content/changelog.yaml, newest first (absent for content without one, e.g. test configs) */
	changelog?: Changelog;
}

export const richKey = {
	block: (section: string, block: string) => `${section}.${block}`,
	option: (section: string, block: string, option: string) => `${section}.${block}.${option}`,
	sectionIntro: (section: string) => `${section}#intro`,
	subsectionIntro: (section: string, sub: string) => `${section}/${sub}#intro`
};

export interface WalkedBlock {
	block: Block;
	/** null = top level; "block" for a child of a block; "block.option" for a child of an option */
	parent: string | null;
	subsection: string | null;
}

/** Walks every block of a section, including subsections and nested children (of blocks and options). */
export function* walkBlocks(section: Section): Generator<WalkedBlock> {
	function* rec(
		blocks: Block[],
		parent: string | null,
		subsection: string | null
	): Generator<WalkedBlock> {
		for (const block of blocks) {
			yield { block, parent, subsection };
			if (block.children) yield* rec(block.children, block.id, subsection);
			if (isChoice(block))
				for (const o of block.options)
					if (o.children) yield* rec(o.children, `${block.id}.${o.id}`, subsection);
		}
	}
	yield* rec(section.blocks ?? [], null, null);
	for (const sub of section.subsections ?? []) yield* rec(sub.blocks, null, sub.id);
}

const refList = (r: string | string[] | undefined): string[] =>
	r === undefined ? [] : Array.isArray(r) ? r : [r];

/** onlyIf / hiddenIf / when → one JSON Logic rule, or null if the block has no condition. */
export function compileCondition(block: Block): CompiledCondition | null {
	const onlyIf = refList(block.onlyIf);
	const hiddenIf = refList(block.hiddenIf);
	const parts: JsonLogic[] = [];
	for (const r of onlyIf) parts.push({ var: r });
	if (hiddenIf.length)
		parts.push({
			'!': hiddenIf.length === 1 ? { var: hiddenIf[0] } : { or: hiddenIf.map((r) => ({ var: r })) }
		});
	if (block.when !== undefined) parts.push(block.when);
	if (!parts.length) return null;
	return {
		logic: parts.length === 1 ? parts[0] : { and: parts },
		onlyIf,
		hiddenIf,
		custom: block.when !== undefined
	};
}

/** Throws TokenizeError on the first bad text. Assumes config already passed ContentConfigSchema. */
export function compileContent(config: ContentConfig): CompiledContent {
	const vars = variablePlaceholders(config);
	const rich: Record<string, RichText> = {};
	const conditions: Record<string, CompiledCondition> = {};
	const add = (key: string, text: string | undefined) => {
		if (text !== undefined) rich[key] = tokenize(text, key, vars);
	};
	add('meta#documentTitle', config.meta.documentTitle);
	add('meta#disclaimer', config.meta.disclaimer);
	add('meta#footerNote', config.meta.footerNote);
	add('ui#intro', config.ui.intro);
	for (const s of config.sections) {
		add(richKey.sectionIntro(s.id), s.intro);
		for (const sub of s.subsections ?? []) add(richKey.subsectionIntro(s.id, sub.id), sub.intro);
		for (const { block } of walkBlocks(s)) {
			const ref = richKey.block(s.id, block.id);
			add(ref, block.text);
			if (isChoice(block))
				for (const o of block.options) add(richKey.option(s.id, block.id, o.id), o.text);
			const cond = compileCondition(block);
			if (cond) conditions[ref] = cond;
		}
	}
	return { config, rich, conditions };
}
