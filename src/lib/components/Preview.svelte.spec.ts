import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { compileContent } from '#lib/engine/compile.ts';
import type { ContentConfig } from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';
import { AppStore } from '#lib/state/app.svelte.ts';
import { APP_CONTEXT } from '#lib/state/context.ts';
import { focus } from '#lib/state/focus.svelte.ts';
import Preview from './Preview.svelte';

const config: ContentConfig = {
	meta: {
		id: 'test',
		version: '1.0.0',
		locale: 'de',
		documentTitle: 'Titel der Leitlinie',
		disclaimer: 'Hinweis',
		footerNote: 'Fußnote'
	},
	variables: [],
	sections: [
		{
			id: 's',
			title: 'Abschnitt',
			blocks: [
				{ id: 'eins', type: 'toggle', default: true, text: 'Text des ersten Bausteins' },
				{ id: 'zwei', type: 'toggle', default: true, text: 'Text des zweiten Bausteins' },
				{ id: 'aus', type: 'toggle', default: false, text: 'Ausgeschalteter Text' },
				{
					id: 'pick',
					type: 'oneOf',
					label: 'Auswahl',
					default: 'a',
					variants: [
						{ id: 'a', text: 'Variante A' },
						{ id: 'b', text: 'Variante B' }
					]
				}
			]
		}
	],
	links: [],
	ui: { intro: 'Intro' }
};

function setup() {
	const state: AppState = {
		configId: 'test',
		configVersion: '1.0.0',
		variables: { orgName: '', responsibleRole: '', genderStyle: 'star', date: '2026-11-17' },
		selections: { 's.eins': true, 's.zwei': true, 's.aus': false, 's.pick': 'b' },
		inputs: {},
		customItems: {},
		appends: {},
		options: { footerNote: true },
		branding: { primary: null, logo: null }
	};
	const store = new AppStore(compileContent(config), state);
	return new Map<unknown, unknown>([[APP_CONTEXT, store]]);
}

describe('Preview', () => {
	beforeEach(() => focus.clear());

	it('shows only the selected toggle with its section heading', async () => {
		focus.select('s', 's.zwei');
		const screen = await render(Preview, { props: { step: 's' }, context: setup() });
		await expect
			.element(screen.getByText('Text des zweiten Bausteins').first())
			.toBeInTheDocument();
		expect(screen.container.textContent).not.toContain('Text des ersten Bausteins');
		await expect
			.element(screen.getByText('Abschnitt', { exact: true }).first())
			.toBeInTheDocument();
	});

	it('shows the chosen variant of an option block', async () => {
		focus.select('s', 's.pick');
		const screen = await render(Preview, { props: { step: 's' }, context: setup() });
		await expect.element(screen.getByText('Variante B').first()).toBeInTheDocument();
		expect(screen.container.textContent).not.toContain('Variante A');
		expect(screen.container.textContent).not.toContain('Text des ersten');
	});

	it('shows a note for a block that is switched off', async () => {
		focus.select('s', 's.aus');
		const screen = await render(Preview, { props: { step: 's' }, context: setup() });
		await expect
			.element(screen.getByText('Dieser Baustein ist nicht in eurer Leitlinie enthalten.').first())
			.toBeInTheDocument();
		expect(screen.container.textContent).not.toContain('Ausgeschalteter Text');
	});

	it('shows a hint and the first active block when nothing is selected', async () => {
		const screen = await render(Preview, { props: { step: 's' }, context: setup() });
		await expect
			.element(screen.getByText('Wählt einen Baustein aus, um seine Vorschau zu sehen.').first())
			.toBeInTheDocument();
		await expect.element(screen.getByText('Text des ersten Bausteins').first()).toBeInTheDocument();
		expect(screen.container.textContent).not.toContain('Text des zweiten');
	});

	it('shows the document frame on the setup step', async () => {
		const screen = await render(Preview, { props: { step: 'setup' }, context: setup() });
		await expect.element(screen.getByText('Titel der Leitlinie').first()).toBeInTheDocument();
		expect(screen.container.textContent).not.toContain('Text des ersten');
	});

	it('links to the full document', async () => {
		const screen = await render(Preview, { props: { step: 's' }, context: setup() });
		await expect
			.element(screen.getByText('Ganze Leitlinie ansehen').first())
			.toHaveAttribute('href', expect.stringContaining('pruefen'));
	});
});
