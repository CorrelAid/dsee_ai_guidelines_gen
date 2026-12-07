/**
 * Section notes („Notizen für die Weiterbearbeitung“, issue #27): saved with the state and the
 * settings file, listed on the last step, never part of the guideline.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import {
	content,
	docxText,
	downloadAs,
	downloadBytes,
	fillSetup,
	routes,
	sectionNavName,
	STORAGE_KEY,
	ui
} from './helpers.ts';

const NOTE = 'Gar keine Video-Deepfakes, aber Bilder machen wir schon: Kennzeichnung klären.';
const SECTION = 'grundregeln';

const savedState = (page: Page) =>
	page.evaluate((key) => localStorage.getItem(key) ?? '', STORAGE_KEY);

test('notes are saved, listed on the last step and kept out of the guideline', async ({ page }) => {
	await fillSetup(page);
	await page.goto(routes.section(SECTION));
	const field = page.getByRole('textbox', { name: ui['notes.label'] });
	await expect(field).toHaveAccessibleDescription(ui['notes.hint']);
	await field.fill(NOTE);
	await expect.poll(() => savedState(page)).toContain(NOTE);
	expect(JSON.parse(await savedState(page)).notes).toEqual({ [SECTION]: NOTE });

	await page.reload();
	await expect(page.getByRole('textbox', { name: ui['notes.label'] })).toHaveValue(NOTE);

	// not in the preview or the review document
	await page.goto(routes.review);
	await expect(page.getByRole('main').getByText(NOTE)).toHaveCount(0);

	// reminder on the last step, linking back to the section
	await page.goto(routes.download);
	const list = page.getByRole('region', { name: ui['notes.listTitle'] });
	await expect(list.getByText(NOTE)).toBeVisible();
	await expect(list.getByRole('link', { name: sectionNavName(SECTION) })).toBeVisible();

	// not in the Word file
	const docx = await docxText(await downloadBytes(await downloadAs(page, 'Word')));
	expect(docx).not.toContain('Deepfakes');
});

test('a settings file from before notes existed still loads', async ({ page }) => {
	await page.goto(routes.download);
	const old = {
		configId: content.meta.id,
		configVersion: content.meta.version,
		variables: { orgName: 'Altverein' }
	};
	await page.getByLabel(/Einstellungen.*(laden|importieren|öffnen)/i).setInputFiles({
		name: 'alt.json',
		mimeType: 'application/json',
		buffer: Buffer.from(JSON.stringify(old))
	});
	await expect(page.getByText(ui['settings.imported'])).toBeVisible();
	await expect(page.getByRole('region', { name: ui['notes.listTitle'] })).toHaveCount(0);
	await page.goto(routes.section(SECTION));
	await expect(page.getByRole('textbox', { name: ui['notes.label'] })).toHaveValue('');
});
