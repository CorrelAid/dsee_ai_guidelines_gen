/**
 * axe-core (tags in axe.ts) on interactive states that the per-route scan in a11y.e2e.ts never
 * sees: filled-in setup, a deselected card, the gap list, open dialogs, the „Link kopiert“ button.
 */
import type { Page } from '@playwright/test';
import { expectNoAxeViolations } from './axe.ts';
import { test } from './fixtures.ts';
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
