/**
 * Owner: Stream B (engine). Signature is CONTRACT.
 * (CompiledContent, AppState) → DocModel. Pure, deterministic, no browser APIs.
 *
 * Rules (see PLAN.md §Rendering rules):
 *  1. evaluate `when` in config order; inactive blocks drop with all children
 *  2. collect active blocks/variants/items in CONFIG order (never click order)
 *  3. replace tokens: var/input → text node (plain, never re-parsed) or gap node; gender → text; append → text or nothing
 *  4. layout: section/subsection `layout: list` (default) → each active block = one list item,
 *     children → nested list inside that item; `paragraphs` → each block = paragraph(s)
 *  5. omit headings with nothing active unless keepHeadingWhenEmpty
 *  6. heading numbers per theme numbering are added by renderers, NOT here (number field left unset)
 *  7. frame: title, Stand, Verantwortlich, version, disclaimer, footer note
 *  8. issues: gaps (incl. frame), conflicts, anyOf min/max
 */
import type { CompiledContent } from './compile';
import type { AppState } from '#lib/schema/state.ts';
import type { DocModel } from '#lib/model.ts';

export function resolve(content: CompiledContent, state: AppState): DocModel {
	void content;
	void state;
	throw new Error('not implemented (Stream B)');
}
