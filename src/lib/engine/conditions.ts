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

export function evaluate(cond: Condition, ctx: ConditionContext): boolean {
	void cond;
	void ctx;
	throw new Error('not implemented (Stream B)');
}

/** All refs a condition mentions, for build-time validation. */
export function conditionRefs(cond: Condition): { selection: string[]; values: string[] } {
	void cond;
	throw new Error('not implemented (Stream B)');
}
