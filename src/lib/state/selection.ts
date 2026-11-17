/**
 * Reading selections from AppState and computing which blocks are active in the form.
 * Missing keys fall back to config defaults (same rules as defaultState).
 */
import type { Block, Condition } from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';
import type { ConditionContext } from '#lib/engine/conditions.ts';
import { blockKey, type IndexedBlock } from './keys.ts';

export function toggleOn(state: AppState, key: string, block: Block): boolean {
	const v = state.selections[key];
	return typeof v === 'boolean' ? v : block.default !== false;
}

export function oneOfValue(state: AppState, key: string, block: Block): string | null {
	const v = state.selections[key];
	if (typeof v === 'string') return v;
	return typeof block.default === 'string' ? block.default : (block.variants?.[0]?.id ?? null);
}

export function anyOfValue(state: AppState, key: string, block: Block): string[] {
	const v = state.selections[key];
	if (Array.isArray(v)) return v;
	return Array.isArray(block.default) ? block.default : [];
}

export function listValue(state: AppState, key: string, block: Block): string[] {
	const v = state.selections[key];
	if (Array.isArray(v)) return v;
	return (block.items ?? []).filter((i) => i.default !== false).map((i) => i.id);
}

/** Ids in config order — selections are always stored in config order, never click order. */
export function inConfigOrder(ids: Iterable<string>, order: { id: string }[]): string[] {
	const set = new Set(ids);
	return order.filter((o) => set.has(o.id)).map((o) => o.id);
}

export interface Activity {
	/** block takes part in the document (parent active + selected, own `when` true) */
	active: boolean;
	/** own `when` condition is true (or absent) */
	whenOk: boolean;
}

export type Evaluate = (cond: Condition, ctx: ConditionContext) => boolean;

/**
 * Activity of every block. `when` is evaluated with a context whose `isSelected` respects activity,
 * so references to inactive blocks count as not selected (cascading). Cycles resolve to inactive.
 */
export function computeActivity(
	index: Map<string, IndexedBlock>,
	state: AppState,
	evaluate: Evaluate
): Map<string, Activity> {
	const out = new Map<string, Activity>();
	const busy = new Set<string>();

	const ctx: ConditionContext = {
		isSelected(ref) {
			const parts = ref.split('.');
			const key = blockKey(parts[0], parts[1]);
			const info = index.get(key);
			if (!info || !get(key).active) return false;
			const b = info.block;
			if (parts.length === 2) return b.type === 'toggle' ? toggleOn(state, key, b) : true;
			const sub = parts[2];
			if (b.type === 'oneOf') return oneOfValue(state, key, b) === sub;
			if (b.type === 'anyOf') return anyOfValue(state, key, b).includes(sub);
			if (b.type === 'list') return listValue(state, key, b).includes(sub);
			return false;
		},
		value(ref) {
			const v = ref.includes('.') ? state.inputs[ref] : state.variables[ref];
			return v === '' || v === undefined ? undefined : v;
		}
	};

	function parentSelected(info: IndexedBlock): boolean {
		if (!info.parent) return true;
		const p = index.get(info.parent);
		if (!p || !get(info.parent).active) return false;
		const pb = p.block;
		if (info.parentVariant) {
			if (pb.type === 'oneOf') return oneOfValue(state, info.parent, pb) === info.parentVariant;
			if (pb.type === 'anyOf')
				return anyOfValue(state, info.parent, pb).includes(info.parentVariant);
			return false;
		}
		return pb.type === 'toggle' ? toggleOn(state, info.parent, pb) : true;
	}

	function get(key: string): Activity {
		const done = out.get(key);
		if (done) return done;
		const info = index.get(key);
		if (!info || busy.has(key)) return { active: false, whenOk: false };
		busy.add(key);
		const whenOk = info.block.when ? evaluate(info.block.when, ctx) : true;
		const result = { whenOk, active: whenOk && parentSelected(info) };
		busy.delete(key);
		out.set(key, result);
		return result;
	}

	for (const key of index.keys()) get(key);
	return out;
}
