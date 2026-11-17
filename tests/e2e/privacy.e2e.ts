/**
 * Privacy rule: after load the app talks to no origin but its own, and sets no cookies.
 * Visits every prerendered route found in build/.
 */
import { expect, test } from '@playwright/test';
import { isOwnOrigin, prerenderedRoutes } from './helpers.ts';

test.describe('privacy: no foreign requests, no cookies', () => {
	for (const route of prerenderedRoutes()) {
		test(`/${route}`, async ({ page, context, baseURL }) => {
			const origin = new URL(baseURL!).origin;
			const foreign: string[] = [];
			// The context-level listener also sees service-worker requests (Chromium).
			context.on('request', (req) => {
				if (!isOwnOrigin(req.url(), origin)) foreign.push(`${req.method()} ${req.url()}`);
			});

			await page.goto(route);
			await page.waitForLoadState('networkidle');
			// Trigger hover preloading of internal links and anything loaded on scroll.
			for (const link of await page.getByRole('link').all()) {
				if (await link.isVisible()) await link.hover({ timeout: 1_000 }).catch(() => {});
			}
			await page.mouse.wheel(0, 10_000);
			await page.waitForLoadState('networkidle');

			expect(foreign, 'requests to foreign origins').toEqual([]);
			expect(await context.cookies(), 'cookies').toEqual([]);
		});
	}
});
