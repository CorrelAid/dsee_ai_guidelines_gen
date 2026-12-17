/**
 * User flows against the UI.
 *
 * Locators use roles and accessible names: UI strings from ui/de.json, content strings from
 * content/de/ (praeambel, grundregeln, datenschutz, …).
 */
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import {
	content,
	copied,
	docxText,
	downloadAs,
	downloadBytes,
	fillSetup,
	isOwnOrigin,
	ORG_NAME,
	pdfText,
	recordClipboard,
	ROLE,
	routes,
	sectionNavName,
	startDownload,
	STORAGE_KEY,
	ui,
	variableLabel
} from './helpers.ts';

/** Text of a block that is selected by default (praeambel.zweck, toggle default true). */
const SELECTED_BLOCK = 'Zweck der Nutzung';
// accessible name = variant label (its text contains an inline <select>, so it isn't part of the label)
const NUR_LISTE = /Nur diese Tools erlaubt/;
// accessible name = option title; its text is the description
const ANDERE_MINDEST = /Mit Mindestanforderungen/;

const squash = (s: string) => s.replace(/[\s­-]+/g, '');

/** Press Tab until `target` has focus (fails after `max` presses). */
async function tabTo(page: Page, target: Locator, max = 60): Promise<void> {
	for (let i = 0; i < max; i++) {
		if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
		await page.keyboard.press('Tab');
	}
	throw new Error(`could not reach ${target} with Tab`);
}

/** A share link written by hand: readable parameters, everything else stays at the default. */
const shareLink = (params: string) => `?v=${content.meta.version}&${params}`;

async function savedState(page: Page): Promise<string> {
	return (await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)) ?? '';
}

