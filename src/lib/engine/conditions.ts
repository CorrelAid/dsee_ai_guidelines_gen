/**
 * Owner: Stream B (engine). Signature is CONTRACT.
 * Pure condition evaluation. No eval, no string code.
 */
import type { Condition } from '#lib/schema/content.ts';

export interface ConditionContext {
	/**
	 * true if ref is active AND selected:
	 *  "section.block"          toggle on / fixed active / oneOf|anyOf|list block active
	 *  "section.block.variant"  variant (or list item) selected and block active
	 * A ref to an inactive block (its own `when` false or parent off) is NOT selected (cascading).
	 */
	isSelected(ref: string): boolean;
	/** variable id or input path → current value (undefined if empty) */
	value(ref: string): string | number | boolean | undefined;
}

/** Loose equality: state values are strings, config values may be numbers or booleans. */
function sameValue(
	actual: string | number | boolean | undefined,
	expected: string | number | boolean
): boolean {
	if (actual === undefined) return false;
	if (typeof actual === typeof expected) return actual === expected;
	return String(actual).trim() === String(expected);
}

export function evaluate(cond: Condition, ctx: ConditionContext): boolean {
	if ('selected' in cond) return ctx.isSelected(cond.selected);
	if ('notSelected' in cond) return !ctx.isSelected(cond.notSelected);
	if ('equals' in cond) return sameValue(ctx.value(cond.equals.ref), cond.equals.value);
	if ('all' in cond) return cond.all.every((c) => evaluate(c, ctx));
	if ('any' in cond) return cond.any.some((c) => evaluate(c, ctx));
	if ('not' in cond) return !evaluate(cond.not, ctx);
	throw new Error(`unknown condition: ${JSON.stringify(cond)}`);
}

/** All refs a condition mentions (deduplicated, first-mention order), for build-time validation. */
export function conditionRefs(cond: Condition): { selection: string[]; values: string[] } {
	const selection = new Set<string>();
	const values = new Set<string>();
	const walk = (c: Condition): void => {
		if ('selected' in c) selection.add(c.selected);
		else if ('notSelected' in c) selection.add(c.notSelected);
		else if ('equals' in c) values.add(c.equals.ref);
		else if ('all' in c) c.all.forEach(walk);
		else if ('any' in c) c.any.forEach(walk);
		else if ('not' in c) walk(c.not);
	};
	walk(cond);
	return { selection: [...selection], values: [...values] };
}
