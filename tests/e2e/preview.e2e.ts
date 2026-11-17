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
		// every selected option of the block is its own list item, all highlighted
		const selected = preview.locator('.is-selected');
		await expect(selected.filter({ hasText: NUR_LISTE_TEXT })).toHaveCount(1);
		await expect(selected.filter({ hasText: OTHER_BLOCK_TEXT })).toHaveCount(0);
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

test('clicking a card text selects it for the preview but does not toggle it', async ({ page }) => {
	await page.goto('/abschnitt/datenschutz/');
	const box = page.getByRole('checkbox', { name: 'Kategorien bilden', exact: true });
	const before = await box.isChecked();
	await page
		.getByRole('main')
		.getByText(/Informationen, die für statistische Auswertungen wertvoll/)
		.click();
	await expect(box).toBeChecked({ checked: before });
	// the block is selected: with the default (on) it's highlighted in the preview
	if (before) {
		const preview = page.getByRole('complementary', { name: ui['preview.title'] });
		await expect(preview.locator('.is-selected')).toContainText('statistische Auswertungen');
	}
	// the checkbox itself still toggles
	await box.click();
	await expect(box).toBeChecked({ checked: !before });
});
