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
				{ id: 'eins', label: 'Eins', text: 'Text des ersten Bausteins' },
				{ id: 'zwei', label: 'Zwei', text: 'Text des zweiten Bausteins' },
				{ id: 'aus', label: 'Aus', default: false, text: 'Ausgeschalteter Text' },
				{
					id: 'pick',
					label: 'Auswahl',
					choose: 'one',
					default: 'a',
					options: [
						{ id: 'a', text: 'Variante A' },
						{ id: 'b', text: 'Variante B' }
					]
				}
			]
		},
		{
			id: 'z',
			title: 'Anderer Abschnitt',
			blocks: [{ id: 'x', label: 'X', text: 'Text aus anderem Abschnitt' }]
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
		selections: { 's.eins': true, 's.zwei': true, 's.aus': false, 's.pick': 'b', 'z.x': true },
		inputs: {},
		customItems: {},
		appends: {},
		options: { footerNote: true },
		branding: { primary: null, logo: null }
	};
	const store = new AppStore(compileContent(config), state);
	return new Map<unknown, unknown>([[APP_CONTEXT, store]]);
}

const selectedText = (root: Element) =>
	[...root.querySelectorAll('.is-selected')].map((e) => e.textContent ?? '').join(' ');

describe('Preview', () => {
	beforeEach(() => focus.clear());

	it('shows the whole current section, not other sections', async () => {
		const screen = await render(Preview, { props: { step: 's' }, context: setup() });
		await expect.element(screen.getByText('Text des ersten Bausteins').first()).toBeInTheDocument();
		await expect
			.element(screen.getByText('Text des zweiten Bausteins').first())
			.toBeInTheDocument();
		await expect.element(screen.getByText('Variante B').first()).toBeInTheDocument();
		const text = screen.container.textContent ?? '';
		expect(text).not.toContain('Text aus anderem Abschnitt');
		expect(text).not.toContain('Ausgeschalteter Text');
		expect(text).not.toContain('Variante A');
		expect(screen.container.querySelectorAll('.is-selected')).toHaveLength(0);
	});

	it('highlights the selected block', async () => {
		focus.select('s', 's.zwei');
		const screen = await render(Preview, { props: { step: 's' }, context: setup() });
		await expect.poll(() => selectedText(screen.container)).toContain('Text des zweiten Bausteins');
		expect(selectedText(screen.container)).not.toContain('Text des ersten');
	});

	it('highlights the chosen variant of an option block', async () => {
		focus.select('s', 's.pick');
		const screen = await render(Preview, { props: { step: 's' }, context: setup() });
		await expect.poll(() => selectedText(screen.container)).toContain('Variante B');
	});

	it('shows the section unhighlighted for a switched-off block, announcing it only to screen readers', async () => {
		const screen = await render(Preview, { props: { step: 's' }, context: setup() });
		// the announcement is debounced and follows selection changes
		focus.select('s', 's.aus');
		await expect.element(screen.getByText('Text des ersten Bausteins').first()).toBeInTheDocument();
		expect(screen.container.textContent).not.toContain('Ausgeschalteter Text');
		// screen readers still hear that the block is not included …
		const live = screen.container.querySelector('p[aria-live]');
		await expect
			.poll(() => live?.textContent)
			.toBe('Dieser Baustein ist nicht in eurer Leitlinie enthalten.');
		// … but there is no visible note above the section (no layout shift) and no highlight
		const visible = [...screen.container.querySelectorAll('p:not(.sr-only)')].map(
			(e) => e.textContent ?? ''
		);
		expect(visible.join(' ')).not.toContain('nicht in eurer Leitlinie');
		expect(screen.container.querySelector('.muted')).toBeNull();
		expect(
			screen.container.querySelector('.paper')?.previousElementSibling?.matches('.sr-only')
		).toBe(true);
		expect(screen.container.querySelectorAll('.is-selected')).toHaveLength(0);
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
