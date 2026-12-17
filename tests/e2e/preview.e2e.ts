/**
 * The preview shows the current section, or the frame (setup). Only a card's „In der Vorschau
 * zeigen“ button highlights a block and scrolls to it, or to a marker where it would be (#83).
 */
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { copied, docxText, downloadAs, downloadBytes, recordClipboard, ui } from './helpers.ts';

const NUR_LISTE = /Nur diese Tools erlaubt/;
const OTHER_BLOCK_TEXT = 'Empfohlen sind';

/** transparenz: „Art der KI-Nutzung angeben“ is off by default, „DeepFakes“ is included */
const EXCLUDED = 'Art der KI-Nutzung angeben';
const MARKER = ui['preview.notIncluded'].replace('{label}', EXCLUDED);
const DEEPFAKES = 'DeepFakes';
const DEEPFAKES_TEXT = 'Wir kennzeichnen entsprechend dem EU AI Act';

const showButton = (page: Page, label: string) =>
	page.getByRole('button', {
		name: ui['preview.showLabel'].replace('{label}', label),
		exact: true
	});
const sidebar = (page: Page) => page.getByRole('complementary', { name: ui['preview.title'] });

/** Top of an element relative to the visible part of its preview scroll box, in px. */
const offsetInBox = (el: Locator) =>
	el.evaluate((e) => {
		const box = e.closest('.preview, .preview-dialog')!;
		return e.getBoundingClientRect().top - box.getBoundingClientRect().top;
	});

test.describe('block preview', () => {
	test.use({ viewport: { width: 1366, height: 700 } });

	test('„In der Vorschau zeigen“ highlights an included block and scrolls to it', async ({
		page
	}) => {
		await page.goto('/abschnitt/transparenz/');
		const preview = sidebar(page);
		await expect(preview).toContainText(DEEPFAKES_TEXT);
		await expect(preview.locator('.is-selected')).toHaveCount(0);
		const button = showButton(page, DEEPFAKES);
		await button.click();
		const selected = preview.locator('.is-selected');
		await expect(selected).toHaveCount(1);
		await expect(selected).toContainText(DEEPFAKES_TEXT);
		// scrolled into view inside the panel (about a quarter down), not the page
		await expect
			.poll(async () => {
				const top = await offsetInBox(selected);
				const height = await preview.evaluate((e) => e.clientHeight);
				return top >= 0 && top < height / 2;
			})
			.toBe(true);
		await expect(button).toBeFocused();
		// announced politely for this action
		await expect(preview.locator('p[aria-live="polite"]')).toContainText(DEEPFAKES_TEXT);
		// only this section
		await expect(preview).not.toContainText('Präambel');
		await expect(preview.getByRole('link', { name: ui['preview.full'] })).toHaveAttribute(
			'href',
			/pruefen/
		);
	});

	test('a block that is not included: a marker where it would be', async ({ page }) => {
		await page.goto('/abschnitt/transparenz/');
		const preview = sidebar(page);
		await expect(preview.getByText(MARKER)).toHaveCount(0);
		await showButton(page, EXCLUDED).click();
		const marker = preview.locator('li.excluded');
		await expect(marker).toHaveText(MARKER);
		await expect(marker).toBeInViewport();
		// nested under the chosen option it belongs to
		await expect(preview.locator('li:has(> ul > li.excluded)')).toContainText(
			'sowohl für die interne Nutzung'
		);
		await expect(preview.locator('p[aria-live="polite"]')).toHaveText(ui['preview.excluded']);
		// switching the block on turns the marker into the highlighted block
		await page.getByRole('checkbox', { name: EXCLUDED }).check();
		await expect(marker).toHaveCount(0);
		await expect(preview.locator('.is-selected')).toContainText('die generelle Art der KI-Nutzung');
	});

	test('focusing, clicking or changing a card no longer highlights or scrolls', async ({
		page
	}) => {
		await page.goto('/abschnitt/grundregeln/');
		const preview = sidebar(page);
		await expect(preview).toContainText(OTHER_BLOCK_TEXT);
		const scrollTop = () => preview.evaluate((e) => e.scrollTop);
		const before = await scrollTop();
		const radio = page.getByRole('radio', { name: NUR_LISTE });
		await radio.focus();
		await radio.check();
		await page.getByRole('main').getByText(OTHER_BLOCK_TEXT).first().click();
		await page.waitForTimeout(500);
		await expect(preview.locator('.is-selected')).toHaveCount(0);
		await expect(preview.locator('p[aria-live="polite"]')).toHaveText('');
		expect(await scrollTop()).toBe(before);
	});

	test('setup step: preview shows the document title', async ({ page }) => {
		await page.goto('/setup/');
		await expect(sidebar(page)).toContainText(/Leitlinie/);
	});

	test('no marker in copied or downloaded output', async ({ page }) => {
		await recordClipboard(page);
		await page.goto('/abschnitt/transparenz/');
		const preview = sidebar(page);
		await showButton(page, EXCLUDED).click();
		await expect(preview.getByText(MARKER)).toBeVisible();
		await preview.getByRole('button', { name: ui['preview.copy'] }).click();
		await expect.poll(async () => (await copied(page)).length).toBe(1);
		const [entry] = await copied(page);
		expect(entry['text/plain']).toContain(DEEPFAKES_TEXT);
		expect(JSON.stringify(entry)).not.toContain('Nicht enthalten');

		await page.goto('/download/');
		const text = await docxText(await downloadBytes(await downloadAs(page, 'Word')));
		expect(text).toContain(DEEPFAKES_TEXT);
		expect(text).not.toContain('Nicht enthalten');
	});
});

