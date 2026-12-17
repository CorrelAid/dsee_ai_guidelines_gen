/** Page layout and "missing" highlighting. */
import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { expectNoAxeViolations } from './axe.ts';
import {
	content,
	fillSetup,
	routes,
	sectionNavName,
	ui,
	variableLabel,
	waitForHydration
} from './helpers.ts';

test.use({ viewport: { width: 1366, height: 900 } });

test('short pages fill the window: footer sits at the bottom', async ({ page }) => {
	await page.goto('datenschutz/');
	const footer = await page.locator('footer.site-footer').boundingBox();
	expect(Math.round(footer!.y + footer!.height)).toBeGreaterThanOrEqual(900 - 1);
});

test('footer links CorrelAid and the source code, no privacy line', async ({ page }) => {
	await page.goto(routes.setup);
	const footer = page.locator('footer.site-footer');
	await expect(footer.getByRole('link', { name: 'CorrelAid' })).toHaveAttribute(
		'href',
		'https://correlaid.org'
	);
	await expect(footer.getByRole('link', { name: 'Quellcode auf GitHub' })).toHaveAttribute(
		'href',
		'https://github.com/CorrelAid/dsee_ai_guidelines_gen'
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
		await page.getByRole('checkbox', { name: 'Liste an anderer Stelle' }).check();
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
	// the step button counts too: none may run past the edge
	const buttons = page.locator('header.site-header').getByRole('button');
	await expect(buttons).toHaveCount(3);
	const rights = await buttons.evaluateAll((els) =>
		els.map((e) => e.getBoundingClientRect().right)
	);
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
	await waitForHydration(page);
	const nav = page.getByRole('navigation', { name: ui['nav.label'] });
	// narrow screen: the pills are behind the collapsed step button
	await nav.getByRole('button', { expanded: false }).click();
	const pill = nav.getByRole('link', { name: new RegExp(ui['nav.setup']) });
	await expect(pill).toContainText(/offen/);
	// page coordinates: filling the form may scroll the window
	const before = await nav
		.locator('li')
		.evaluateAll((els) =>
			els.map((e) => [
				e.getBoundingClientRect().left,
				e.getBoundingClientRect().top + window.scrollY
			])
		);
	const widthBefore = (await pill.boundingBox())!.width;
	// fill in place (fillSetup reloads, which closes the list)
	await page.getByLabel(variableLabel('orgName')).fill('Beispielverein');
	await page.getByLabel(variableLabel('responsibleRole')).fill('Vorstand');
	await expect(pill).not.toContainText(/offen/);
	expect((await pill.boundingBox())!.width).toBe(widthBefore);
	const after = await nav
		.locator('li')
		.evaluateAll((els) =>
			els.map((e) => [
				e.getBoundingClientRect().left,
				e.getBoundingClientRect().top + window.scrollY
			])
		);
	// raw positions: the mobile step button can be x.5 px tall, so the pills sit on half pixels and
	// rounding flips when the page scrolls by a fraction while typing; real reflow moves ≥ 1 px
	expect(after).toHaveLength(before.length);
	after.forEach(([x, y], i) => {
		expect(Math.abs(x - before[i][0])).toBeLessThan(1);
		expect(Math.abs(y - before[i][1])).toBeLessThan(1);
	});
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

test.describe('narrow screen (375 px): compact header and collapsed steps', () => {
	test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });

	test('title and the icon-only „Teilen“ / „Neu beginnen“ share one line', async ({ page }) => {
		await page.goto(routes.setup);
		const header = page.locator('header.site-header');
		const title = (await header.getByRole('link', { name: ui['app.title'] }).boundingBox())!;
		for (const name of [ui['share.button'], ui['action.restart']]) {
			const button = header.getByRole('button', { name, exact: true });
			await expect(button).toBeVisible();
			const box = (await button.boundingBox())!;
			// same line: vertically overlapping the title, right of it, inside the window
			expect(box.y).toBeLessThan(title.y + title.height);
			expect(box.y + box.height).toBeGreaterThan(title.y);
			expect(box.x).toBeGreaterThanOrEqual(title.x + title.width);
			expect(box.x + box.width).toBeLessThanOrEqual(375);
			// touch target (WCAG 2.5.8 needs 24 px)
			expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
			// icon only: the label is visually hidden
			expect(await button.evaluate((b) => b.getBoundingClientRect().width)).toBeLessThan(60);
		}
		await header.getByRole('button', { name: ui['action.restart'] }).click();
		await expect(page.getByRole('dialog')).toBeVisible();
		// no tooltip on touch screens
		await expect(page.locator('.tooltip')).toHaveCount(0);
	});

	test('steps: collapsed to the current step, open the list, choosing a step closes it', async ({
		page,
		browserName
	}) => {
		// Playwright's Firefox crashes the page in about half the runs here (#103)
		test.skip(browserName === 'firefox', 'Playwright-Firefox page crash, #103');
		await page.goto(routes.section('grundregeln'));
		await waitForHydration(page);
		const nav = page.getByRole('navigation', { name: ui['nav.label'] });
		const toggle = nav.getByRole('button');
		const n = content.sections.findIndex((s) => s.id === 'grundregeln') + 2;
		const total = content.sections.length + 1;
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(toggle).toContainText(
			ui['nav.current']
				.replace('{n}', String(n))
				.replace('{total}', String(total))
				.replace('{title}', sectionNavName('grundregeln'))
		);
		// open points of all steps (fresh start: Basisinformationen + Grundregeln)
		await expect(toggle).toContainText(/\d+ offen/);
		await expect(toggle).toHaveAccessibleName(/\(\d+ offene Punkte\)$/);
		await expect(nav.getByRole('link')).toHaveCount(0);
		await expectNoAxeViolations(page);

		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
		// Start, setup, every section, Prüfen, Fertigstellen
		await expect(nav.getByRole('link')).toHaveCount(content.sections.length + 4);
		await expect(
			nav.getByRole('link', { name: new RegExp(sectionNavName('grundregeln')) })
		).toHaveAttribute('aria-current', 'step');
		await expectNoAxeViolations(page);

		// Escape closes and returns focus to the button
		await nav.getByRole('link', { name: ui['nav.review'] }).focus();
		await page.keyboard.press('Escape');
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(toggle).toBeFocused();

		await toggle.click();
		await nav.getByRole('link', { name: ui['nav.review'] }).click();
		await expect(page).toHaveURL(/\/pruefen\//);
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(nav.getByRole('link')).toHaveCount(0);
		// steps without a number: just their name
		await expect(toggle.locator('.label')).toHaveText(ui['nav.review']);
	});
});
