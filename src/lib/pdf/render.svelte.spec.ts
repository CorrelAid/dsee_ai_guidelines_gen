// Runs in the vitest "client" project (real Chromium; the *.svelte.spec.ts name is what selects it).
// Checks the browser path without injected assets: wasm and fonts are fetched via their `?url`s.
import { describe, expect, it } from 'vitest';
import sample from '../../../tests/fixtures/docmodel/sample.json';
import themeYaml from '../../../theme/theme.yaml?raw';
import { parse } from 'yaml';
import type { DocModel } from '#lib/model.ts';
import { ThemeSchema } from '#lib/schema/theme.ts';

describe('export in the browser', () => {
	const theme = ThemeSchema.parse(parse(themeYaml));
	const branding = { primary: null, logo: null };

	it('renderPdf fetches its assets and returns a PDF', { timeout: 120_000 }, async () => {
		const { renderPdf } = await import('./render.ts');
		const blob = await renderPdf(sample as DocModel, theme, branding);
		const head = new TextDecoder().decode(await blob.slice(0, 5).arrayBuffer());
		expect(head).toBe('%PDF-');
		expect(blob.size).toBeGreaterThan(10_000);
	});

	it('renderDocx returns a zip', async () => {
		const { renderDocx } = await import('#lib/docx/render.ts');
		const blob = await renderDocx(sample as DocModel, theme, branding);
		const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
		expect([...head]).toEqual([0x50, 0x4b]);
	});
});
