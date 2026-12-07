import { describe, expect, it } from 'vitest';
import type { RichText } from '#lib/model.ts';
import { stripLeadLabel } from './card-lead.ts';

const lead = (label: string, ...rest: string[]) =>
	[
		{
			t: 'p',
			c: [{ t: 'bold', c: [{ t: 'text', v: label }] }, ...rest.map((v) => ({ t: 'text', v }))]
		}
	] as RichText;

describe('stripLeadLabel', () => {
	it('drops "**<label>:**" and the following whitespace', () => {
		expect(stripLeadLabel(lead('Umsicht:', ' Wir achten.'), 'Umsicht')).toEqual([
			{ t: 'p', c: [{ t: 'text', v: 'Wir achten.' }] }
		]);
	});

	it('keeps tokens after the lead-in and later blocks', () => {
		const rich: RichText = [
			{
				t: 'p',
				c: [
					{ t: 'bold', c: [{ t: 'text', v: 'Grenzen:' }] },
					{ t: 'text', v: ' Wir & ' },
					{ t: 'gender', star: 'a*b', binary: 'a und b' }
				]
			},
			{ t: 'ul', items: [[{ t: 'text', v: 'x' }]] }
		];
		expect(stripLeadLabel(rich, 'Grenzen')).toEqual([
			{
				t: 'p',
				c: [
					{ t: 'text', v: 'Wir & ' },
					{ t: 'gender', star: 'a*b', binary: 'a und b' }
				]
			},
			{ t: 'ul', items: [[{ t: 'text', v: 'x' }]] }
		]);
	});

	it('drops an empty first paragraph', () => {
		const rich: RichText = [...lead('Umsicht:'), { t: 'p', c: [{ t: 'text', v: 'B' }] }];
		expect(stripLeadLabel(rich, 'Umsicht')).toEqual([{ t: 'p', c: [{ t: 'text', v: 'B' }] }]);
	});

	it('leaves text unchanged when the lead-in does not match the label exactly', () => {
		for (const [rich, label] of [
			[lead('Umsicht', ' Wir.'), 'Umsicht'], // no colon
			[lead('Umsicht:', ' Wir.'), 'Vorsicht'],
			[lead('Umsicht und mehr:', ' Wir.'), 'Umsicht'],
			[[{ t: 'p', c: [{ t: 'text', v: 'Umsicht: Wir.' }] }] as RichText, 'Umsicht'],
			[lead('Umsicht:', ' Wir.'), undefined]
		] as const) {
			expect(stripLeadLabel(rich, label)).toBe(rich);
		}
	});

	it('handles missing text', () => {
		expect(stripLeadLabel(undefined, 'X')).toEqual([]);
	});
});
