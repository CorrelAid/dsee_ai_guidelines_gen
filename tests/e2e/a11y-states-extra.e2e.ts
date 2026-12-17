/**
 * #37 audit, beyond the per-route scan (a11y.e2e.ts) and the dialog / share states
 * (a11y-states.e2e.ts): axe on an open menu, a notice, the preview copy confirmation and the
 * mobile preview; plus what axe can't check: reflow at 320 px (1.4.10), icon button size (2.5.8),
 * focus not hidden under the mobile preview button (2.4.11), gap fields named as open.
 */
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { prerenderedRoutes, recordClipboard, routes, ui } from './helpers.ts';

async function expectNoAxeViolations(page: Page) {
	const results = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
		.analyze();
	expect(
		results.violations.map(
			(v) =>
				`${v.id} (${v.impact}): ${v.help} — ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`
		)
	).toEqual([]);
}

test.describe('desktop states', () => {
	test.use({ viewport: { width: 1366, height: 900 } });

	test('menu open (Herunterladen)', async ({ page }) => {
		await page.goto(routes.download);
		await page.getByRole('button', { name: ui['download.button'], exact: true }).click();
		await expect(page.getByRole('menu')).toBeVisible();
		await expectNoAxeViolations(page);
	});

	test('notice visible (section reset)', async ({ page }) => {
		await page.goto(routes.section('grundregeln'));
		await page.getByRole('button', { name: ui['action.resetSection'] }).click();
		await page.getByRole('dialog').getByRole('button', { name: ui['action.resetSection'] }).click();
		await expect(page.getByRole('button', { name: ui['notice.close'] })).toBeVisible();
		await expectNoAxeViolations(page);
	});

	test('preview „Abschnitt kopieren“ confirmed in a live region', async ({ page }) => {
		await recordClipboard(page);
		await page.goto(routes.section('grundregeln'));
		await page.getByRole('button', { name: ui['preview.copy'] }).click();
		await expect(
			page.locator('.preview [aria-live="polite"]').filter({ hasText: ui['preview.copied'] })
		).toHaveCount(1);
		await expectNoAxeViolations(page);
	});

	test('an empty gap field says „noch offen“ to screen readers, a filled one does not', async ({
		page
	}) => {
		await page.goto(routes.section('grundregeln'));
		const field = page.getByRole('textbox', { name: 'Empfohlene Tools', exact: true });
		await expect(field).toHaveAccessibleDescription(ui['input.empty']);
		await field.fill('Tool A');
		await field.press('Enter');
		await expect(field).toHaveAccessibleDescription('');
	});

	test('icon buttons are at least 32 × 32 px', async ({ page }) => {
		await recordClipboard(page);
		await page.goto(routes.section('grundregeln'));
		const boxes: Record<string, { width: number; height: number } | null> = {};
		boxes.copy = await page.getByRole('button', { name: ui['preview.copy'] }).boundingBox();
		const tools = page.getByRole('textbox', { name: 'Empfohlene Tools', exact: true });
		await tools.fill('Tool A');
		await tools.press('Enter');
		boxes.removeItem = await page
			.getByRole('button', { name: ui['list.removeLabel'].replace('{text}', 'Tool A') })
			.boundingBox();
		await page.getByRole('button', { name: ui['action.resetSection'] }).click();
		const dialog = page.getByRole('dialog');
		boxes.dialogClose = await dialog
			.getByRole('button', { name: ui['action.close'] })
			.boundingBox();
		await dialog.getByRole('button', { name: ui['action.resetSection'] }).click();
		boxes.noticeClose = await page.getByRole('button', { name: ui['notice.close'] }).boundingBox();
		await page.goto(routes.review);
		boxes.reviewCopy = await page.getByRole('button', { name: ui['review.copy'] }).boundingBox();
		for (const [name, box] of Object.entries(boxes)) {
			expect(box, name).not.toBeNull();
			// the shared .icon-button is 32 px (#70), above the 24 px of WCAG 2.5.8
			expect(Math.min(box!.width, box!.height), name).toBeGreaterThanOrEqual(32);
		}
	});
});

test.describe('mobile', () => {
	test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });

	test('preview dialog: axe, Escape closes, focus back on the toggle', async ({ page }) => {
		await page.goto(routes.section('grundregeln'));
		const toggle = page.getByRole('button', { name: ui['preview.toggle'], exact: true });
		await toggle.click();
		const dialog = page.getByRole('dialog');
		await expect(dialog).toBeVisible();
		await expectNoAxeViolations(page);
		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
		await expect(toggle).toBeFocused();
	});

	test('preview dialog closes with the same ✕ as the other dialogs (#70)', async ({ page }) => {
		await page.goto(routes.section('grundregeln'));
		const toggle = page.getByRole('button', { name: ui['preview.toggle'], exact: true });
		// secondary tier: outlined on white, not filled blue
		await expect(toggle).toHaveCSS('background-color', 'rgb(255, 255, 255)');
		await toggle.click();
		const dialog = page.getByRole('dialog');
		const close = dialog.getByRole('button', { name: ui['preview.close'] });
		await expect(close).toHaveClass(/\bicon-button\b/);
		const box = (await close.boundingBox())!;
		expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(32);
		await close.click();
		await expect(dialog).toHaveCount(0);
		await expect(toggle).toBeFocused();

		// keyboard: a tooltip on the focused ✕ doesn't swallow Escape, one press closes the dialog
		await toggle.press('Enter');
		await expect(dialog).toBeVisible();
		await close.focus();
		await page.keyboard.press('Shift+Tab');
		await page.keyboard.press('Tab');
		await expect(close).toBeFocused();
		await expect(page.locator('.tooltip', { hasText: ui['preview.close'] })).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
		await expect(toggle).toBeFocused();
	});

	test('keyboard focus never ends up fully under the preview button', async ({ page }) => {
		await page.goto(routes.section('datenschutz'));
		const hidden: string[] = [];
		const seen = new Set<string>();
		for (let i = 0; i < 200; i++) {
			await page.keyboard.press('Tab');
			const info = await page.evaluate(() => {
				const el = document.activeElement;
				const toggle = document.querySelector('.preview-toggle');
				if (!el || el === document.body || !toggle) return null;
				if (el === toggle) return { key: 'toggle', covered: 0, name: '' };
				const a = el.getBoundingClientRect();
				const b = toggle.getBoundingClientRect();
				const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
				const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
				return {
					key: el.outerHTML.slice(0, 120),
					covered: (x * y) / Math.max(1, a.width * a.height),
					name: el.textContent?.trim().slice(0, 40) ?? ''
				};
			});
			if (!info || seen.has(info.key)) break;
			seen.add(info.key);
			if (info.covered > 0.99) hidden.push(info.name);
		}
		expect(seen.size).toBeGreaterThan(10);
		expect(hidden).toEqual([]);
	});
});

test.describe('reflow at 320 px (= 1280 px at 400 % zoom)', () => {
	test.use({ viewport: { width: 320, height: 640 } });

	for (const route of prerenderedRoutes()) {
		test(`/${route} has no horizontal scrolling`, async ({ page }) => {
			await page.goto(route);
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth
			);
			expect(overflow).toBe(0);
		});
	}
});