test.describe('flows (stream D UI)', () => {
	test('full flow with defaults: intro → setup → sections → review → PDF + DOCX', async ({
		page,
		context,
		baseURL
	}) => {
		const origin = new URL(baseURL!).origin;
		const foreign: string[] = [];
		context.on('request', (r) => {
			if (!isOwnOrigin(r.url(), origin)) foreign.push(r.url());
		});

		await page.goto(routes.intro);
		await expect(page.getByText('Willkommen beim Generator für KI-Leitlinien')).toBeVisible();
		await page.getByRole('link', { name: ui['nav.setup'] }).first().click();
		await expect(page).toHaveURL(/\/setup\/(\?[^#]*)?$/);

		await fillSetup(page);

		for (const section of content.sections) {
			// Stepper: <ol> of links with the section's nav title.
			await page
				.getByRole('link', { name: sectionNavName(section.id) })
				.first()
				.click();
			await expect(page).toHaveURL(new RegExp(`/abschnitt/${section.id}/(\\?[^#]*)?$`));
			await expect(page.getByRole('heading', { name: section.title, level: 1 })).toBeVisible();
			await expect(
				page.getByRole('link', { name: sectionNavName(section.id) }).first()
			).toHaveAttribute('aria-current', 'step');
		}

		await page.getByRole('link', { name: ui['nav.review'] }).first().click();
		await expect(page).toHaveURL(/\/pruefen\/(\?[^#]*)?$/);
		await expect(page.getByRole('main').getByText(ORG_NAME).first()).toBeVisible();
		await expect(page.getByRole('main').getByText(SELECTED_BLOCK).first()).toBeVisible();

		await page.getByRole('link', { name: ui['nav.download'] }).first().click();
		await expect(page).toHaveURL(/\/download\/(\?[^#]*)?$/);

		const pdf = await downloadAs(page, 'PDF');
		expect(pdf.suggestedFilename()).toMatch(/^KI-Leitlinie_.+\.pdf$/);
		const pdfBody = squash(await pdfText(await downloadBytes(pdf)));
		expect(pdfBody).toContain(squash(ORG_NAME));
		expect(pdfBody).toContain(squash(SELECTED_BLOCK));

		const docx = await downloadAs(page, 'Word');
		expect(docx.suggestedFilename()).toMatch(/^KI-Leitlinie_.+\.docx$/);
		const docxBody = squash(await docxText(await downloadBytes(docx)));
		expect(docxBody).toContain(squash(ORG_NAME));
		expect(docxBody).toContain(squash(SELECTED_BLOCK));

		// Lazy renderers (fonts, wasm, …) must not come from a CDN either.
		expect(foreign).toEqual([]);
	});

	test('PDF export works offline after the first export (wasm runtime cache)', async ({
		page,
		context
	}) => {
		test.slow(); // two Typst compiles plus the first wasm download
		await fillSetup(page);
		await page.goto(routes.download);
		// Wait for the service worker before the first export so it sees the wasm request.
		await page.evaluate(async () => {
			await navigator.serviceWorker.ready;
		});
		const first = await downloadAs(page, 'PDF'); // fetches + caches the typst wasm
		expect(first.suggestedFilename()).toMatch(/\.pdf$/);
		expect(
			await page.evaluate(async () => (await (await caches.open('wasm')).keys()).length)
		).toBeGreaterThan(0);

		// the settings are in the query: the precached page must still match it offline
		await expect(page).toHaveURL(/\?v=.*orgName=/);
		await context.setOffline(true);
		try {
			await page.reload();
			const second = await downloadAs(page, 'PDF');
			expect(squash(await pdfText(await downloadBytes(second)))).toContain(squash(ORG_NAME));
		} finally {
			await context.setOffline(false);
		}
	});

	test('reload restores state (localStorage autosave)', async ({ page }) => {
		await fillSetup(page);
		await expect.poll(() => savedState(page)).toContain(ORG_NAME); // autosave is debounced
		await page.reload();
		await expect(page.getByLabel(variableLabel('orgName'))).toHaveValue(ORG_NAME);
		await expect(page.getByLabel(variableLabel('responsibleRole'))).toHaveValue(ROLE);
	});

	test('„Teilen“ → „Neu beginnen“ → opening the link restores the state (#23)', async ({
		page
	}) => {
		await recordClipboard(page);
		await fillSetup(page);
		await page.goto(routes.section('grundregeln'));
		await page.getByRole('radio', { name: NUR_LISTE }).check();

		await page.getByRole('button', { name: ui['share.button'] }).click();
		// the button confirms, like „Text kopieren“ (no notice)
		await expect(page.getByRole('button', { name: ui['share.copied'] })).toBeVisible();
		const link = (await copied(page)).at(-1)?.['text/plain'] ?? '';
		// readable: only what differs from the defaults
		const query =
			`?v=${content.meta.version}&orgName=${ORG_NAME.replace(/ /g, '+')}` +
			`&responsibleRole=${encodeURIComponent(ROLE)}&grundregeln.verbindlichkeit=nur-liste`;
		expect(new URL(link).search).toBe(query);

		await page.getByRole('button', { name: ui['action.restart'] }).click();
		await page.getByRole('dialog').getByRole('button', { name: ui['action.restart'] }).click();
		await page.goto(routes.setup);
		await expect(page.getByLabel(variableLabel('orgName'))).toHaveValue('');
		// back at the defaults: a clean address
		await expect(page).toHaveURL((url) => url.search === '');

		// nothing of their own left: the link is loaded without asking, and stays in the address bar
		await page.goto(link);
		await expect(page.getByText(ui['share.loaded'])).toBeVisible();
		await expect(page).toHaveURL((url) => url.search === query);
		await page.goto(routes.setup);
		await expect(page.getByLabel(variableLabel('orgName'))).toHaveValue(ORG_NAME);
		await page.goto(routes.section('grundregeln'));
		await expect(page.getByRole('radio', { name: NUR_LISTE })).toBeChecked();
	});

	test('a link over own work asks first; cancel keeps the own work (#23)', async ({ page }) => {
		const shared = shareLink('orgName=Verein+aus+dem+Link');
		await fillSetup(page);
		await expect.poll(() => savedState(page)).toContain(ORG_NAME);

		await page.goto(routes.setup + shared);
		const dialog = page.getByRole('dialog', { name: ui['share.confirmTitle'] });
		await expect(dialog).toBeVisible();
		await dialog.getByRole('button', { name: ui['action.cancel'] }).click();
		await expect(dialog).toBeHidden();
		await expect(page.getByLabel(variableLabel('orgName'))).toHaveValue(ORG_NAME);
		// the address bar shows the own state again
		await expect(page).toHaveURL(/orgName=Testverein/);

		await page.goto(routes.setup + shared);
		await page
			.getByRole('dialog', { name: ui['share.confirmTitle'] })
			.getByRole('button', { name: ui['share.confirmAction'] })
			.click();
		await expect(page.getByLabel(variableLabel('orgName'))).toHaveValue('Verein aus dem Link');
		await expect(page).toHaveURL(/orgName=Verein\+aus\+dem\+Link/);
	});

	test('the address bar follows every change, keeps it across steps, and reloads silently', async ({
		page
	}) => {
		await page.goto(routes.setup);
		await expect(page).toHaveURL((url) => url.search === '');
		await fillSetup(page);
		await expect(page).toHaveURL(/orgName=Testverein\+Musterstadt\+e\.V\./);

		// internal links drop the query; it comes back after the step change
		await page
			.getByRole('navigation', { name: ui['nav.label'] })
			.getByRole('link', { name: new RegExp(sectionNavName('grundregeln')) })
			.click();
		await expect(page).toHaveURL(/\/abschnitt\/grundregeln\/\?v=.*orgName=Testverein/);
		await page.getByRole('radio', { name: NUR_LISTE }).check();
		await expect(page).toHaveURL(/grundregeln\.verbindlichkeit=nur-liste/);

		// typing creates no back-button steps: one back goes to the setup step
		await page.goBack();
		await expect(page).toHaveURL(/\/setup\//);
		await page.goForward();

		// own URL: no confirmation on reload
		await page.reload();
		await expect(page.getByRole('dialog')).toHaveCount(0);
		await expect(page.getByRole('radio', { name: NUR_LISTE })).toBeChecked();
	});

	test('the date follows the day until set by hand; it can go back to automatic', async ({
		page
	}) => {
		const today = await page.evaluate(() => {
			const d = new Date();
			const p = (n: number) => String(n).padStart(2, '0');
			return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
		});
		await fillSetup(page);
		const date = page.getByLabel(variableLabel('date'));
		await expect(date).toHaveValue(today);
		await expect(page.getByText(ui['setup.dateAuto'])).toBeVisible();
		await expect(page).toHaveURL(/orgName=/);
		expect(page.url()).not.toContain('date=');

		await date.fill('2026-01-31');
		await expect(page).toHaveURL(/date=2026-01-31/);
		await page.getByRole('button', { name: ui['setup.dateToday'] }).click();
		await expect(date).toHaveValue(today);
		await expect(page.getByText(ui['setup.dateAuto'])).toBeVisible();
		await expect(page).toHaveURL((url) => !url.search.includes('date='));
	});

	test('a damaged link shows a notice and changes nothing', async ({ page }) => {
		await page.goto(routes.setup + shareLink('orgName=%E0%A4%A'));
		await expect(page.getByText(/Der Link konnte nicht geladen werden/)).toBeVisible();
		await expect(page.getByLabel(variableLabel('orgName'))).toHaveValue('');
		await expect(page).toHaveURL((url) => url.search === '');
	});

	test('tool list: recommend or allow only, list under the choice, optional extras', async ({
		page
	}) => {
		await page.goto(routes.section('grundregeln'));
		const main = page.getByRole('main');
		// default: recommend the listed tools; other tools with minimum requirements
		await expect(page.getByRole('radio', { name: /Tools empfehlen/ })).toBeChecked();
		await expect(page.getByRole('radio', { name: ANDERE_MINDEST })).toBeChecked();
		await expect(
			page.getByRole('textbox', { name: 'Empfohlene Tools', exact: true })
		).toBeVisible();
		// a list of excluded tools is available while tools are only recommended
		await expect(
			page.getByRole('checkbox', { name: /Tools, die nicht genutzt werden sollen/ })
		).toBeEnabled();

		await page.getByRole('radio', { name: NUR_LISTE }).check();
		await expect(page.getByRole('textbox', { name: 'Erlaubte Tools', exact: true })).toBeVisible();
		// options of the other variant stay visible, but disabled
		await expect(page.getByRole('radio', { name: ANDERE_MINDEST })).toBeDisabled();
		await expect(
			page.getByRole('checkbox', { name: /Tools, die nicht genutzt werden sollen/ })
		).toBeDisabled();

		await page.goto(routes.review);
		await expect(
			main.getByText(/dürfen nur die KI-Tools von unserer Tool-Liste/).first()
		).toBeVisible();
		await expect(main.getByText(/Erlaubt sind:/).first()).toBeVisible();
		await expect(main.getByText(/Andere KI-Tools dürfen genutzt werden/)).toHaveCount(0);

		// list kept elsewhere: link instead of the enumerated tools
		await page.goto(routes.section('grundregeln'));
		await page.getByRole('checkbox', { name: 'Liste an anderer Stelle' }).check();
		await page.goto(routes.review);
		await expect(main.getByText(/Tool-Liste ist einsehbar unter/).first()).toBeVisible();
		await expect(main.getByText(/Erlaubt sind:/)).toHaveCount(0);
	});

	test('setup can be completed with the keyboard only', async ({ page }) => {
		await page.goto(routes.setup);
		const org = page.getByLabel(variableLabel('orgName'));
		const role = page.getByLabel(variableLabel('responsibleRole'));

		await tabTo(page, org);
		await page.keyboard.type(ORG_NAME);
		await tabTo(page, role);
		await page.keyboard.type(ROLE);

		// Radio group: Tab lands on the checked radio (default star), arrows change the choice.
		const star = page.getByRole('radio', { name: /Sternchen/ });
		await tabTo(page, star);
		await page.keyboard.press('ArrowDown');
		await expect(page.getByRole('radio', { name: /Doppelpunkt/ })).toBeChecked();

		// Visible focus indicator on the focused control.
		const outline = await page.evaluate(() => {
			const s = getComputedStyle(document.activeElement as Element);
			return `${s.outlineStyle} ${s.outlineWidth} ${s.boxShadow}`;
		});
		expect(outline).not.toMatch(/^none 0px none$/);

		// Move on to the first section with the keyboard: the „Weiter“ link after the form.
		// (Tab only moves forward; Firefox doesn't wrap around to the stepper at the top.)
		const next = page
			.getByRole('navigation', { name: ui['nav.prevnext'] })
			.getByRole('link', { name: new RegExp(sectionNavName(content.sections[0].id)) });
		await tabTo(page, next);
		await page.keyboard.press('Enter');
		await expect(page).toHaveURL(new RegExp(`/abschnitt/${content.sections[0].id}/(\\?[^#]*)?$`));

		await page.goto(routes.setup);
		await expect(org).toHaveValue(ORG_NAME);
		await expect(role).toHaveValue(ROLE);
	});

	test('gap warning dialog before download (never blocks)', async ({ page }) => {
		// Fresh state: org name and role empty → gaps.
		await page.goto(routes.download);
		await startDownload(page, 'PDF');

		const dialog = page.getByRole('dialog');
		await expect(dialog).toBeVisible();
		await expect(dialog).toContainText(/Lücke|offen|ausgefüllt/i);
		await expect(dialog).toContainText(variableLabel('orgName'));

		// Cancel closes the dialog without a download …
		await dialog.getByRole('button', { name: /abbrechen|zurück|ergänzen/i }).click();
		await expect(dialog).toBeHidden();

		// … and „trotzdem herunterladen“ still produces the file.
		await startDownload(page, 'PDF');
		const downloadPromise = page.waitForEvent('download');
		await page
			.getByRole('dialog')
			.getByRole('button', { name: /trotzdem|herunterladen/i })
			.click();
		const download = await downloadPromise;
		expect(download.suggestedFilename()).toMatch(/\.pdf$/);
		// Gap labels are highlighted as [label] in the output.
		expect(await pdfText(await downloadBytes(download))).toContain('Name der Organisation');
	});

	test('open points: gaps of one step share a row; the step name links to the step (#46, #70)', async ({
		page
	}) => {
		// Fresh state: org name and role (both in „Basisinformationen“) are gaps.
		for (const route of [routes.review, routes.download]) {
			await page.goto(route);
			const points = page.getByRole('region', { name: ui['review.issues'] });
			const setupRow = points
				.getByRole('listitem')
				.filter({ hasText: `${ui['nav.setup']}:` })
				.filter({ has: page.getByRole('list') });
			await expect(setupRow).toHaveCount(1);
			await expect(setupRow).toContainText(variableLabel('orgName'));
			await expect(setupRow).toContainText('Rolle/Stelle');
			const stepLink = setupRow.getByRole('link', {
				name: ui['issue.openStep'].replace('{step}', ui['nav.setup']),
				exact: true
			});
			await expect(stepLink).toHaveCount(1);
			await expect(stepLink).toHaveText(ui['nav.setup']);
			await expect(setupRow.getByRole('link', { name: /bearbeiten/ })).toHaveCount(0);
		}

		// Each gap label jumps straight to its field …
		const points = page.getByRole('region', { name: ui['review.issues'] });
		const label = variableLabel('orgName');
		await points
			.getByRole('link', { name: ui['doc.gapLink'].replace('{label}', label), exact: true })
			.click();
		await expect(page).toHaveURL(/\/setup\/#var-orgName$/);
		await expect(page.getByLabel(label)).toBeVisible();

		// … and the step name opens the step.
		await page.goto(routes.review);
		await page
			.getByRole('region', { name: ui['review.issues'] })
			.getByRole('link', { name: ui['issue.openStep'].replace('{step}', ui['nav.setup']) })
			.click();
		await expect(page).toHaveURL(/\/setup\/$/);
	});
});

test.describe('Start entry in the stepper', () => {
	test('„Start“ leads back to the intro page from a section', async ({ page }) => {
		await page.goto(routes.section('praeambel'));
		const stepper = page.getByRole('navigation', { name: ui['nav.label'] });
		const start = stepper.getByRole('link', { name: ui['nav.intro'], exact: true });
		await expect(start).toBeVisible();
		await expect(start).not.toHaveAttribute('aria-current', 'step');
		await start.click();
		await expect(page).toHaveURL(/\/(\?[^#]*)?$/);
		await expect(start).toHaveAttribute('aria-current', 'step');
	});
});
