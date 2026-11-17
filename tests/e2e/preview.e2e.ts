/** The preview shows the current section with the selected block highlighted, or the frame (setup). */
import { expect, test } from '@playwright/test';
import { ui } from './helpers.ts';

const NUR_LISTE = /Nur diese Tools erlaubt/;
const NUR_LISTE_TEXT = 'Erlaubt ist nur die Nutzung dieser Tools';
const OTHER_BLOCK_TEXT = 'Wir stellen eine Liste mit KI-Tools bereit';

test.describe('block preview', () => {
	test('section step: preview follows the selected card', async ({ page }) => {
		await page.goto('/abschnitt/grundregeln/');
		const preview = page.getByRole('complementary', { name: ui['preview.title'] });
		await page.getByRole('checkbox', { name: NUR_LISTE }).check();
		// whole section is shown, the selected block is highlighted
		await expect(preview).toContainText(OTHER_BLOCK_TEXT);
		await expect(preview.locator('.is-selected')).toContainText(NUR_LISTE_TEXT);
		await expect(preview.locator('.is-selected')).not.toContainText(OTHER_BLOCK_TEXT);
		// and only this section
		await expect(preview).not.toContainText('Präambel');
		await expect(preview.getByRole('link', { name: ui['preview.full'] })).toHaveAttribute(
			'href',
			/pruefen/
		);
	});

	test('section step: whole section before any selection', async ({ page }) => {
		await page.goto('/abschnitt/grundregeln/');
		const preview = page.getByRole('complementary', { name: ui['preview.title'] });
		await expect(preview).toContainText(OTHER_BLOCK_TEXT);
		await expect(preview.locator('.is-selected')).toHaveCount(0);
	});

	test('setup step: preview shows the document title', async ({ page }) => {
		await page.goto('/setup/');
		const preview = page.getByRole('complementary', { name: ui['preview.title'] });
		await expect(preview).toContainText(/Leitlinie/);
	});
});
