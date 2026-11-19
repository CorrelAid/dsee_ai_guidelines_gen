/** Desktop: the preview card's top edge lines up with the first card of the form. */
import { expect, test } from './fixtures.ts';
import { routes } from './helpers.ts';

test.use({ viewport: { width: 1366, height: 900 } });

for (const [name, path, anchor] of [
	['section', routes.section('datenschutz'), 'main [id^="b-"]'],
	['section with intro', routes.section('praeambel'), 'main .intro'],
	['setup', routes.setup, 'main .field']
] as const) {
	test(`preview top aligns with first card (${name})`, async ({ page }) => {
		await page.goto(path);
		const aside = page.locator('aside.preview');
		await expect(aside).toBeVisible();
		await expect
			.poll(async () => {
				const a = await aside.boundingBox();
				const c = await page.locator(anchor).first().boundingBox();
				return Math.abs((a?.y ?? 0) - (c?.y ?? 999));
			})
			.toBeLessThanOrEqual(1);
		// the title uses the free space above the preview: one line at this width
		const h1 = await page.locator('main h1').boundingBox();
		const lineHeight = await page
			.locator('main h1')
			.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
		expect(h1!.height).toBeLessThan(lineHeight * 1.5);
		await page.screenshot({ path: `test-results/preview-align-${name}.png` });
	});
}
