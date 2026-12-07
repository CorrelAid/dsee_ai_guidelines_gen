/** axe-core on every prerendered route, WCAG 2.1 A + AA rules, zero violations. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { prerenderedRoutes } from './helpers.ts';

import { AXE_TAGS, SKIP_RULES } from './axe.ts';

test.describe('a11y: axe WCAG 2.2 AA + best practices', () => {
	for (const route of prerenderedRoutes()) {
		test(`/${route}`, async ({ page }) => {
			await page.goto(route);
			await page.waitForLoadState('networkidle');
			const axe = new AxeBuilder({ page }).withTags(AXE_TAGS).disableRules(SKIP_RULES[route] ?? []);
			const results = await axe.analyze();
			const summary = results.violations.map(
				(v) =>
					`${v.id} (${v.impact}): ${v.help} — ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`
			);
			expect(summary).toEqual([]);
		});
	}
});
