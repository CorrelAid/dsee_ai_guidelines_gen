import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { renderDocxWith } from './render.ts';
import { PNG_DATA_URL, loadThemeFile, sampleDoc } from '#lib/export/spec-helpers.ts';

async function unzip(blob: Blob) {
	const zip = await JSZip.loadAsync(await blob.arrayBuffer());
	const read = (name: string) => zip.file(name)?.async('string') ?? Promise.resolve('');
	return { zip, read };
}

/** Concatenated text of all <w:t> elements. */
const wText = (xml: string) =>
	[...xml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('');

describe('renderDocx', () => {
	it('renders the sample DocModel', async () => {
		const blob = await renderDocxWith(sampleDoc(), loadThemeFile(), { primary: null, logo: null });
		expect(blob.size).toBeGreaterThan(1000);
		const { read } = await unzip(blob);
		const xml = await read('word/document.xml');
		const text = wText(xml);
		expect(text).toContain('Beispiel e.V.');
		expect(text).toContain('Präambel');
		expect(text).toContain('[Link zur Tool-Liste]');
		expect(text).toContain('[Rolle/Stelle]');
		expect(text).toContain('Dieser Entwurf ist keine Rechtsberatung.');
		expect(xml).toContain('<w:pStyle w:val="Heading1"/>');
		expect(xml).toContain('<w:pStyle w:val="Heading2"/>');
		expect(xml).toContain('<w:pStyle w:val="Heading3"/>');
		expect(xml).toMatch(/<w:highlight w:val="yellow"\/>/);
		expect(xml).toMatch(/<w:numPr><w:ilvl w:val="1"\/>/); // nested list
		expect(text).toContain('2.1\tAuswahl von KI-Tools');

		const core = await read('docProps/core.xml');
		expect(core).toContain('<dc:title>KI-Leitlinie Beispiel e.V.</dc:title>');
		expect(core).toContain('<dc:creator>Beispiel e.V.</dc:creator>');

		const styles = await read('word/styles.xml');
		expect(styles).toContain('w:val="de-DE"');
		expect(styles).toContain('w:ascii="Roboto"');
		expect(styles).toContain('w:ascii="Inter"');
		// bullets use the system fallback font so the glyph exists everywhere
		expect(await read('word/numbering.xml')).toContain('Arial');

		const footers = await Promise.all([1, 2, 3].map((i) => read(`word/footer${i}.xml`)));
		const footer = footers.join('');
		expect(footer).toContain('Stand: 17.11.2026');
		expect(footer).toMatch(/PAGE/);
		expect(footer).toMatch(/NUMPAGES/);
	});

	it('supports branding logo, no cover and toc', async () => {
		const theme = loadThemeFile();
		const { zip } = await unzip(
			await renderDocxWith(sampleDoc(), theme, { primary: '#aa0000', logo: PNG_DATA_URL })
		);
		expect(Object.keys(zip.files).some((f) => f.startsWith('word/media/'))).toBe(true);

		theme.cover.enabled = false;
		theme.toc.enabled = true;
		theme.headings.numbering = '1.';
		const { read } = await unzip(
			await renderDocxWith(sampleDoc(), theme, { primary: null, logo: null })
		);
		const xml = await read('word/document.xml');
		expect(xml).toContain('TOC \\h \\o');
		expect(wText(xml)).toContain('1.\tPräambel');
		expect(wText(xml)).not.toContain('2.1');
	});
});
