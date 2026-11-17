import { describe, expect, it } from 'vitest';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { buildPdfData, renderPdfWith } from './render.ts';
import {
	PNG_DATA_URL,
	fontFiles,
	loadThemeFile,
	sampleDoc,
	typstWasm
} from '#lib/export/spec-helpers.ts';
import type { Branding } from '#lib/schema/theme.ts';

const assets = { fonts: fontFiles, wasm: typstWasm };
const noBranding: Branding = { primary: null, logo: null };

async function pdfText(blob: Blob) {
	const pdf = await getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
	const pages: string[] = [];
	for (let i = 1; i <= pdf.numPages; i++) {
		const content = await (await pdf.getPage(i)).getTextContent();
		pages.push(content.items.map((it) => ('str' in it ? it.str : '')).join(' '));
	}
	const meta = await pdf.getMetadata();
	const markInfo = await pdf.getMarkInfo();
	const structTrees = await Promise.all(
		Array.from({ length: pdf.numPages }, async (_, i) => (await pdf.getPage(i + 1)).getStructTree())
	);
	return { pages, text: pages.join('\n'), meta, markInfo, structTrees };
}

describe('renderPdf (typst.ts)', () => {
	it('renders the sample DocModel', { timeout: 60_000 }, async () => {
		const blob = await renderPdfWith(sampleDoc(), loadThemeFile(), noBranding, assets);
		expect(blob.type).toBe('application/pdf');
		const { pages, text, meta, markInfo, structTrees } = await pdfText(blob);
		const flat = text.replace(/\s+/g, ' ');
		expect(flat).toContain('Beispiel e.V.');
		expect(flat).toContain('Präambel');
		expect(flat).toContain('2.1 Auswahl von KI-Tools');
		expect(flat).toContain('[Link zur Tool-Liste]');
		expect(flat).toContain('[Rolle/Stelle]');
		expect(flat).toContain('Dieser Entwurf ist keine Rechtsberatung.');
		expect(flat).toContain('Erstellt mit dem KI-Leitlinien-Generator');
		// cover page has no header/footer but counts as page 1
		expect(pages[0]).not.toContain('Seite');
		expect(pages[1].replace(/\s+/g, ' ')).toMatch(/Seite 2 von 2/);
		expect(pages[1]).toContain('Stand: 17.11.2026');
		const info = meta.info as Record<string, string>;
		expect(info.Title).toBe('KI-Leitlinie Beispiel e.V.');
		expect(info.Author).toBe('Beispiel e.V.');
		expect(info.Language).toBe('de-DE');
		// tagged PDF: MarkInfo + structure tree with headings
		expect((markInfo as unknown as Map<string, boolean>).get('Marked')).toBe(true);
		expect(JSON.stringify(structTrees)).toMatch(/"role":"H2"/);
	});

	it('renders without cover, with toc, branding colour and logo', { timeout: 60_000 }, async () => {
		const theme = loadThemeFile();
		theme.toc.enabled = true;
		const blob = await renderPdfWith(
			sampleDoc(),
			theme,
			{ primary: '#aa0000', logo: PNG_DATA_URL },
			assets
		);
		expect((await pdfText(blob)).text).toContain('Inhalt');

		theme.cover.enabled = false;
		theme.headings.numbering = 'none';
		const { pages } = await pdfText(await renderPdfWith(sampleDoc(), theme, noBranding, assets));
		expect(pages[0]).toContain('Leitlinie zur Nutzung generativer KI');
		expect(pages[0]).not.toContain('2.1');
	});
});

describe('buildPdfData', () => {
	it('resolves theme values and frame fields', () => {
		const data = buildPdfData(
			sampleDoc(),
			loadThemeFile(),
			{ primary: '#123456', logo: null },
			null
		);
		expect(data.theme.colors.primary).toBe('#123456');
		expect(data.theme.h1.color).toBe('#123456');
		expect(data.theme.h3.color).toBe('#1f2937');
		expect(data.theme.page.left).toBeCloseTo(62.36, 1);
		expect(data.header.left).toEqual([{ t: 'text', v: 'Beispiel e.V.' }]);
		expect(data.footer.right).toEqual([
			{ t: 'text', v: 'Seite ' },
			{ t: 'page' },
			{ t: 'text', v: ' von ' },
			{ t: 'pages' }
		]);
		expect(data.cover?.responsible).toBeNull();
		expect(data.meta).toMatchObject({ lang: 'de', region: 'DE' });
	});
});
