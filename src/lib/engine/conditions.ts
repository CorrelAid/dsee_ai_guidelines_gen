/**
 * Conditions are JSON Logic rules (https://jsonlogic.com), evaluated with json-logic-js.
 * This module is a thin wrapper: it finds the refs a rule uses (`conditionRefs`), asks the caller for
 * their current values and passes them to json-logic-js as flat data (refs contain dots, which
 * json-logic-js would otherwise read as nested paths).
 *
 * Data semantics:
 *   {"var": "section.block"}          true if the block is active AND switched on / chosen
 *   {"var": "section.block.option"}   true if the option is selected and its block is active
 *   {"var": "genderStyle"}            the variable's value ("" if empty)
 * A ref to an inactive block counts as not selected (cascading).
 */
import jsonLogic from 'json-logic-js';
import type { JsonLogic } from '#lib/schema/content.ts';

export type RefValue = boolean | string;

export interface ConditionContext {
	/** Value of a ref: boolean for "section.block[.option]", string for a variable id. */
	value(ref: string): RefValue;
}

/** All `var` refs a rule mentions (deduplicated, first-mention order). */
export function conditionRefs(rule: unknown): string[] {
	const out = new Set<string>();
	const walk = (node: unknown): void => {
		if (Array.isArray(node)) node.forEach(walk);
		else if (node !== null && typeof node === 'object') {
			for (const [op, arg] of Object.entries(node)) {
				if (op === 'var') {
					const name = Array.isArray(arg) ? arg[0] : arg;
					if (typeof name === 'string' && name !== '') out.add(name);
					else walk(arg);
				} else walk(arg);
			}
		}
	};
	walk(rule);
	return [...out];
}

/** json-logic-js splits `var` names on "."; refs are flat keys, so the dots are swapped out. */
const SEP = '/';
const flatKey = (ref: string) => ref.replaceAll('.', SEP);

function flatten(node: unknown): unknown {
	if (Array.isArray(node)) return node.map(flatten);
	if (node === null || typeof node !== 'object') return node;
	return Object.fromEntries(
		Object.entries(node).map(([op, arg]) => {
			if (op !== 'var') return [op, flatten(arg)];
			if (typeof arg === 'string') return [op, flatKey(arg)];
			if (Array.isArray(arg) && typeof arg[0] === 'string')
				return [op, [flatKey(arg[0]), ...arg.slice(1).map(flatten)]];
			return [op, flatten(arg)];
		})
	);
}

const prepared = new WeakMap<object, { rule: unknown; refs: string[] }>();

function prepare(rule: object) {
	let p = prepared.get(rule);
	if (!p) {
		p = { rule: flatten(rule), refs: conditionRefs(rule) };
		prepared.set(rule, p);
	}
	return p;
}

export function evaluate(rule: JsonLogic, ctx: ConditionContext): boolean {
	if (typeof rule === 'boolean') return rule;
	const p = prepare(rule);
	const data: Record<string, RefValue> = {};
	for (const ref of p.refs) data[flatKey(ref)] = ctx.value(ref);
	return jsonLogic.truthy(jsonLogic.apply(p.rule as jsonLogic.RulesLogic, data));
}

/** JSON Logic operators allowed in content (json-logic-js built-ins without `method` and `log`). */
export const OPERATORS = new Set([
	'var',
	'missing',
	'missing_some',
	'if',
	'?:',
	'==',
	'===',
	'!=',
	'!==',
	'!',
	'!!',
	'or',
	'and',
	'>',
	'>=',
	'<',
	'<=',
	'max',
	'min',
	'+',
	'-',
	'*',
	'/',
	'%',
	'map',
	'filter',
	'reduce',
	'all',
	'none',
	'some',
	'merge',
	'in',
	'cat',
	'substr'
]);

/**
 * Throws if the rule uses an operator outside OPERATORS, or json-logic-js can't run it.
 * Checked statically, because `and` / `or` / `if` skip branches at run time. For build-time validation.
 */
export function checkOperators(rule: JsonLogic): void {
	const walk = (node: unknown): void => {
		if (Array.isArray(node)) node.forEach(walk);
		else if (node !== null && typeof node === 'object') {
			const keys = Object.keys(node);
			if (keys.length !== 1)
				throw new Error(
					`an operation needs exactly one operator key, got {${keys.map((k) => `"${k}"`).join(', ')}}`
				);
			if (!OPERATORS.has(keys[0])) throw new Error(`Unrecognized operation ${keys[0]}`);
			walk((node as Record<string, unknown>)[keys[0]]);
		}
	};
	walk(rule);
	evaluate(rule, { value: () => false });
}
