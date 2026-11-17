import { describe, expect, it } from 'vitest';
import { tokenize, TokenizeError } from './tokenize';

describe('tokenize', () => {
	it('parses tokens, bold, links, gender with *', () => {
		const rt = tokenize(
			'**Umsicht:** Wir & {{g:Partner*innen|Partnerinnen und Partner}} mit {{responsibleRole}}, {{input:url}} [EU](https://x.eu) *kursiv* {{append}}',
			'x.y'
		);
		expect(rt).toMatchSnapshot();
		expect(JSON.stringify(rt)).toContain('"star":"Partner*innen"');
		expect(JSON.stringify(rt)).toContain('"t":"italic"');
	});
	it('parses bullet lists', () => {
		const rt = tokenize(
			'Dazu gehören:\n\n- Namen\n- {{g:Spender*innen|Spenderinnen und Spender}}',
			'x'
		);
		expect(rt[1].t).toBe('ul');
	});
	it('rejects unknown tokens and bad gender tokens', () => {
		expect(() => tokenize('{{foo bar}}', 'a.b')).toThrow(TokenizeError);
		expect(() => tokenize('{{g:Partner|x}}', 'a.b')).toThrow(/star form/);
		expect(() => tokenize('{{g:Partner*innen}}', 'a.b')).toThrow(/gender token/);
		expect(() => tokenize('# Heading', 'a.b')).toThrow(/unsupported/);
	});
});
