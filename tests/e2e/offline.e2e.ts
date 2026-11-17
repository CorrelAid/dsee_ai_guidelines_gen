/**
 * Offline: after the first visit the service worker has precached the app,
 * so a reload without network still renders every prerendered page.
 */
import { expect, test, type Page } from '@playwright/test';
import { prerenderedRoutes } from './helpers.ts';

/**
 * Wait for an active service worker that controls the page.
 *
 * TODO(integration): until the root layout calls registerServiceWorker() from src/lib/pwa.ts
 * (stream D owns src/routes/**), the app doesn't register the worker itself. With
 * `allowFallback` we then register the generated sw.js the way the plugin's registerSW does.
 * After integration: drop the fallback and un-fixme "the app registers the service worker".
 */
async function ensureServiceWorker(page: Page, allowFallback: boolean): Promise<void> {
	await page.evaluate(async (allowFallback) => {
		const sw = navigator.serviceWorker;
		const deadline = Date.now() + 3_000;
		while (!(await sw.getRegistration()) && Date.now() < deadline) {
			await new Promise((r) => setTimeout(r, 100));
		}
		if (!(await sw.getRegistration())) {
			if (!allowFallback) throw new Error('app did not register a service worker');
			await sw.register('sw.js', { scope: './' });
		}
		await sw.ready;
		if (!sw.controller) {
			await new Promise<void>((resolve) =>
				sw.addEventListener('controllerchange', () => resolve(), { once: true })
			);
		}
	}, allowFallback);
}

test.describe('offline', () => {
	test('pages render offline after the first visit', async ({ page, context }) => {
		await page.goto('');
		await ensureServiceWorker(page, true);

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
	test.fixme(true, 'needs stream D: root layout must call registerServiceWorker()');

	test('the app registers the service worker itself', async ({ page }) => {
		await page.goto('');
		await ensureServiceWorker(page, false);
		expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
	});
});
