/**
 * Which blocks and options take part in the document, for one AppState. Shared by the resolver and
 * the form. Missing selections fall back to config defaults (same rules as defaultState).
 *
 * A block is ACTIVE if its parent is on (and, for a child of an option, that option is selected) and
 * its own condition is true. A block is ON if it is active and, as an optional text block, switched on.
 * Condition refs read "on" for blocks and "selected and block active" for options (cascading).
 */
import { isChoice, type ChoiceOption } from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';
import type { CompiledContent } from './compile.ts';
import { evaluate, type ConditionContext } from './conditions.ts';
import { defaultSelection, indexConfig, refLabel, type BlockInfo } from './state.ts';

export interface Selection {
	/** Parent on/selected and own condition true. */
	isActive(ref: string): boolean;
	/** Own condition true (or none), regardless of the parent. */
	conditionOk(ref: string): boolean;
	/** Active, and switched on (optional text block) — what a condition sees for "section.block". */
	isOn(ref: string): boolean;
	/** "section.block" → isOn; "section.block.option" → selected and block active; else false. */
	isSelected(ref: string): boolean;
	/** Selected options in config order (ignores activity). */
	selectedOptions(info: BlockInfo): ChoiceOption[];
	/** Raw selection value (state or default). */
	selection(info: BlockInfo): boolean | string | string[] | undefined;
}

export function createSelection(content: CompiledContent, state: AppState): Selection {
	const { config, conditions } = content;
	const { blocks } = indexConfig(config);

	const selection = (info: BlockInfo) => state.selections[info.ref] ?? defaultSelection(info.block);

	const selectedOptions = (info: BlockInfo): ChoiceOption[] => {
		const b = info.block;
		if (!isChoice(b)) return [];
		const sel = selection(info);
		if (b.choose === 'one') return b.options.filter((o) => o.id === sel).slice(0, 1);
		return Array.isArray(sel) ? b.options.filter((o) => sel.includes(o.id)) : [];
	};

	const condMemo = new Map<string, boolean>();
	const activeMemo = new Map<string, boolean>();
	const visiting = new Set<string>();

	const guard = <T>(ref: string, fn: () => T): T => {
		if (visiting.has(ref))
			throw new Error(`Zyklische Bedingung: „${[...visiting, ref].join('“ → „')}“`);
		visiting.add(ref);
		try {
			return fn();
		} finally {
			visiting.delete(ref);
		}
	};

	const ctx: ConditionContext = {
		value(ref) {
			if (!ref.includes('.')) return (state.variables as Record<string, string>)[ref] ?? '';
			return isSelected(ref);
		}
	};

	const conditionOk = (ref: string): boolean => {
		const memo = condMemo.get(ref);
		if (memo !== undefined) return memo;
		const cond = conditions[ref];
		const ok = cond ? guard(`${ref}?`, () => evaluate(cond.logic, ctx)) : true;
		condMemo.set(ref, ok);
		return ok;
	};

	const isActive = (ref: string): boolean => {
		const memo = activeMemo.get(ref);
		if (memo !== undefined) return memo;
		const info = blocks.get(ref);
		if (!info) return false;
		const result = guard(ref, () => {
			if (info.parentBlock) {
				const parent = blocks.get(info.parentBlock)!;
				if (!isOn(parent.ref)) return false;
				if (info.parentOption && !selectedOptions(parent).some((o) => o.id === info.parentOption))
					return false;
			}
			return conditionOk(ref);
		});
		activeMemo.set(ref, result);
		return result;
	};

	const isOn = (ref: string): boolean => {
		const info = blocks.get(ref);
		if (!info || !isActive(ref)) return false;
		const b = info.block;
		return isChoice(b) || b.required !== undefined || selection(info) === true;
	};

	const isSelected = (ref: string): boolean => {
		if (blocks.has(ref)) return isOn(ref);
		const dot = ref.lastIndexOf('.');
		const parent = blocks.get(ref.slice(0, dot));
		if (!parent || !isActive(parent.ref)) return false;
		const id = ref.slice(dot + 1);
		return selectedOptions(parent).some((o) => o.id === id);
	};

	return {
		isActive,
		conditionOk,
		isOn,
		isSelected,
		selectedOptions,
		selection
	};
}

/**
 * Why a block's condition is false, in German, for the form:
 * „Nicht relevant, weil „X“ gewählt ist.“ / „Nur relevant, wenn „X“ gewählt ist.“ / generic text.
 */
export function conditionReason(content: CompiledContent, sel: Selection, ref: string): string {
	const cond = content.conditions[ref];
	if (!cond || sel.conditionOk(ref)) return '';
	const quote = (refs: string[]) =>
		refs.map((r) => `„${refLabel(content.config, r)}“`).join(refs.length === 2 ? ' und ' : ', ');
	const blocking = cond.hiddenIf.filter((r) => sel.isSelected(r));
	if (blocking.length)
		return `Nicht relevant, weil ${quote(blocking)} gewählt ${blocking.length > 1 ? 'sind' : 'ist'}.`;
	const missing = cond.onlyIf.filter((r) => !sel.isSelected(r));
	if (missing.length)
		return `Nur relevant, wenn ${quote(missing)} gewählt ${missing.length > 1 ? 'sind' : 'ist'}.`;
	return 'Bei der aktuellen Auswahl nicht relevant.';
}