test.describe('mobile', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('the card button opens the preview dialog at the block', async ({ page }) => {
		await page.goto('/abschnitt/transparenz/');
		const button = showButton(page, EXCLUDED);
		await button.click();
		const dialog = page.getByRole('dialog', { name: ui['preview.title'] });
		await expect(dialog).toBeVisible();
		const marker = dialog.locator('li.excluded');
		await expect(marker).toHaveText(MARKER);
		await expect(marker).toBeInViewport();
		await expect(dialog.locator('p[aria-live="polite"]')).toHaveText(ui['preview.excluded']);
		// closing returns focus to the card's button, not to the „Vorschau“ toggle
		await page.keyboard.press('Escape');
		await expect(dialog).toBeHidden();
		await expect(button).toBeFocused();

		await showButton(page, DEEPFAKES).click();
		await expect(dialog).toBeVisible();
		const selected = dialog.locator('.is-selected');
		await expect(selected).toContainText(DEEPFAKES_TEXT);
		await expect(selected).toBeInViewport();

		// opened with the „Vorschau“ toggle, focus goes back to the toggle as usual
		await page.keyboard.press('Escape');
		await expect(showButton(page, DEEPFAKES)).toBeFocused();
		const toggle = page.getByRole('button', { name: ui['preview.toggle'], exact: true });
		await toggle.click();
		await expect(dialog).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(toggle).toBeFocused();
	});
});

test('list field: single entries, the preview lists them comma-separated (#54, #68)', async ({
	page
}) => {
	await page.goto('/abschnitt/grundregeln/');
	const field = page.getByRole('textbox', { name: 'Empfohlene Tools', exact: true });
	const preview = page.getByRole('complementary', { name: ui['preview.title'] });
	await field.fill('Tool A');
	await field.press('Enter');
	await field.fill('Tool B');
	// the „Hinzufügen“ button right after this list field (several list cards are on the page)
	await field.locator('xpath=following::button[1]').click();
	await expect(preview).toContainText(`${OTHER_BLOCK_TEXT}: Tool A, Tool B`);
	await page.getByRole('textbox', { name: 'Empfohlene Tools 2' }).fill('Tool C');
	await expect(preview).toContainText(`${OTHER_BLOCK_TEXT}: Tool A, Tool C`);
	await page
		.getByRole('button', { name: ui['list.removeLabel'].replace('{text}', 'Tool A') })
		.click();
	await expect(page.getByRole('textbox', { name: 'Empfohlene Tools 1' })).toBeFocused();
	await expect(preview).toContainText(`${OTHER_BLOCK_TEXT}: Tool C`);
});

test('url field: the preview keeps the sentence, with a colon before the link (#82)', async ({
	page
}) => {
	await page.goto('/abschnitt/grundregeln/');
	await page.getByRole('checkbox', { name: 'Liste an anderer Stelle' }).check();
	const preview = page.getByRole('complementary', { name: ui['preview.title'] });
	await expect(preview).toContainText(
		'Die jeweils aktuelle Tool-Liste ist einsehbar unter: [Link zur Tool-Liste].'
	);
	await page.getByRole('textbox', { name: 'Link zur Tool-Liste' }).fill('https://x.org/tools');
	await expect(preview).toContainText(
		'Die jeweils aktuelle Tool-Liste ist einsehbar unter: https://x.org/tools.'
	);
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

test('clicking a card text does not toggle it', async ({ page }) => {
	await page.goto('/abschnitt/datenschutz/');
	const box = page.getByRole('checkbox', { name: 'Kategorien bilden', exact: true });
	const before = await box.isChecked();
	await page
		.getByRole('main')
		.getByText(/Informationen, die für statistische Auswertungen wertvoll/)
		.click();
	await expect(box).toBeChecked({ checked: before });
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
