/** The preview shows only the selected block (section steps) or the document frame (setup). */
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
		await expect(preview).toContainText(NUR_LISTE_TEXT);
		await expect(preview).not.toContainText(OTHER_BLOCK_TEXT);
		await expect(preview.getByRole('link', { name: ui['preview.full'] })).toHaveAttribute(
			'href',
			/pruefen/
		);
	});

	test('section step: hint before any selection', async ({ page }) => {
		await page.goto('/abschnitt/grundregeln/');
		const preview = page.getByRole('complementary', { name: ui['preview.title'] });
		await expect(preview).toContainText(ui['preview.hint']);
	});

	test('setup step: preview shows the document title', async ({ page }) => {
		await page.goto('/setup/');
		const preview = page.getByRole('complementary', { name: ui['preview.title'] });
		await expect(preview).toContainText(/Leitlinie/);
	});
});
