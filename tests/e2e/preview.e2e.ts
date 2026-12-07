/** The preview shows the current section with the selected block highlighted, or the frame (setup). */
import { expect, test } from './fixtures.ts';
import { ui } from './helpers.ts';

const NUR_LISTE = /Nur Tools von der Liste/;
const NUR_LISTE_TEXT = 'Erlaubt ist die Nutzung der Tools von der Liste';
const OTHER_BLOCK_TEXT = 'Wir haben folgende KI-Tools als Organisation geprüft';

test.describe('block preview', () => {
	test('section step: preview follows the selected card', async ({ page }) => {
		await page.goto('/abschnitt/grundregeln/');
		const preview = page.getByRole('complementary', { name: ui['preview.title'] });
		await page.getByRole('radio', { name: NUR_LISTE }).check();
		// whole section is shown, the selected block is highlighted
		await expect(preview).toContainText(OTHER_BLOCK_TEXT);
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

test('list field: single entries, the preview lists them comma-separated (#54, #68)', async ({
	page
}) => {
	await page.goto('/abschnitt/grundregeln/');
	const field = page.getByRole('textbox', { name: 'Geprüfte Tools', exact: true });
	const preview = page.getByRole('complementary', { name: ui['preview.title'] });
	await field.fill('Tool A');
	await field.press('Enter');
	await field.fill('Tool B');
	await page.getByRole('button', { name: ui['action.addItem'] }).click();
	await expect(preview).toContainText(`${OTHER_BLOCK_TEXT}: Tool A, Tool B`);
	await page.getByRole('textbox', { name: 'Geprüfte Tools 2' }).fill('Tool C');
	await expect(preview).toContainText(`${OTHER_BLOCK_TEXT}: Tool A, Tool C`);
	await page
		.getByRole('button', { name: ui['list.removeLabel'].replace('{text}', 'Tool A') })
		.click();
	await expect(page.getByRole('textbox', { name: 'Geprüfte Tools 1' })).toBeFocused();
	await expect(preview).toContainText(`${OTHER_BLOCK_TEXT}: Tool C`);
});

test('url field: the preview keeps the sentence, with a colon before the link (#82)', async ({
	page
}) => {
	await page.goto('/abschnitt/grundregeln/');
	await page.getByRole('radio', { name: 'Liste an anderer Stelle' }).check();
	const preview = page.getByRole('complementary', { name: ui['preview.title'] });
	await expect(preview).toContainText('Die Liste ist einsehbar unter: [Link zur Tool-Liste].');
	await page.getByRole('textbox', { name: 'Link zur Tool-Liste' }).fill('https://x.org/tools');
	await expect(preview).toContainText('Die Liste ist einsehbar unter: https://x.org/tools.');
});

test('own entries of a list: each becomes a bullet in the preview (#68)', async ({ page }) => {
	await page.goto('/abschnitt/datenschutz/');
	const field = page.getByRole('textbox', {
		name: 'Weiteres Beispiel, das zu eurer Organisation passt',
		exact: true
	});
	await field.fill('Mitgliedsnummern');
	await field.press('Enter');
	const preview = page.getByRole('complementary', { name: ui['preview.title'] });
	await expect(preview.getByRole('listitem').filter({ hasText: /^Mitgliedsnummern$/ })).toHaveCount(
		1
	);
	await page
		.getByRole('button', { name: ui['list.removeLabel'].replace('{text}', 'Mitgliedsnummern') })
		.click();
	await expect(field).toBeFocused();
	await expect(preview.getByText('Mitgliedsnummern')).toHaveCount(0);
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

test('card does not repeat its title as bold lead-in; the preview keeps it (#39)', async ({
	page
}) => {
	await page.goto('/abschnitt/praeambel/');
	const card = page.locator('[id="b-praeambel.umsicht"]');
	await expect(card.getByRole('checkbox', { name: 'Umsicht', exact: true })).toBeVisible();
	await expect(card).toContainText('Wir achten darauf');
	await expect(card.getByText('Umsicht')).toHaveCount(1);
	await expect(card.locator('strong')).toHaveCount(0);

	const preview = page.getByRole('complementary', { name: ui['preview.title'] });
	await expect(preview.locator('strong', { hasText: 'Umsicht:' })).toHaveCount(1);
});
