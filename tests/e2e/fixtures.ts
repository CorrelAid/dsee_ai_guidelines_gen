/**
 * `test` with a `page` whose goto() also waits for hydration (see waitForHydration), so tests
 * never type into or click the prerendered HTML before the app is live. Slow CI runners hit
 * that race; fast local machines usually don't.
 */
import { test as base } from '@playwright/test';
import { waitForHydration } from './helpers.ts';

export { expect } from '@playwright/test';

export const test = base.extend({
	page: async ({ page }, use) => {
		const goto = page.goto.bind(page);
		page.goto = async (url, options) => {
			const response = await goto(url, options);
			await waitForHydration(page);
			return response;
		};
		await use(page);
	}
});
