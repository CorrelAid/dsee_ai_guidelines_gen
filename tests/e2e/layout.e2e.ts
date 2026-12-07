/** Page layout and "missing" highlighting. */
import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { fillSetup, routes, sectionNavName, ui } from './helpers.ts';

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
	const link = page.locator('.page-lead').getByRole('link', { name: 'weiterführenden Links' });
	await expect(link).not.toHaveAttribute('target', '_blank');
	await link.click();
	await expect(page).toHaveURL(/\/links\/(\?[^#]*)?$/);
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

/** bottom of the text's last line before the field, and the text column's box */
async function textAround(field: Locator) {
	return field.evaluate((el) => {
		const p = el.closest('.p, p')!;
		const range = document.createRange();
		range.setStartBefore(p.firstChild!);
		range.setEndBefore(el);
		const rects = [...range.getClientRects()].filter((r) => r.width > 0);
		const col = p.getBoundingClientRect();
		return { lastLine: Math.max(...rects.map((r) => r.bottom)), left: col.left, width: col.width };
	});
}

for (const width of [1366, 390]) {
	test(`url field sits below the text, full width, whatever its length (#82, ${width}px)`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height: 900 });
		await page.goto(routes.section('grundregeln'));
		await page.getByRole('radio', { name: 'Liste an anderer Stelle' }).check();
		const field = page.getByRole('textbox', { name: 'Link zur Tool-Liste' });
		let first: { x: number; y: number } | undefined;
		for (const value of ['', 'https://x.org', `https://example.org/${'a/'.repeat(60)}liste`]) {
			await field.fill(value);
			const box = (await field.boundingBox())!;
			const text = await textAround(field);
			expect(box.y).toBeGreaterThanOrEqual(text.lastLine);
			expect(Math.abs(box.x - text.left)).toBeLessThanOrEqual(1);
			expect(Math.abs(box.width - text.width)).toBeLessThanOrEqual(1);
			first ??= { x: box.x, y: box.y };
			expect(box).toMatchObject(first);
		}
	});
}

test('a short text field stays inline in its sentence (#82)', async ({ page }) => {
	await page.goto(routes.section('bildung'));
	const field = page.getByRole('textbox', { name: 'Häufigkeit' });
	const box = (await field.boundingBox())!;
	const text = await textAround(field);
	expect(box.y).toBeLessThan(text.lastLine);
	expect(box.x).toBeGreaterThan(text.left + 1);
});

test('header: „Teilen“ and „Neu beginnen“; restart still asks first (#23)', async ({ page }) => {
	await page.goto(routes.setup);
	const header = page.locator('header.site-header');
	await expect(header.getByRole('button')).toHaveText([ui['share.button'], ui['action.restart']]);
	await header.getByRole('button', { name: ui['action.restart'] }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('header buttons fit on a narrow screen', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 700 });
	await page.goto(routes.setup);
	const buttons = page.locator('header.site-header').getByRole('button');
	await expect(buttons).toHaveCount(2);
	const rights = await buttons.evaluateAll((els) =>
		els.map((e) => e.getBoundingClientRect().right)
	);
	// they may wrap, but never run past the edge
	for (const right of rights) expect(right).toBeLessThanOrEqual(320);
});

test('selecting a step does not change pill widths (semibold current label)', async ({ page }) => {
	await page.goto(routes.setup);
	const nav = page.getByRole('navigation', { name: ui['nav.label'] });
	const widths = () =>
		nav.locator('li').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
	const onSetup = await widths();
	await nav.getByRole('link', { name: new RegExp(sectionNavName('grundregeln')) }).click();
	await expect(page).toHaveURL(/\/abschnitt\/grundregeln\//);
	expect(await widths()).toEqual(onSetup);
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
	await expect(page).toHaveURL(/\/(\?[^#]*)?$/);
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

test('logo picker: German button and status, keyboard focus shows on the button (#70)', async ({
	page
}) => {
	await page.goto(routes.download);
	await expect(page.getByText(ui['download.logoNone'])).toBeVisible();
	const input = page.getByLabel(ui['download.logoChoose'], { exact: true });
	await expect(input).toHaveAttribute('type', 'file');
	await expect(input).toHaveAccessibleDescription(new RegExp(`^${ui['download.logoNone']}`));
	const button = page.locator('label', { hasText: ui['download.logoChoose'] });
	// reachable with Tab (hidden, not removed): the ring is drawn on the label
	await input.focus();
	await page.keyboard.press('Shift+Tab');
	await page.keyboard.press('Tab');
	await expect(input).toBeFocused();
	await expect(button).toHaveCSS('outline-style', 'solid');

	// wrong type: error as before, still no logo
	await input.setInputFiles({
		name: 'notes.txt',
		mimeType: 'text/plain',
		buffer: Buffer.from('x')
	});
	await expect(page.locator('#logo-error')).toHaveText(ui['download.logoType']);
	await expect(page.getByText(ui['download.logoNone'])).toBeVisible();
});
