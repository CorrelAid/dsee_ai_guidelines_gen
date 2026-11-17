import { describe, expect, it } from 'vitest';
import { checkOperators, conditionRefs, evaluate, type ConditionContext } from './conditions.ts';

const values: Record<string, boolean | string> = {
	'a.on': true,
	'a.off': false,
	'a.list.x': true,
	genderStyle: 'binary'
};
const ctx: ConditionContext = { value: (ref) => values[ref] ?? false };

describe('evaluate (JSON Logic)', () => {
	it('reads refs with dots as flat keys', () => {
		expect(evaluate({ var: 'a.on' }, ctx)).toBe(true);
		expect(evaluate({ var: 'a.off' }, ctx)).toBe(false);
		expect(evaluate({ var: 'a.list.x' }, ctx)).toBe(true);
		expect(evaluate({ '!': { var: 'a.on' } }, ctx)).toBe(false);
	});
	it('compares variable values', () => {
		expect(evaluate({ '==': [{ var: 'genderStyle' }, 'binary'] }, ctx)).toBe(true);
		expect(evaluate({ '!=': [{ var: 'genderStyle' }, 'binary'] }, ctx)).toBe(false);
		expect(evaluate({ in: [{ var: 'genderStyle' }, ['star', 'binary']] }, ctx)).toBe(true);
	});
	it('and / or / nesting / literals', () => {
		expect(evaluate({ and: [{ var: 'a.on' }, { var: 'a.list.x' }] }, ctx)).toBe(true);
		expect(evaluate({ and: [{ var: 'a.on' }, { var: 'a.off' }] }, ctx)).toBe(false);
		expect(evaluate({ or: [{ var: 'a.off' }, { '!': { var: 'a.off' } }] }, ctx)).toBe(true);
		expect(evaluate(true, ctx)).toBe(true);
		expect(evaluate(false, ctx)).toBe(false);
		expect(evaluate({ var: ['a.unknown', true] }, ctx)).toBe(false);
	});
	it('throws on unknown operators', () => {
		expect(() => checkOperators({ selected: 'a.on' })).toThrow(/Unrecognized operation/);
		expect(() => checkOperators({ and: [{ var: 'a.on' }] })).not.toThrow();
	});
});

describe('conditionRefs', () => {
	it('collects var refs from any depth, deduplicated', () => {
		expect(
			conditionRefs({
				and: [
					{ var: 'a.on' },
					{ or: [{ '==': [{ var: ['genderStyle', 'star'] }, 'x'] }, { '!': { var: 'a.on' } }] }
				]
			})
		).toEqual(['a.on', 'genderStyle']);
		expect(conditionRefs(true)).toEqual([]);
	});
});
