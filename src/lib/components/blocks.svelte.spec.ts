import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { compileContent } from '#lib/engine/compile.ts';
import type { ContentConfig, Section } from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';
import type { DocModel } from '#lib/model.ts';
import { AppStore } from '#lib/state/app.svelte.ts';
import { APP_CONTEXT } from '#lib/state/context.ts';
import sample from '../../../tests/fixtures/docmodel/sample.json';
import BlockCard from './BlockCard.svelte';
import DocView from './DocView.svelte';

/** Own small config so the tests don't depend on content/de.yaml. */
const section: Section = {
	id: 's',
	title: 'Test',
	blocks: [
		{
			id: 'parent',
			label: 'Eltern',
			text: 'Eltern-Punkt',
			children: [
				{
					id: 'kids',
					label: 'Beispiele',
					choose: 'many',
					allowCustom: 'Weiteres Beispiel',
					default: ['a', 'b'],
					options: [
						{ id: 'a', text: 'Eintrag A' },
						{ id: 'b', text: 'Eintrag B' }
					]
				}
			]
		},
		{
			id: 'pick',
			label: 'Eine Variante',
			choose: 'one',
			default: 'eins',
			options: [
				{ id: 'eins', text: 'Variante eins' },
				{ id: 'zwei', label: 'Zwei', text: 'Variante zwei' }
			]
		},
		{
			id: 'bedingt',
			label: 'Bedingt',
			text: 'Nur ohne zwei.',
			hiddenIf: 's.pick.zwei'
		},
		{
			id: 'tools',
			label: 'Tools',
			text: 'Geprüft: [Tools]',
			fields: { Tools: { type: 'list', example: 'Tool A (für Texte)\nTool B' } }
		}
	]
};

const config: ContentConfig = {
	meta: {
		id: 'test',
		version: '1.0.0',
		locale: 'de',
		documentTitle: 'Titel',
		disclaimer: 'Hinweis',
		footerNote: 'Fußnote'
	},
	variables: [],
	sections: [section],
	links: [],
	ui: { intro: 'Intro' }
};

function setup(selections: AppState['selections'] = {}) {
	const state: AppState = {
		configId: 'test',
		configVersion: '1.0.0',
		variables: { orgName: '', responsibleRole: '', genderStyle: 'star', date: '2026-11-17' },
		selections: { 's.parent': true, 's.kids': ['a', 'b'], 's.pick': 'eins', ...selections },
		inputs: {},
		customItems: {},
		appends: {},
		options: { footerNote: true },
		branding: { primary: null, logo: null }
	};
	const store = new AppStore(compileContent(config), state);
	const context = new Map<unknown, unknown>([[APP_CONTEXT, store]]);
	return { store, context };
}

