import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { compileContent } from '#lib/engine/compile.ts';
import type { ContentConfig } from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';
import { AppStore } from '#lib/state/app.svelte.ts';
import { APP_CONTEXT } from '#lib/state/context.ts';
import ChangelogDialog from './ChangelogDialog.svelte';

const config: ContentConfig = {
	meta: {
		id: 'test',
		version: '1.1.0',
		locale: 'de',
		documentTitle: 'Titel',
		disclaimer: 'Hinweis',
		footerNote: 'Fußnote'
	},
	variables: [],
	sections: [{ id: 's', title: 'Abschnitt S', blocks: [{ id: 'b', label: 'B', text: 'Text' }] }],
	links: [],
	ui: { intro: 'Intro' }
};

const state: AppState = {
	configId: 'test',
	configVersion: '1.1.0',
	variables: { orgName: '', responsibleRole: '', genderStyle: 'star', date: '2026-11-17' },
	selections: {},
	inputs: {},
	customItems: {},
	appends: {},
	notes: {},
	options: { footerNote: true },
	branding: { primary: null, logo: null }
};

function setup() {
	const compiled = compileContent(config);
	compiled.changelog = [
		{ version: '1.1.0', date: '2026-03-05', changes: ['Neu A', 'Neu B'], sections: ['s'] },
		{ version: '1.0.1', date: '2026-02-01', changes: ['Kleinigkeit'] }
	];
	const store = new AppStore(compiled, state);
	return { store, context: new Map<unknown, unknown>([[APP_CONTEXT, store]]) };
}

describe('ChangelogDialog', () => {
	it('stays closed without a changelog view', async () => {
		const { context } = setup();
		const screen = await render(ChangelogDialog, { context });
		await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
	});

	it('lists entries with de-DE date, changes and links to affected steps', async () => {
		const { store, context } = setup();
		const screen = await render(ChangelogDialog, { context });
		const old = JSON.stringify({ ...state, configVersion: '1.0.0' });
		store.importSettings(old);

		const dialog = screen.getByRole('dialog', { name: 'Was sich geändert hat' });
		await expect.element(dialog).toBeVisible();
		await expect.element(dialog.getByText(/aus Version 1\.0\.0/)).toBeVisible();
		await expect
			.element(dialog.getByRole('heading', { name: /1\.1\.0 vom 05\.03\.2026/ }))
			.toBeVisible();
		await expect
			.element(dialog.getByRole('heading', { name: /1\.0\.1 vom 01\.02\.2026/ }))
			.toBeVisible();
		await expect.element(dialog.getByText('Neu B')).toBeVisible();
		await expect
			.element(dialog.getByRole('link', { name: 'Abschnitt S' }))
			.toHaveAttribute('href', expect.stringContaining('abschnitt/s'));
		// the old version is 1.0.0, so 1.0.1 and 1.1.0 are shown, nothing else
		expect(store.changelog?.entries.map((e) => e.version)).toEqual(['1.1.0', '1.0.1']);
	});

	it('moves focus into the dialog and closes with the button', async () => {
		const { store, context } = setup();
		const screen = await render(ChangelogDialog, { context });
		store.importSettings(JSON.stringify({ ...state, configVersion: '1.1.0' }));
		await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();

		store.importSettings(JSON.stringify({ ...state, configVersion: '1.0.0' }));
		const button = screen.getByRole('button', { name: 'Verstanden' });
		await expect.element(button).toHaveFocus();
		await button.click();
		expect(store.changelog).toBeNull();
		await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
	});
});
