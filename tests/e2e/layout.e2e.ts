/** Page layout and "missing" highlighting. */
import { expect, test } from './fixtures.ts';
import { fillSetup, routes, ui } from './helpers.ts';

test.use({ viewport: { width: 1366, height: 900 } });

test('short pages fill the window: footer sits at the bottom', async ({ page }) => {
	await page.goto('datenschutz/');
	const footer = await page.locator('footer.site-footer').boundingBox();
	expect(Math.round(footer!.y + footer!.height)).toBeGreaterThanOrEqual(900 - 1);
});

test('footer links CorrelAid, no privacy line', async ({ page }) => {
	await page.goto(routes.setup);
	const footer = page.locator('footer.site-footer');
	await expect(footer.getByRole('link', { name: 'CorrelAid' })).toHaveAttribute(
		'href',
		'https://correlaid.org'
	);
	await expect(footer).not.toContainText('Alles bleibt in eurem Browser');
});

test('start page links „weiterführenden Links“ to the links page in the same tab (#28)', async ({
	page
}) => {
	await page.goto('./');
	const link = page.locator('.intro').getByRole('link', { name: 'weiterführenden Links' });
	await expect(link).not.toHaveAttribute('target', '_blank');
	await link.click();
	await expect(page).toHaveURL(/\/links\/$/);
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('an empty field is only marked as missing when its option is chosen', async ({ page }) => {
	await page.goto(routes.section('transparenz'));
	const field = page.getByRole('textbox', { name: /Eigene Regelung/ });
	await expect(field).not.toHaveClass(/\bempty\b/);
	await page.getByRole('radio', { name: 'Eigene Regelung', exact: true }).check();
	await expect(field).toHaveClass(/\bempty\b/);
	await field.fill('Wir kennzeichnen mit dem Hinweis „mit KI erstellt“.');
	await expect(field).not.toHaveClass(/\bempty\b/);
});

test('„Fortschritt“: save, load and restart are visible buttons, explained (#25, #26)', async ({
	page
}) => {
	await page.goto(routes.setup);
	const progress = page.getByRole('group', { name: ui['progress.label'] });
	await expect(progress.getByRole('button')).toHaveText([
		ui['progress.save'],
		ui['progress.load'],
		ui['action.restart']
	]);
	// „Laden“ opens the file picker
	const chooser = page.waitForEvent('filechooser');
	await progress.getByRole('button', { name: ui['progress.load'] }).click();
	await chooser;
	// „Neu beginnen“ still asks first
	await progress.getByRole('button', { name: ui['action.restart'] }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	// short explanation, collapsed by default
	await page.getByText(ui['progress.helpSummary']).click();
	await expect(page.getByText(/nichts wird an einen Server geschickt/)).toBeVisible();
});

test('„Fortschritt“ buttons fit on a narrow screen', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 700 });
	await page.goto(routes.setup);
	const buttons = page.getByRole('group', { name: ui['progress.label'] }).getByRole('button');
	await expect(buttons).toHaveCount(3);
	const rights = await buttons.evaluateAll((els) =>
		els.map((e) => e.getBoundingClientRect().right)
	);
	// they may wrap, but never run past the edge
	for (const right of rights) expect(right).toBeLessThanOrEqual(320);
});

test('step count badges do not change pill widths (no reflow, #32)', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 800 });
	await page.goto(routes.setup);
	const nav = page.getByRole('navigation', { name: ui['nav.label'] });
	const pill = nav.getByRole('link', { name: new RegExp(ui['nav.setup']) });
	await expect(pill).toContainText(/offen/);
	// page coordinates: filling the form may scroll the window
	const before = await nav
		.locator('li')
		.evaluateAll((els) =>
			els.map((e) => [
				Math.round(e.getBoundingClientRect().left),
				Math.round(e.getBoundingClientRect().top + window.scrollY)
			])
		);
	const widthBefore = (await pill.boundingBox())!.width;
	await fillSetup(page);
	await expect(pill).not.toContainText(/offen/);
	expect((await pill.boundingBox())!.width).toBe(widthBefore);
	const after = await nav
		.locator('li')
		.evaluateAll((els) =>
			els.map((e) => [
				Math.round(e.getBoundingClientRect().left),
				Math.round(e.getBoundingClientRect().top + window.scrollY)
			])
		);
	expect(after).toEqual(before);
});

test('the title in the header links to the start page (#38)', async ({ page }) => {
	await page.goto(routes.setup);
	const brand = page.locator('header.site-header').getByRole('link', { name: ui['app.title'] });
	await expect(brand).not.toHaveAttribute('aria-current');
	await brand.click();
	await expect(page).toHaveURL(/\/$/);
	await expect(brand).toHaveAttribute('aria-current', 'page');
});

test('stepper: numbers for fill-in steps, icons for the others, ✓ after leaving a done step (#29)', async ({
	page
}) => {
	await page.goto(routes.setup);
	const nav = page.getByRole('navigation', { name: ui['nav.label'] });
	const num = (name: string) => nav.getByRole('link', { name: new RegExp(name) }).locator('.num');
	await expect(num(ui['nav.setup'])).toHaveText('1');
	for (const name of [ui['nav.review'], ui['nav.download']]) {
		await expect(num(name)).toHaveText('');
		await expect(num(name).locator('svg')).toHaveCount(1);
	}
	// done: ✓ instead of the number, but only after leaving the step; the count badge goes away
	const setup = nav.getByRole('link', { name: new RegExp(ui['nav.setup']) });
	await expect(setup.locator('.badge')).toContainText(/offen/);
	await fillSetup(page);
	await expect(setup.locator('.badge')).toHaveCount(0);
	await expect(num(ui['nav.setup'])).toHaveText('1');
	await nav.getByRole('link', { name: new RegExp(ui['nav.review']) }).click();
	await expect(num(ui['nav.setup'])).toHaveText('✓');
	await expect(setup).toHaveAccessibleName(new RegExp(ui['step.done']));
});
