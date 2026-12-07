import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { compileContent } from '#lib/engine/compile.ts';
import type { ContentConfig } from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';
import { AppStore } from '#lib/state/app.svelte.ts';
import { APP_CONTEXT } from '#lib/state/context.ts';
import { t } from '#lib/ui.ts';
import NotesList from './NotesList.svelte';
import SectionNotes from './SectionNotes.svelte';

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
	sections: [
		{ id: 'a', title: 'Abschnitt A', blocks: [{ id: 'x', label: 'X', text: 'Text A' }] },
		{
			id: 'b',
			title: 'Abschnitt B',
			navTitle: 'B kurz',
			blocks: [{ id: 'y', label: 'Y', text: 'Text B' }]
		}
	],
	links: [],
	ui: { intro: 'Intro' }
};

function setup(notes: AppState['notes'] = {}) {
	const state: AppState = {
		configId: 'test',
		configVersion: '1.0.0',
		variables: { orgName: '', responsibleRole: '', genderStyle: 'star', date: '2026-11-17' },
		selections: {},
		inputs: {},
		customItems: {},
		appends: {},
		notes,
		options: { footerNote: true },
		branding: { primary: null, logo: null }
	};
	const store = new AppStore(compileContent(config), state);
	const context = new Map<unknown, unknown>([[APP_CONTEXT, store]]);
	return { store, context };
}

describe('SectionNotes', () => {
	it('stores the notes of its section and removes empty ones', async () => {
		const { store, context } = setup({ b: 'andere' });
		const screen = await render(SectionNotes, { props: { section: 'a' }, context });
		const field = screen.getByRole('textbox', { name: t('notes.label') });
		await expect.element(field).toHaveValue('');
		await expect.element(field).toHaveAccessibleDescription(t('notes.hint'));

		await field.fill('Bilder ja, Kennzeichnung klären');
		expect(store.state.notes).toEqual({ a: 'Bilder ja, Kennzeichnung klären', b: 'andere' });
		// never part of the document
		expect(JSON.stringify(store.doc)).not.toContain('Kennzeichnung');

		await field.fill('');
		expect(store.state.notes).toEqual({ b: 'andere' });
	});
});

describe('NotesList', () => {
	it('lists non-empty notes in section order with a link to the section', async () => {
		const { context } = setup({ b: 'zweite', a: '  ' });
		const screen = await render(NotesList, { context });
		await expect.element(screen.getByRole('heading', { name: t('notes.listTitle') })).toBeVisible();
		const link = screen.getByRole('link', { name: 'B kurz' });
		await expect
			.element(link)
			.toHaveAttribute('href', expect.stringMatching(/abschnitt\/b\/#notes-b$/));
		await expect.element(screen.getByText('zweite')).toBeVisible();
		expect(screen.getByRole('link').elements()).toHaveLength(1);
	});

	it('renders nothing without notes', async () => {
		const { context } = setup();
		const screen = await render(NotesList, { context });
		expect(screen.container.textContent?.trim()).toBe('');
	});
});
