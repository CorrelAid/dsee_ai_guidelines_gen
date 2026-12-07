import { describe, expect, it } from 'vitest';
import type { DocModel } from '#lib/model.ts';
import type { Theme } from '#lib/schema/theme.ts';
import { PNG_DATA_URL, loadThemeFile, sampleDoc } from './spec-helpers.ts';
import { bodyHtml, bodyPlainText, htmlLogo, toHtml, toMarkdown, toPlainText } from './text.ts';

const base = loadThemeFile();
const theme: Theme = { ...base, headings: { ...base.headings, numbering: '1.1' } };

const doc = (): DocModel => {
	const d = sampleDoc();
	return {
		...d,
		frame: { ...d.frame, responsibleRole: 'Vorstand' },
		body: [
			{ t: 'heading', level: 2, id: 's', c: [{ t: 'text', v: 'Zweck' }] },
			{ t: 'heading', level: 3, id: 's.a', c: [{ t: 'text', v: 'Tools' }] },
			{
				t: 'p',
				c: [
					{ t: 'text', v: 'Wir nutzen ' },
					{ t: 'bold', c: [{ t: 'text', v: 'nur geprüfte ' }] },
					{ t: 'text', v: 'Tools <b>*und*</b> ' },
					{ t: 'gap', label: 'Zuständige Person', src: { step: 'setup', ref: 'x' } },
					{ t: 'text', v: '.' }
				]
			},
			{
				t: 'ul',
				items: [
					{
						c: [
							{
								t: 'p',
								c: [{ t: 'link', href: 'https://example.org', c: [{ t: 'text', v: 'Liste' }] }]
							},
							{ t: 'ul', items: [{ c: [{ t: 'p', c: [{ t: 'text', v: 'Unterpunkt' }] }] }] }
						]
					},
					{ c: [{ t: 'p', c: [{ t: 'text', v: '- kein Listenzeichen' }] }] }
				]
			}
		]
	};
};

describe('toHtml', () => {
	const html = toHtml(doc(), theme);
	it('has title, date line, numbered headings and escapes user text', () => {
		expect(html).toContain('>Leitlinie zur Nutzung generativer KI – Beispiel e.V.</h1>');
		expect(html).toContain('<p>Stand: 17.11.2026 · Verantwortlich: Vorstand</p>');
		expect(html).toContain(`<h2 style="color:${theme.colors.primary}">1 Zweck</h2>`);
		expect(html).toContain(`<h3 style="color:${theme.colors.text}">1.1 Tools</h3>`);
		expect(html).toContain('Tools &lt;b&gt;*und*&lt;/b&gt;');
	});
	it('marks gaps with the theme colour and nests lists', () => {
		expect(html).toContain(
			`<span style="background-color:${theme.colors.gap}">[Zuständige Person]</span>`
		);
		expect(html).toContain(
			'<ul><li><a href="https://example.org">Liste</a><ul><li>Unterpunkt</li></ul></li>'
		);
	});
	it('omits the footer note when turned off', () => {
		const d = doc();
		expect(toHtml(d, theme)).toContain('<hr>');
		expect(toHtml({ ...d, frame: { ...d.frame, footerNote: null } }, theme)).not.toContain('<hr>');
	});
});

describe('design settings in HTML', () => {
	it('uses the accent colour for headings', () => {
		const html = toHtml(doc(), theme, { primary: '#123456', logo: null });
		expect(html).toContain('<h1 style="color:#123456">');
		expect(html).toContain('<h2 style="color:#123456">');
	});
	it('embeds the logo as a data URL before the title', async () => {
		const logo = await htmlLogo(theme, { primary: null, logo: PNG_DATA_URL }, doc());
		expect(logo).toMatchObject({ width: 64, height: 64, alt: 'Logo Beispiel e.V.' });
		expect(logo?.src).toBe(PNG_DATA_URL);
		const html = toHtml(doc(), theme, null, logo);
		expect(html.startsWith(`<p><img src="${PNG_DATA_URL}" width="64" height="64"`)).toBe(true);
	});
	it('rasterizes an SVG logo, and skips it when that fails', async () => {
		const svg = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="10"/>')}`;
		const png = new Uint8Array([1, 2, 3]);
		const logo = await htmlLogo(theme, { primary: null, logo: svg }, doc(), async () => png);
		expect(logo).toMatchObject({ width: 128, height: 64, src: 'data:image/png;base64,AQID' });
		expect(await htmlLogo(theme, { primary: null, logo: svg }, doc(), async () => null)).toBeNull();
	});
	it('has no logo without one', async () => {
		expect(await htmlLogo(theme, { primary: null, logo: null }, doc())).toBeNull();
	});
});

describe('toMarkdown', () => {
	const md = toMarkdown(doc(), theme);
	it('renders headings, emphasis, gaps and links', () => {
		expect(md).toContain('# Leitlinie zur Nutzung generativer KI – Beispiel e.V.\n');
		expect(md).toContain('## 1 Zweck\n\n### 1.1 Tools');
		expect(md).toContain(
			'Wir nutzen **nur geprüfte** Tools \\<b\\>\\*und\\*\\</b\\> \\[Zuständige Person\\].'
		);
		expect(md).toContain('- [Liste](<https://example.org>)\n  - Unterpunkt\n- \\- kein');
	});
});

describe('toPlainText', () => {
	const txt = toPlainText(doc(), theme);
	it('keeps structure without markup', () => {
		expect(txt).toContain('1 Zweck\n\n1.1 Tools\n\nWir nutzen nur geprüfte Tools <b>*und*</b>');
		expect(txt).toContain('[Zuständige Person].');
		expect(txt).toContain('• Liste (https://example.org)\n  • Unterpunkt\n• - kein Listenzeichen');
		expect(txt.endsWith('Version 0.1.0\n')).toBe(true);
	});
});

describe('section copy (preview)', () => {
	const body = doc().body.slice(0, 3);
	it('has only the body, unnumbered as given', () => {
		const html = bodyHtml(body, theme);
		expect(html.startsWith(`<h2 style="color:${theme.colors.primary}">Zweck</h2>`)).toBe(true);
		expect(html).not.toContain('<h1');
		expect(bodyPlainText(body)).toBe(
			'Zweck\n\nTools\n\nWir nutzen nur geprüfte Tools <b>*und*</b> [Zuständige Person].\n'
		);
	});
});
