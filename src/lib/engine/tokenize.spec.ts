import { describe, expect, it } from 'vitest';
import { tokenize, TokenizeError } from './tokenize';
import { scanPlaceholders, slug } from './placeholders';

const vars = new Map([
	['Rolle/Stelle', 'responsibleRole'],
	['Version', 'version']
]);

describe('tokenize', () => {
	it('parses placeholders, bold, links, gender with *', () => {
		const rt = tokenize(
			'**Umsicht:** Wir & {Partner*innen|Partnerinnen und Partner} mit [Rolle/Stelle], [Link zur Liste] [EU](https://x.eu) *kursiv* [+Weitere Daten]',
			'x.y',
			vars
		);
		expect(rt).toMatchSnapshot();
		const json = JSON.stringify(rt);
		expect(json).toContain('"star":"Partner*innen"');
		expect(json).toContain('"t":"italic"');
		expect(json).toContain('{"t":"var","name":"responsibleRole"}');
		expect(json).toContain('{"t":"input","id":"link-zur-liste"}');
		expect(json).toContain('{"t":"append"}');
		expect(json).toContain('"href":"https://x.eu"');
	});
	it('keeps escaped brackets and braces literal', () => {
		const rt = tokenize('Siehe \\[Anhang\\] und \\{x\\}.', 'x', vars);
		expect(rt).toEqual([{ t: 'p', c: [{ t: 'text', v: 'Siehe [Anhang] und {x}.' }] }]);
	});
	it('parses bullet lists', () => {
		const rt = tokenize(
			'Dazu gehören:\n\n- Namen\n- {Spender*innen|Spenderinnen und Spender}',
			'x'
		);
		expect(rt[1].t).toBe('ul');
	});
	it('rejects bad gender tokens and stray braces', () => {
		expect(() => tokenize('{Partner|x}', 'a.b')).toThrow(/must contain "\*"/);
		expect(() => tokenize('{Partner*innen|}', 'a.b')).toThrow(TokenizeError);
		expect(() => tokenize('{Partner*innen}', 'a.b')).toThrow(/stray "\{"/);
		expect(() => tokenize('# Heading', 'a.b')).toThrow(/unsupported/);
	});
});

describe('placeholders', () => {
	it('slugs labels with German umlauts', () => {
		expect(slug('Häufigkeit')).toBe('haeufigkeit');
		expect(slug('Link zur Tool-Liste')).toBe('link-zur-tool-liste');
		expect(slug(' Größe / Maß ')).toBe('groesse-mass');
	});
	it('classifies variables, inputs, additions and skips links', () => {
		const found = scanPlaceholders('[Rolle/Stelle] [Häufigkeit] [+Mehr] [a](b) \\[x]', vars);
		expect(found.map((p) => [p.kind, p.id])).toEqual([
			['var', 'responsibleRole'],
			['input', 'haeufigkeit'],
			['append', 'append']
		]);
	});
});
