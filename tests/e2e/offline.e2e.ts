/**
 * Offline: after the first visit the service worker has precached the app,
 * so a reload without network still renders every prerendered page.
 */
import { expect, test, type Page } from '@playwright/test';
import { prerenderedRoutes } from './helpers.ts';

/**
 * Wait for an active service worker that controls the page.
 
 */
async function ensureServiceWorker(page: Page): Promise<void> {
	await page.evaluate(async () => {
		const sw = navigator.serviceWorker;
		const deadline = Date.now() + 3_000;
		while (!(await sw.getRegistration()) && Date.now() < deadline) {
			await new Promise((r) => setTimeout(r, 100));
		}
		if (!(await sw.getRegistration())) {
			throw new Error('app did not register a service worker');
		}
		await sw.ready;
		if (!sw.controller) {
			await new Promise<void>((resolve) =>
				sw.addEventListener('controllerchange', () => resolve(), { once: true })
			);
		}
	});
}

test.describe('offline', () => {
	test('pages render offline after the first visit', async ({ page, context }) => {
		await page.goto('');
		await ensureServiceWorker(page);

		await context.setOffline(true);
		try {
			await page.reload();
			await expect(page.locator('h1').first()).toBeVisible();
			// Every other prerendered route was precached as well.
			for (const route of prerenderedRoutes()) {
				await page.goto(route);
				await expect(page.locator('h1').first()).toBeVisible();
			}
		} finally {
			await context.setOffline(false);
		}
	});
});

test.describe('offline: app wiring', () => {
	test('the app registers the service worker itself', async ({ page }) => {
		await page.goto('');
		await ensureServiceWorker(page);
		expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
	});

	test('registration also works when the first visit is a subpage', async ({ page }) => {
		// regression: a relative "sw.js" resolved to /download/sw.js (404)
		await page.goto('download/');
		await ensureServiceWorker(page);
		const scope = await page.evaluate(
			async () => (await navigator.serviceWorker.getRegistration())?.scope
		);
		expect(new URL(scope!).pathname).not.toContain('download');
	});
});
