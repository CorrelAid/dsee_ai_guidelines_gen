/**
 * ARIA snapshots: what assistive technology gets for the key UI states (roles, accessible names,
 * checked/level states). Inline templates, partial matching: a template lists only what matters,
 * children in order but not exhaustively, regex (/…/) for counts and dates. To see the full tree
 * of a locator, log `await locator.ariaSnapshot()`.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import {
	fillSetup,
	ORG_NAME,
	recordClipboard,
	ROLE,
	routes,
	ui,
	variableLabel
} from './helpers.ts';

const stepper = (page: Page) => page.getByRole('navigation', { name: ui['nav.label'] });
const header = (page: Page) => page.locator('header.site-header');

test.describe('stepper', () => {
	test('fresh start: open points as count in the link name', async ({ page }) => {
		await page.goto(routes.setup);
		await expect(stepper(page)).toMatchAriaSnapshot(`
			- navigation "${ui['nav.label']}":
			  - list:
			    - listitem:
			      - link "${ui['nav.intro']}"
			    - listitem:
			      - link /^Basisinformationen \\(\\d+ offene Punkte\\)$/
			    - listitem:
			      - link "Präambel"
			    - listitem:
			      - link /^Grundregeln \\(1 offener Punkt\\)$/
			    - listitem:
			      - link "${ui['nav.review']}"
			    - listitem:
			      - link "${ui['nav.download']}"
		`);
		await expect(stepper(page).getByRole('link', { name: /^Basisinformationen/ })).toHaveAttribute(
			'aria-current',
			'step'
		);
	});

	test('setup filled in and left: „erledigt“ instead of the count', async ({ page }) => {
		await fillSetup(page);
		await page.goto(routes.section('grundregeln'));
		await expect(stepper(page)).toMatchAriaSnapshot(`
			- navigation "${ui['nav.label']}":
			  - list:
			    - listitem:
			      - link "Basisinformationen (${ui['step.done']})"
			    - listitem:
			      - link /^Grundregeln \\(1 offener Punkt\\)$/
		`);
	});
});

test.describe('section „Grundregeln“', () => {
	test('choice block: radio group with the default variant checked', async ({ page }) => {
		await page.goto(routes.section('grundregeln'));
		const region = page.getByRole('region', { name: 'Auswahl von KI-Tools' });
		await expect(region).toMatchAriaSnapshot(`
			- region "Auswahl von KI-Tools":
			  - heading "Auswahl von KI-Tools" [level=2]
			  - group:
			    - group "Wie verbindlich ist eure Tool-Liste? ${ui['oneOf.legend']}":
			      - radio "Nur diese Tools erlaubt" [checked=false]
			      - radio "Tools empfehlen" [checked]
			      - group:
			        - checkbox "Empfohlene Tools" [checked]
			        - textbox "Empfohlene Tools"
			      - group:
			        - group "Und andere Tools? ${ui['oneOf.legend']}":
			          - radio "Mit Mindestanforderungen" [checked]
			  - group:
			    - checkbox "Liste an anderer Stelle" [checked=false]
			    - textbox "Link zur Tool-Liste"
		`);
	});

	test('choice block: another option chosen', async ({ page }) => {
		await page.goto(routes.section('grundregeln'));
		await page.getByRole('radio', { name: 'Frei erlaubt' }).check();
		await expect(
			page.getByRole('group', {
				name: `Und andere Tools? ${ui['oneOf.legend']}`
			})
		).toMatchAriaSnapshot(`
			- group:
			  - radio "Mit Mindestanforderungen" [checked=false]
			  - radio "Nach Freigabe" [checked=false]
			  - radio "Frei erlaubt" [checked]
		`);
	});

	test('toggle card: checkbox checked, then unchecked', async ({ page }) => {
		await page.goto(routes.section('grundregeln'));
		const region = page.getByRole('region', { name: 'Grundeinstellungen bei KI-Tools' });
		await expect(region).toMatchAriaSnapshot(`
			- region:
			  - group:
			    - checkbox "Kein dauerhaftes Mithören" [checked]
			  - group:
			    - checkbox "Training abschalten" [checked]
		`);
		await region.getByRole('checkbox', { name: 'Training abschalten' }).uncheck();
		await expect(region).toMatchAriaSnapshot(`
			- region:
			  - group:
			    - checkbox "Kein dauerhaftes Mithören" [checked]
			  - group:
			    - checkbox "Training abschalten" [checked=false]
		`);
	});
});

test.describe('section „Datenschutz“', () => {
	test('fixed cards: „Pflicht“/„Empfohlen“ are text tags, not buttons or tab stops', async ({
		page
	}) => {
		await page.goto(routes.section('datenschutz'));
		const main = page.getByRole('main');
		const tags = main.locator('.tag');
		await expect(tags.first()).toBeVisible();
		for (const name of [ui['badge.legal'], ui['badge.recommended']]) {
			await expect(main.getByRole('button', { name, exact: true })).toHaveCount(0);
			await expect(tags.filter({ hasText: name }).first()).not.toHaveAttribute('tabindex');
		}
		await expect(main.getByText(ui['fixed.legal']).first()).toBeVisible();
	});

	test('disclosures: named, expandable by keyboard, at least 24 px tall', async ({ page }) => {
		await page.goto(routes.section('datenschutz'));
		const main = page.getByRole('main');
		for (const name of [ui['help.summary'], ui['action.append']]) {
			const summary = main.locator('details > summary', { hasText: name }).first();
			const box = await summary.boundingBox();
			expect(box!.height, name).toBeGreaterThanOrEqual(24);
			const details = summary.locator('xpath=..');
			await expect(details).not.toHaveAttribute('open');
			await summary.focus();
			await page.keyboard.press('Enter');
			await expect(details).toHaveAttribute('open');
		}
		await expect(
			main.getByRole('textbox', { name: 'Weitere vertrauliche Daten (z. B. Spendenlisten)' })
		).toBeVisible();
	});
});

test('setup: required fields show a „Pflichtfeld“ tag, announced once via aria-required', async ({
	page
}) => {
	await page.goto(routes.setup);
	const label = variableLabel('orgName');
	const field = page.getByRole('textbox', { name: label, exact: true });
	await expect(field).toHaveAttribute('aria-required', 'true');
	const tag = page.locator('label .tag', { hasText: ui['setup.required'] }).first();
	await expect(tag).toBeVisible();
	await expect(tag).toHaveAttribute('aria-hidden', 'true');
	await expect(page.getByText(`(${ui['setup.required']})`)).toHaveCount(0);
});

test.describe('variable chips (links to „Basisinformationen“)', () => {
	// name = visible text (voice control), description = „noch offen“ + where to change it
	test('empty chip: placeholder as name, „noch offen“ and the place as description', async ({
		page
	}) => {
		await page.goto(routes.section('governance'));
		const chip = page.getByRole('link', { name: '[Rolle/Stelle]', exact: true }).first();
		await expect(chip).toHaveAccessibleDescription(ui['chip.fill']);
		await expect(chip).toHaveAttribute('href', /\/setup\/#/);
		const group = `Agentische KI-Funktionen ${ui['oneOf.legend']}`;
		await expect(page.getByRole('group', { name: group })).toMatchAriaSnapshot(`
			- group "${group}":
			  - radio "Nur nach Klärung nutzen" [checked]
			  - link "[Rolle/Stelle]":
			    - /url: /\\/setup\\/#/
			  - radio "Nicht nutzen" [checked=false]
		`);
	});

	test('filled chip: value as name, where to change it as description', async ({ page }) => {
		await fillSetup(page);
		await page.goto(routes.section('governance'));
		const chip = page.getByRole('link', { name: ROLE, exact: true }).first();
		await expect(chip).toHaveAccessibleDescription(ui['chip.edit']);
	});
});

test('review: gap list grouped by step; step name links to the step, gap labels to their fields', async ({
	page
}) => {
	await fillSetup(page);
	await page.goto(routes.review);
	await expect(page.getByRole('region', { name: ui['review.issues'] })).toMatchAriaSnapshot(`
		- region "${ui['review.issues']}":
		  - paragraph: /^\\d+ offene[r]? Punkte?$/
		  - list:
		    - listitem:
		      - link "${ui['issue.openStep'].replace('{step}', 'Grundregeln')}":
		        - /url: /abschnitt\\/grundregeln\\/$/
		        - text: Grundregeln
		      - text: ":"
		      - list:
		        - listitem:
		          - link "Lücke „Empfohlene Tools“ ausfüllen":
		            - /url: /#f-grundregeln\\.empfohlene-tools\\.empfohlene-tools$/
		            - text: Empfohlene Tools
	`);
	// the document heading carries the org name; the date line is dynamic
	await expect(page.getByRole('region', { name: ui['review.document'] })).toMatchAriaSnapshot(`
		- region "${ui['review.document']}":
		  - button "${ui['review.copy']}"
		  - article:
		    - heading /${ORG_NAME.replace(/\./g, '\\.')}$/ [level=2]
		    - paragraph: '/^${ui['doc.stand']}: \\d{2}\\.\\d{2}\\.\\d{4} · ${ui['doc.responsible']}: /'
	`);
});

test('header actions', async ({ page }) => {
	await recordClipboard(page);
	await page.goto(routes.setup);
	await expect(header(page)).toMatchAriaSnapshot(`
		- banner:
		  - link "${ui['app.title']}"
		  - button "${ui['share.button']}"
		  - button "${ui['action.restart']}"
		  - navigation "${ui['nav.label']}"
	`);
	await header(page).getByRole('button', { name: ui['share.button'] }).click();
	await expect(header(page)).toMatchAriaSnapshot(`
		- banner:
		  - button "${ui['share.copied']}"
		  - button "${ui['action.restart']}"
	`);
});

test('restart confirm dialog: name, text, buttons incl. ✕', async ({ page }) => {
	await fillSetup(page);
	await header(page).getByRole('button', { name: ui['action.restart'] }).click();
	await expect(page.getByRole('dialog')).toMatchAriaSnapshot(`
		- dialog "${ui['action.restart']}":
		  - heading "${ui['action.restart']}" [level=2]
		  - paragraph: ${ui['restart.confirm']}
		  - button "${ui['action.cancel']}"
		  - button "${ui['action.restart']}"
		  - button "${ui['action.close']}"
	`);
});
