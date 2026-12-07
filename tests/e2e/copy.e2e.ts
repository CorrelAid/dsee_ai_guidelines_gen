/** „Text kopieren“: formatted (text/html + text/plain), Markdown and plain text reach the clipboard. */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { downloadAs, fillSetup, ORG_NAME, ui } from './helpers.ts';

declare global {
	interface Window {
		__copied: Record<string, string>[];
	}
}

/** Records clipboard writes instead of touching the system clipboard (works in every browser). */
async function recordClipboard(page: Page) {
	await page.addInitScript(() => {
		window.__copied = [];
		const clip = {
			async write(items: ClipboardItem[]) {
				for (const item of items) {
					const entry: Record<string, string> = {};
					for (const type of item.types) entry[type] = await (await item.getType(type)).text();
					window.__copied.push(entry);
				}
			},
			async writeText(text: string) {
				window.__copied.push({ 'text/plain': text });
			}
		};
		Object.defineProperty(navigator, 'clipboard', { value: clip, configurable: true });
	});
}

const copied = (page: Page) => page.evaluate(() => window.__copied);

/** Open the „Text kopieren“ menu and pick an entry. */
async function copyAs(page: Page, label: string) {
	// the button reads „Kopiert“ for a moment after copying
	await page
		.getByRole('button', { name: new RegExp(`^(${ui['copy.button']}|${ui['copy.copied']})$`) })
		.click();
	await page.getByRole('menuitem', { name: new RegExp(label) }).click();
}

test.beforeEach(async ({ page }) => {
	await recordClipboard(page);
	await fillSetup(page);
});

test('download page: copies formatted text', async ({ page }) => {
	await page.goto('/download/');
	await copyAs(page, ui['copy.html']);
	// confirmed on the button itself, not as a notice
	await expect(page.getByRole('button', { name: ui['copy.copied'], exact: true })).toBeVisible();
	await expect(page.getByRole('status').filter({ hasText: ui['copy.done'] })).toHaveCount(0);
	const [entry] = await copied(page);
	expect(entry['text/html']).toMatch(
		/<h1 style="color:#[0-9a-f]{6}">Leitlinie zur Nutzung generativer KI – /i
	);
	expect(entry['text/html']).toContain(ORG_NAME);
	expect(entry['text/html']).toMatch(/<h2 style="[^"]*">1 /);
	expect(entry['text/html']).toContain('<ul><li>');
	expect(entry['text/plain']).toContain(ORG_NAME);
	expect(entry['text/plain']).not.toContain('<');
});

test('download page: copies Markdown and plain text', async ({ page }) => {
	await page.goto('/download/');
	await copyAs(page, ui['copy.markdown']);
	await copyAs(page, ui['copy.plain']);

	await expect.poll(async () => (await copied(page)).length).toBe(2);
	const [md, plain] = await copied(page);
	expect(md['text/plain']).toMatch(/^# Leitlinie/);
	expect(md['text/plain']).toMatch(/\n## 1 /);
	expect(plain['text/plain']).toMatch(/^Leitlinie/);
	expect(plain['text/plain']).not.toMatch(/^#/m);
});

test('download page: design settings reach the formatted copy', async ({ page }) => {
	await page.goto('/download/');

	// footer note on (default), no logo
	await copyAs(page, ui['copy.html']);
	await expect.poll(async () => (await copied(page)).length).toBe(1);
	const [before] = await copied(page);
	expect(before['text/html']).toContain('<hr>');
	expect(before['text/html']).not.toContain('<img');

	// footer note off, logo uploaded
	await page.getByLabel(ui['download.footerNote']).uncheck();
	await page.getByLabel(ui['download.logo'], { exact: true }).setInputFiles({
		name: 'logo.png',
		mimeType: 'image/png',
		buffer: Buffer.from(
			'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
			'base64'
		)
	});
	await expect(page.getByRole('button', { name: ui['download.logoRemove'] })).toBeVisible();
	await copyAs(page, ui['copy.html']);
	await expect.poll(async () => (await copied(page)).length).toBe(2);
	const after = (await copied(page))[1];
	expect(after['text/html']).toMatch(/^<p><img src="data:image\/png;base64,/);
	expect(after['text/html']).not.toContain('<hr>');
	expect(after['text/plain']).not.toContain('Erstellt mit');
});

test('preview: copy button copies the shown section', async ({ page }) => {
	await page.goto('/abschnitt/praeambel/');
	const preview = page.getByRole('complementary', { name: ui['preview.title'] });
	await preview.getByRole('button', { name: ui['preview.copy'] }).click();
	await expect.poll(async () => (await copied(page)).length).toBe(1);
	const [entry] = await copied(page);
	expect(entry['text/html']).toMatch(/^<h2 style="[^"]*">Präambel<\/h2>/);
	expect(entry['text/html']).not.toContain('<h1');
	expect(entry['text/plain']).toMatch(/^Präambel\n/);
});

test('preview: no copy button on the setup step', async ({ page }) => {
	await page.goto('/setup/');
	const preview = page.getByRole('complementary', { name: ui['preview.title'] });
	await expect(preview).toContainText(/Leitlinie/);
	await expect(preview.getByRole('button', { name: ui['preview.copy'] })).toHaveCount(0);
});

test('review page: copy icon copies the whole guideline', async ({ page }) => {
	await page.goto('/pruefen/');
	const doc = page.getByRole('region', { name: ui['review.document'] });
	await doc.getByRole('button', { name: ui['review.copy'] }).click();
	await expect.poll(async () => (await copied(page)).length).toBe(1);
	const [entry] = await copied(page);
	expect(entry['text/html']).toMatch(/<h1 style="[^"]*">Leitlinie zur Nutzung generativer KI/);
	expect(entry['text/html']).toContain(ORG_NAME);
	expect(entry['text/plain']).toMatch(/^Leitlinie/);
});

test('repeated actions show one notice, not a stack (#31)', async ({ page }) => {
	await page.goto('/abschnitt/praeambel/');
	for (let i = 0; i < 3; i++) {
		await page.getByRole('button', { name: ui['action.resetSection'] }).click();
		await page.getByRole('dialog').getByRole('button', { name: ui['action.resetSection'] }).click();
	}
	await expect(page.getByText(/wurde zurückgesetzt/)).toHaveCount(1);
});

test('download page: the finished file is confirmed under the buttons, not as a notice', async ({
	page
}) => {
	await page.goto('/download/');
	const download = await downloadAs(page, 'Word');
	const text = ui['download.done'].replace('{name}', download.suggestedFilename());
	const main = page.getByRole('main');
	await expect(main.getByText(text)).toBeVisible();
	await expect(page.locator('.notices').getByText(text)).toHaveCount(0);
});
