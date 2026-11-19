/**
 * If the Typst wasm can't load (slow/blocked network, out of memory), the download page
 * must offer Word instead of leaving the user at a dead end.
 */
import { expect, test } from './fixtures.ts';
import { docxText, downloadBytes, fillSetup, ORG_NAME, routes, ui } from './helpers.ts';

// The wasm request is made through the offline service worker's runtime cache, and Playwright
// can't intercept service-worker requests in every browser (WebKit), so the simulated failure
// would be bypassed. Without a service worker, page.route() sees the request everywhere.
test.use({ serviceWorkers: 'block' });

test('PDF failure offers the Word download instead', async ({ page }) => {
	await page.route('**/*.wasm', (route) => route.fulfill({ status: 503, body: '' }));
	await fillSetup(page);
	await page.goto(routes.download);
	await page.getByRole('radio', { name: /PDF/i }).check();
	await page.getByRole('button', { name: ui['download.button'] }).click();
	const dialog = page.getByRole('dialog');
	if (await dialog.isVisible().catch(() => false)) {
		await dialog.getByRole('button', { name: ui['download.anyway'] }).click();
	}

	const alert = page.getByRole('alert').filter({ hasText: /Word-Dokument/ });
	await expect(alert).toBeVisible();

	const downloadPromise = page.waitForEvent('download');
	await alert.getByRole('button', { name: ui['download.pdfFallback'] }).click();
	const download = await downloadPromise;
	expect(download.suggestedFilename()).toMatch(/\.docx$/);
	expect(await docxText(await downloadBytes(download))).toContain(ORG_NAME);
});
