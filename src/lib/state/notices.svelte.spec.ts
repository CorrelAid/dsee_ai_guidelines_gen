import { describe, expect, it } from 'vitest';
import { compileContent } from '#lib/engine/compile.ts';
import type { ContentConfig } from '#lib/schema/content.ts';
import { AppStore } from '#lib/state/app.svelte.ts';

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

const texts = (store: AppStore) => store.notices.map((n) => n.text);

describe('notices', () => {
	it('a new notice replaces the previous ones', () => {
		const store = new AppStore(compileContent(config));
		store.notify('eins');
		store.notify('zwei');
		store.notify('drei', 'error');
		expect(store.notices).toEqual([{ id: expect.any(Number), kind: 'error', text: 'drei' }]);
	});

	it('notices of one action stay together, and the next action replaces them', () => {
		const store = new AppStore(compileContent(config));
		store.notifyAll([
			{ text: 'Warnung', kind: 'warning' },
			{ text: 'Geladen', kind: 'info' }
		]);
		expect(texts(store)).toEqual(['Warnung', 'Geladen']);
		store.notify('Kopiert');
		expect(texts(store)).toEqual(['Kopiert']);
	});

	it('importing old settings shows its warnings together with the success notice', () => {
		const store = new AppStore(compileContent(config));
		store.notify('vorher');
		const old = { ...$state.snapshot(store.state), configVersion: '1.0.0' };
		expect(store.importSettings(JSON.stringify(old))).toBe(true);
		const shown = texts(store);
		expect(shown).not.toContain('vorher');
		expect(shown.at(-1)).toMatch(/geladen/);
		expect(shown.some((t) => /Version 1\.0\.0/.test(t))).toBe(true);
	});
});
