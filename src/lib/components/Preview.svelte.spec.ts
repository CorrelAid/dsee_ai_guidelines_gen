import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { compileContent } from '#lib/engine/compile.ts';
import type { ContentConfig } from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';
import { AppStore } from '#lib/state/app.svelte.ts';
import { APP_CONTEXT } from '#lib/state/context.ts';
import { previewTarget } from '#lib/state/preview-target.svelte.ts';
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
	beforeEach(() => previewTarget.clear());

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

	it('highlights the block a card asked to show', async () => {
		previewTarget.show('s', 's.zwei');
		const screen = await render(Preview, { props: { step: 's' }, context: setup() });
		await expect.poll(() => selectedText(screen.container)).toContain('Text des zweiten Bausteins');
		expect(selectedText(screen.container)).not.toContain('Text des ersten');
	});

	it('highlights the chosen variant of an option block', async () => {
		previewTarget.show('s', 's.pick');
		const screen = await render(Preview, { props: { step: 's' }, context: setup() });
		await expect.poll(() => selectedText(screen.container)).toContain('Variante B');
	});

	it('marks where a switched-off block would be and announces it politely', async () => {
		const screen = await render(Preview, { props: { step: 's' }, context: setup() });
		previewTarget.show('s', 's.aus');
		// a dashed marker between „Zwei“ and the choice, not the block's text
		const marker = () => screen.container.querySelector<HTMLElement>('.paper li.excluded');
		await expect.poll(() => marker()?.textContent?.trim()).toBe('Nicht enthalten: Aus');
		expect(marker()?.dataset.src).toBe('s.aus');
		const items = [...screen.container.querySelectorAll('.paper li')].map((e) => e.textContent);
		const at = items.findIndex((x) => x?.includes('Nicht enthalten'));
		expect(items[at - 1]).toContain('Text des zweiten Bausteins');
		expect(items[at + 1]).toContain('Variante B');
		expect(screen.container.textContent).not.toContain('Ausgeschalteter Text');
		const live = screen.container.querySelector('p[aria-live]');
		await expect
			.poll(() => live?.textContent)
			.toBe('Dieser Baustein ist nicht in eurer Leitlinie enthalten.');
	});

	it('shows no marker for an included block, and none without a request', async () => {
		const screen = await render(Preview, { props: { step: 's' }, context: setup() });
		await expect.element(screen.getByText('Text des ersten Bausteins').first()).toBeInTheDocument();
		expect(screen.container.querySelector('.excluded')).toBeNull();
		expect(screen.container.querySelector('p[aria-live]')?.textContent).toBe('');
		previewTarget.show('s', 's.eins');
		await expect.poll(() => selectedText(screen.container)).toContain('Text des ersten');
		expect(screen.container.querySelector('.excluded')).toBeNull();
		const live = screen.container.querySelector('p[aria-live]');
		await expect.poll(() => live?.textContent).toContain('Text des ersten Bausteins');
	});

	it('ignores a request made on another step', async () => {
		previewTarget.show('z', 'z.x');
		const screen = await render(Preview, { props: { step: 's' }, context: setup() });
		await expect.element(screen.getByText('Text des ersten Bausteins').first()).toBeInTheDocument();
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
