import { describe, expect, it } from 'vitest';
import type { Condition } from '#lib/schema/content.ts';
import { ConditionSchema } from '#lib/schema/content.ts';
import { conditionRefs, evaluate, type ConditionContext } from './conditions.ts';

const ctx: ConditionContext = {
	isSelected: (ref) => ['a.on', 'a.list.x'].includes(ref),
	value: (ref) =>
		({ genderStyle: 'binary', 'a.b.n': '3', 'a.b.flag': 'true', 'a.b.empty': undefined })[ref]
};

describe('evaluate', () => {
	it('selected / notSelected', () => {
		expect(evaluate({ selected: 'a.on' }, ctx)).toBe(true);
		expect(evaluate({ selected: 'a.off' }, ctx)).toBe(false);
		expect(evaluate({ notSelected: 'a.on' }, ctx)).toBe(false);
		expect(evaluate({ notSelected: 'a.off' }, ctx)).toBe(true);
	});
	it('equals with strings, numbers, booleans and empty values', () => {
		expect(evaluate({ equals: { ref: 'genderStyle', value: 'binary' } }, ctx)).toBe(true);
		expect(evaluate({ equals: { ref: 'genderStyle', value: 'star' } }, ctx)).toBe(false);
		expect(evaluate({ equals: { ref: 'a.b.n', value: 3 } }, ctx)).toBe(true);
		expect(evaluate({ equals: { ref: 'a.b.n', value: 4 } }, ctx)).toBe(false);
		expect(evaluate({ equals: { ref: 'a.b.flag', value: true } }, ctx)).toBe(true);
		expect(evaluate({ equals: { ref: 'a.b.empty', value: '' } }, ctx)).toBe(false);
		expect(evaluate({ equals: { ref: 'unknown', value: 'x' } }, ctx)).toBe(false);
		const typed: ConditionContext = { isSelected: () => false, value: () => 5 };
		expect(evaluate({ equals: { ref: 'n', value: 5 } }, typed)).toBe(true);
	});
	it('all / any / not and nesting', () => {
		const on: Condition = { selected: 'a.on' };
		const off: Condition = { selected: 'a.off' };
		expect(evaluate({ all: [on, on] }, ctx)).toBe(true);
		expect(evaluate({ all: [on, off] }, ctx)).toBe(false);
		expect(evaluate({ any: [off, on] }, ctx)).toBe(true);
		expect(evaluate({ any: [off, off] }, ctx)).toBe(false);
		expect(evaluate({ not: off }, ctx)).toBe(true);
		expect(evaluate({ not: on }, ctx)).toBe(false);
		const nested: Condition = {
			all: [
				{ any: [off, { selected: 'a.list.x' }] },
				{ not: { all: [on, off] } },
				{ equals: { ref: 'genderStyle', value: 'binary' } }
			]
		};
		expect(evaluate(nested, ctx)).toBe(true);
		expect(evaluate({ not: nested }, ctx)).toBe(false);
	});
	it('rejects unknown condition shapes', () => {
		expect(() => evaluate({ foo: 1 } as unknown as Condition, ctx)).toThrow(/unknown condition/);
	});
	it('accepts every operator in the schema', () => {
		const c = ConditionSchema.parse({
			all: [{ selected: 'a.on' }, { not: { equals: { ref: 'x', value: 1 } } }]
		});
		expect(evaluate(c, ctx)).toBe(true);
	});
});

describe('conditionRefs', () => {
	it('collects selection and value refs from nested conditions, deduplicated', () => {
		expect(
			conditionRefs({
				any: [
					{ selected: 'a.b' },
					{ all: [{ notSelected: 'a.c.v' }, { equals: { ref: 'genderStyle', value: 'star' } }] },
					{ not: { selected: 'a.b' } },
					{ equals: { ref: 'a.b.input', value: 1 } }
				]
			})
		).toEqual({ selection: ['a.b', 'a.c.v'], values: ['genderStyle', 'a.b.input'] });
	});
	it('single operators', () => {
		expect(conditionRefs({ selected: 'x.y' })).toEqual({ selection: ['x.y'], values: [] });
		expect(conditionRefs({ equals: { ref: 'v', value: true } })).toEqual({
			selection: [],
			values: ['v']
		});
	});
});
