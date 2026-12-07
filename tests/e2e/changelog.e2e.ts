/** Opening a share link from an older content version shows what changed (content/changelog.yaml). */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { AppState } from '#lib/schema/state.ts';
import { encodeState } from '#lib/state/share.ts';
import { expect, test } from './fixtures.ts';
import { content, ROOT, routes, ui } from './helpers.ts';

const OLD_SETTINGS = resolve(ROOT, 'tests/fixtures/settings/content-0.9.0.json');
/** share link fragment for the 0.9.0 settings */
const oldLink = async () =>
	'#' + (await encodeState(JSON.parse(readFileSync(OLD_SETTINGS, 'utf8')) as AppState));

test('a link from 0.9.0 lists all newer changes and links to the affected steps', async ({
	page
}) => {
	await page.goto(routes.download + (await oldLink()));

	const dialog = page.getByRole('dialog', { name: ui['changelog.title'] });
	await expect(dialog).toBeVisible();
	await expect(dialog).toContainText(ui['changelog.intro'].replace('{from}', '0.9.0'));
	// every entry newer than 0.9.0, newest first
	const headings = dialog.getByRole('heading', { name: /^Version / });
	await expect(headings.first()).toHaveText(new RegExp(`^Version ${content.meta.version} vom `));
	await expect(headings.filter({ hasText: 'Version 0.10.0 vom 17.11.2026' })).toHaveCount(1);
	await expect(dialog).toContainText('Neues, einfacheres Inhaltsformat');
	// focus is inside the dialog
	await expect(dialog.getByRole('button', { name: ui['changelog.close'] })).toBeFocused();

	// the short notice stays
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	await expect(page.getByText(/Dieser Stand stammt aus Version 0\.9\.0/)).toBeVisible();

	// the settings were applied, and a reload doesn't show the dialog again
	await page.goto(routes.setup);
	await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a link in the dialog goes to the step and closes it', async ({ page }) => {
	await page.goto(routes.download + (await oldLink()));
	const dialog = page.getByRole('dialog', { name: ui['changelog.title'] });
	await dialog.getByRole('link', { name: ui['nav.setup'] }).click();
	await expect(page).toHaveURL(/\/setup\/?$/);
	await expect(dialog).toBeHidden();
});
