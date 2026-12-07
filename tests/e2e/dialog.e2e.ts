/** Confirmation dialogs: closing without confirming, and the action layout (#48). */
import { expect, test } from './fixtures.ts';
import { fillSetup, ORG_NAME, routes, startDownload, ui, variableLabel } from './helpers.ts';

test.use({ viewport: { width: 1366, height: 900 } });

test('✕ on the gap warning closes it without downloading', async ({ page }) => {
	let downloaded = false;
	page.on('download', () => (downloaded = true));
	await page.goto(routes.download);
	await startDownload(page, 'Word');
	const dialog = page.getByRole('dialog', { name: ui['download.gapsTitle'] });
	await expect(dialog).toBeVisible();

	await dialog.getByRole('button', { name: ui['action.close'] }).click();
	await expect(dialog).toHaveCount(0);
	// focus is back on the page, not lost
	await expect.poll(() => page.evaluate(() => document.activeElement !== document.body)).toBe(true);
	await page.waitForTimeout(500);
	expect(downloaded).toBe(false);
});

test('✕ on the restart dialog keeps the inputs and returns focus', async ({ page }) => {
	await fillSetup(page);
	const restart = page.locator('header.site-header').getByRole('button', {
		name: ui['action.restart']
	});
	await restart.click();
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('button', { name: ui['action.close'] }).click();
	await expect(dialog).toHaveCount(0);
	await expect(restart).toBeFocused();
	await expect(page.getByLabel(variableLabel('orgName'))).toHaveValue(ORG_NAME);
});

test('a click on the backdrop cancels, a drag out of the content does not', async ({ page }) => {
	await fillSetup(page);
	const restart = page.locator('header.site-header').getByRole('button', {
		name: ui['action.restart']
	});
	await restart.click();
	const dialog = page.getByRole('dialog');
	const box = (await dialog.boundingBox())!;

	// press inside the text, release on the backdrop: stays open
	const text = (await dialog.getByRole('paragraph').first().boundingBox())!;
	await page.mouse.move(text.x + 5, text.y + text.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x - 20, box.y + box.height / 2, { steps: 5 });
	await page.mouse.up();
	await expect(dialog).toBeVisible();

	// a plain click on the backdrop closes it, nothing reset
	await page.mouse.click(box.x - 20, box.y + box.height / 2);
	await expect(dialog).toHaveCount(0);
	await expect(page.getByLabel(variableLabel('orgName'))).toHaveValue(ORG_NAME);
});

test('gap warning: buttons on one row, title clear of the ✕', async ({ page }) => {
	await page.goto(routes.download);
	await startDownload(page, 'Word');
	const dialog = page.getByRole('dialog', { name: ui['download.gapsTitle'] });
	const cancel = (await dialog.getByRole('button', { name: ui['action.cancel'] }).boundingBox())!;
	const anyway = (await dialog.getByRole('button', { name: ui['download.anyway'] }).boundingBox())!;
	expect(Math.abs(cancel.y - anyway.y)).toBeLessThan(1);
	expect(anyway.x).toBeGreaterThan(cancel.x);
	// the link sits left of the buttons
	const link = (await dialog.getByRole('link', { name: ui['download.gapsReview'] }).boundingBox())!;
	expect(link.x).toBeLessThan(cancel.x);

	const close = (await dialog.getByRole('button', { name: ui['action.close'] }).boundingBox())!;
	const title = await dialog
		.getByRole('heading')
		.evaluate(
			(h) => h.getBoundingClientRect().right - parseFloat(getComputedStyle(h).paddingRight)
		);
	expect(title).toBeLessThanOrEqual(close.x);
});

test('narrow screen: dialog buttons stack at full width', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 700 });
	await page.goto(routes.download);
	await startDownload(page, 'Word');
	const dialog = page.getByRole('dialog', { name: ui['download.gapsTitle'] });
	const cancel = (await dialog.getByRole('button', { name: ui['action.cancel'] }).boundingBox())!;
	const anyway = (await dialog.getByRole('button', { name: ui['download.anyway'] }).boundingBox())!;
	expect(anyway.y).toBeGreaterThan(cancel.y);
	expect(Math.abs(cancel.width - anyway.width)).toBeLessThan(1);
	const box = (await dialog.boundingBox())!;
	expect(box.x + box.width).toBeLessThanOrEqual(320);
});

test('destructive dialogs confirm in red, the others in the primary colour (#70)', async ({
	page
}) => {
	const confirm = (name: string) =>
		page.getByRole('dialog').getByRole('button', { name, exact: true });

	await fillSetup(page);
	await page
		.locator('header.site-header')
		.getByRole('button', { name: ui['action.restart'] })
		.click();
	await expect(confirm(ui['action.restart'])).toHaveClass(/\bprimary\b.*\bdanger\b/);
	await page.keyboard.press('Escape');

	await page.goto(routes.section('grundregeln'));
	const reset = page.getByRole('button', { name: ui['action.resetSection'] });
	// the trigger is red too (quiet danger), with the same icon as „Neu beginnen“
	await expect(reset).toHaveClass(/\bquiet\b.*\bdanger\b/);
	await expect(reset.locator('svg')).toHaveCount(1);
	await reset.click();
	await expect(confirm(ui['action.resetSection'])).toHaveClass(/\bprimary\b.*\bdanger\b/);
	await page.keyboard.press('Escape');

	await page.goto(routes.download);
	await startDownload(page, 'Word');
	await expect(confirm(ui['download.anyway'])).toHaveClass(/\bprimary\b/);
	await expect(confirm(ui['download.anyway'])).not.toHaveClass(/\bdanger\b/);
});

test('the ✕ names itself in a tooltip on hover and keyboard focus; Escape still closes', async ({
	page
}) => {
	await fillSetup(page);
	const restart = page.locator('header.site-header').getByRole('button', {
		name: ui['action.restart']
	});
	await restart.click();
	const dialog = page.getByRole('dialog');
	const close = dialog.getByRole('button', { name: ui['action.close'] });
	await expect(close).not.toHaveAttribute('title');
	const tooltip = page.locator('.tooltip', { hasText: ui['action.close'] });

	await close.hover();
	await expect(tooltip).toBeVisible();
	// rendered inside the modal (top layer), so the backdrop doesn't cover it
	expect(await tooltip.evaluate((el) => !!el.closest('dialog'))).toBe(true);
	// … and the dialog box doesn't clip it (it sits above the ✕, outside the box)
	expect(
		await tooltip.evaluate((el) => {
			const r = el.getBoundingClientRect();
			const hit = document.elementFromPoint(r.left + r.width / 2, r.top + 2);
			return !!hit && el.contains(hit);
		})
	).toBe(true);
	await page.mouse.move(0, 0);
	await expect(tooltip).toHaveCount(0);

	// keyboard: Abbrechen (initial focus) → confirm → ✕
	await expect(dialog.getByRole('button', { name: ui['action.cancel'] })).toBeFocused();
	await page.keyboard.press('Tab');
	await page.keyboard.press('Tab');
	await expect(close).toBeFocused();
	await expect(tooltip).toBeVisible();

	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);
	await expect(restart).toBeFocused();
});