describe('block cards', () => {
	it('disables nested children while the parent toggle is off', async () => {
		const { store, context } = setup();
		const screen = await render(BlockCard, {
			props: { section: 's', block: section.blocks![0] },
			context
		});
		const child = screen.getByRole('checkbox', { name: 'Eintrag A' });
		await expect.element(child).toBeEnabled();

		await screen.getByRole('checkbox', { name: /^Eltern/ }).click();
		expect(store.state.selections['s.parent']).toBe(false);
		await expect.element(child).toBeDisabled();
		await expect.element(screen.getByRole('button', { name: 'Hinzufügen' })).toBeDisabled();
	});

	it('keeps oneOf variants exclusive', async () => {
		const { store, context } = setup();
		const screen = await render(BlockCard, {
			props: { section: 's', block: section.blocks![1] },
			context
		});
		const eins = screen.getByRole('radio', { name: 'Variante eins' });
		const zwei = screen.getByRole('radio', { name: /^Zwei/ });
		await expect.element(eins).toBeChecked();

		await zwei.click();
		await expect.element(zwei).toBeChecked();
		await expect.element(eins).not.toBeChecked();
		expect(store.state.selections['s.pick']).toBe('zwei');
	});

	it('disables a block whose condition is false and says why', async () => {
		const { store, context } = setup({ 's.pick': 'zwei' });
		const screen = await render(BlockCard, {
			props: { section: 's', block: section.blocks![2] },
			context
		});
		await expect.element(screen.getByRole('checkbox', { name: /^Bedingt/ })).toBeDisabled();
		await expect
			.element(screen.getByText(/Nicht relevant, weil „Zwei“ gewählt ist\./))
			.toBeVisible();
		store.state.selections['s.pick'] = 'eins';
		await expect.element(screen.getByRole('checkbox', { name: /^Bedingt/ })).toBeEnabled();
	});

	it('adds and removes custom list entries, keeping config order for items', async () => {
		const { store, context } = setup();
		const screen = await render(BlockCard, {
			props: { section: 's', block: section.blocks![0] },
			context
		});

		await screen.getByRole('textbox', { name: 'Weiteres Beispiel' }).fill('Mitgliedsnummern');
		await screen.getByRole('button', { name: 'Hinzufügen' }).click();
		expect(store.state.customItems['s.kids']).toEqual(['Mitgliedsnummern']);
		await expect
			.element(screen.getByRole('textbox', { name: 'Weiteres Beispiel 1' }))
			.toHaveValue('Mitgliedsnummern');

		await screen.getByRole('checkbox', { name: 'Eintrag A' }).click();
		await screen.getByRole('checkbox', { name: 'Eintrag A' }).click();
		expect(store.state.selections['s.kids']).toEqual(['a', 'b']);

		await screen.getByRole('button', { name: '„Mitgliedsnummern“ entfernen' }).click();
		expect(store.state.customItems['s.kids']).toEqual([]);
	});

	it('keeps a list field as newline-joined text in inputs', async () => {
		const { store, context } = setup();
		const screen = await render(BlockCard, {
			props: { section: 's', block: section.blocks![3] },
			context
		});
		const add = screen.getByRole('textbox', { name: 'Tools', exact: true });
		await expect.element(add).toHaveAttribute('placeholder', 'Tool A (für Texte)');
		await add.fill('Tool A');
		await screen.getByRole('button', { name: 'Hinzufügen' }).click();
		expect(store.state.inputs['s.tools.tools']).toBe('Tool A');
		// a saved value (one entry per line) shows as rows
		store.state.inputs['s.tools.tools'] = 'Tool A\nTool B';
		await expect.element(screen.getByRole('textbox', { name: 'Tools 2' })).toHaveValue('Tool B');
		await add.fill('Tool C');
		await screen.getByRole('button', { name: 'Hinzufügen' }).click();
		expect(store.state.inputs['s.tools.tools']).toBe('Tool A\nTool B\nTool C');
		await screen.getByRole('textbox', { name: 'Tools 1' }).fill('Tool X');
		expect(store.state.inputs['s.tools.tools']).toBe('Tool X\nTool B\nTool C');
		await screen.getByRole('button', { name: '„Tool B“ entfernen' }).click();
		expect(store.state.inputs['s.tools.tools']).toBe('Tool X\nTool C');
		await screen.getByRole('button', { name: '„Tool X“ entfernen' }).click();
		await screen.getByRole('button', { name: '„Tool C“ entfernen' }).click();
		expect(store.state.inputs['s.tools.tools']).toBe('');
	});
});

describe('DocView', () => {
	it('renders gaps as highlighted links to their step', async () => {
		const screen = await render(DocView, { props: { doc: sample as DocModel } });
		const gap = screen.getByRole('link', { name: '[Link zur Tool-Liste]' });
		await expect.element(gap).toBeVisible();
		expect(gap.element().closest('mark')).not.toBeNull();
		expect(gap.element().getAttribute('href')).toMatch(
			/abschnitt\/grundregeln\/#f-grundregeln\.liste-optionen\.link\.url$/
		);
		const role = screen.getByRole('link', { name: '[Rolle/Stelle]' });
		expect(role.element().getAttribute('href')).toMatch(/setup\/#var-responsibleRole$/);
		// user text is never parsed as Markdown
		await expect.element(screen.getByText('Mitgliedsnummern **nicht fett**')).toBeVisible();
		expect(screen.getByRole('heading', { level: 1 }).element().textContent).toContain(
			'Beispiel e.V.'
		);
	});
});
