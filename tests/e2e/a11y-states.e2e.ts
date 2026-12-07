/**
 * axe-core (tags in axe.ts) on interactive states that the per-route scan in a11y.e2e.ts never
 * sees: filled-in setup, a deselected card, the gap list, open dialogs (incl. the changelog), the
 * „Link kopiert“ button.
 */
import type { Page } from '@playwright/test';
import { expectNoAxeViolations } from './axe.ts';
import { expect, test } from './fixtures.ts';
import { fillSetup, recordClipboard, routes, startDownload, ui } from './helpers.ts';

const header = (page: Page) => page.locator('header.site-header');

test('setup filled in, step left (✓ in the stepper)', async ({ page }) => {
	await fillSetup(page);
	await page.goto(routes.section('praeambel'));
	await expectNoAxeViolations(page);
});

test('section with a deselected toggle card', async ({ page }) => {
	await page.goto(routes.section('grundregeln'));
	await page.getByRole('checkbox', { name: 'Training abschalten' }).uncheck();
	await expectNoAxeViolations(page);
});

test('review page with open points', async ({ page }) => {
	await page.goto(routes.review);
	await expectNoAxeViolations(page);
});

test('restart dialog open', async ({ page }) => {
	await fillSetup(page);
	await header(page).getByRole('button', { name: ui['action.restart'] }).click();
	await expectNoAxeViolations(page);
});

test('gap warning dialog open', async ({ page }) => {
	await page.goto(routes.download);
	await startDownload(page, 'Word');
	await page.getByRole('dialog', { name: ui['download.gapsTitle'] }).waitFor();
	await expectNoAxeViolations(page);
});

test('„Teilen“ after copying the link', async ({ page }) => {
	await recordClipboard(page);
	await page.goto(routes.setup);
	await header(page).getByRole('button', { name: ui['share.button'] }).click();
	await header(page).getByRole('button', { name: ui['share.copied'] }).waitFor();
	await expectNoAxeViolations(page);
});

test('changelog dialog open (share link from an older content version)', async ({ page }) => {
	await page.goto(`${routes.download}?v=0.9.0&orgName=Alter+Verein`);
	const dialog = page.getByRole('dialog', { name: ui['changelog.title'] });
	await expect(dialog).toBeVisible();
	await expectNoAxeViolations(page);

	// keyboard: focus starts on „Schließen“ (the last control); Shift+Tab walks back through the
	// step links, all inside the modal (the page behind is inert). Each link is named by its step.
	const close = dialog.getByRole('button', { name: ui['changelog.close'] });
	await expect(close).toBeFocused();
	const links = dialog.getByRole('link');
	const count = await links.count();
	expect(count).toBeGreaterThan(0);
	for (let i = count - 1; i >= 0; i--) {
		await page.keyboard.press('Shift+Tab');
		await expect(links.nth(i)).toBeFocused();
		await expect(links.nth(i)).toHaveAccessibleName(/\p{L}{3}/u);
	}

	// Escape closes it. It opened on load (no opener), so focus goes to <main>, not <body>: the
	// next Tab then stays on the page instead of leaving it past the dialog at the document end.
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	await expect(page.locator('main#main')).toBeFocused();
	await page.keyboard.press('Tab');
	await expect(page.locator('main#main :focus')).toBeVisible();
});

test('closing the changelog dialog with its button also puts focus on the page', async ({
	page
}) => {
	await page.goto(`${routes.download}?v=0.9.0&orgName=Alter+Verein`);
	const dialog = page.getByRole('dialog', { name: ui['changelog.title'] });
	await dialog.getByRole('button', { name: ui['changelog.close'] }).press('Enter');
	await expect(dialog).toBeHidden();
	await expect(page.locator('main#main')).toBeFocused();
});
