/**
 * Reading selections from AppState for the form. Missing keys fall back to config defaults
 * (same rules as defaultState). Activity (conditions, parents) comes from engine/activity.ts.
 */
import { isChoice, type Block, type ChoiceBlock } from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';
import { defaultSelection } from '#lib/engine/state.ts';

/** Optional text block switched on? (Required blocks are always on.) */
export function toggleOn(state: AppState, key: string, block: Block): boolean {
	if (isChoice(block)) return true;
	if (block.required) return true;
	const v = state.selections[key];
	return typeof v === 'boolean' ? v : block.default !== false;
}

/** Selected option ids of a choice block, in config order. */
export function chosenIds(state: AppState, key: string, block: ChoiceBlock): string[] {
	const v = state.selections[key] ?? defaultSelection(block);
	const ids = Array.isArray(v) ? v : typeof v === 'string' ? [v] : [];
	return inConfigOrder(ids, block.options);
}

/** Ids in config order — selections are always stored in config order, never click order. */
export function inConfigOrder(ids: Iterable<string>, order: { id: string }[]): string[] {
	const set = new Set(ids);
	return order.filter((o) => set.has(o.id)).map((o) => o.id);
}

export interface Activity {
	/** block takes part in the document (parent on + selected, own condition true) */
	active: boolean;
	/** own condition is true (or absent) */
	whenOk: boolean;
	/** German explanation when whenOk is false, else '' */
	reason: string;
}
