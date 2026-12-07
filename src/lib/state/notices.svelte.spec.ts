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

	it('loading an old share link shows its warnings together with the success notice', () => {
		const store = new AppStore(compileContent(config));
		store.notify('vorher');
		const old = { ...$state.snapshot(store.state), configVersion: '1.0.0' };
		expect(store.applyShared(old)).toBe(true);
		const shown = texts(store);
		expect(shown).not.toContain('vorher');
		expect(shown.at(-1)).toMatch(/geladen/);
		expect(shown.some((t) => /Version 1\.0\.0/.test(t))).toBe(true);
	});
});

describe('share links', () => {
	const changed = (store: AppStore) => ({
		...$state.snapshot(store.state),
		selections: { 's.b': false }
	});

	it('applies a link at once when there is no own work yet', () => {
		const store = new AppStore(compileContent(config));
		expect(store.hasWork).toBe(false);
		store.openShared(changed(store));
		expect(store.pendingShare).toBeNull();
		expect(store.state.selections['s.b']).toBe(false);
	});

	it('a date that follows the day is not own work; one set by hand is', () => {
		const store = new AppStore(compileContent(config));
		expect(store.state.variables.date).toBe('');
		expect(store.hasWork).toBe(false);
		store.state.variables.date = '2020-01-01';
		expect(store.hasWork).toBe(true);
	});

	it('asks before replacing own work; cancelling keeps it', () => {
		const store = new AppStore(compileContent(config));
		store.state.variables.orgName = 'Eigener Verein';
		expect(store.hasWork).toBe(true);
		store.openShared(changed(new AppStore(compileContent(config))));
		expect(store.pendingShare).not.toBeNull();
		expect(store.state.variables.orgName).toBe('Eigener Verein');
		store.cancelShared();
		expect(store.pendingShare).toBeNull();
		expect(store.state.variables.orgName).toBe('Eigener Verein');
	});

	it('confirming replaces own work with the link', () => {
		const store = new AppStore(compileContent(config));
		store.state.variables.orgName = 'Eigener Verein';
		store.openShared(changed(new AppStore(compileContent(config))));
		store.confirmShared();
		expect(store.pendingShare).toBeNull();
		expect(store.state.variables.orgName).toBe('');
		expect(store.state.selections['s.b']).toBe(false);
		expect(texts(store).at(-1)).toMatch(/aus dem Link wurde geladen/);
	});

	it('the own state in the URL (reload, bookmark) loads silently, logo aside', () => {
		const store = new AppStore(compileContent(config));
		store.state.variables.orgName = 'Eigener Verein';
		store.state.branding.logo = 'data:image/png;base64,AAAA';
		store.notify('vorher');
		const own = { ...$state.snapshot(store.state), branding: { primary: null, logo: null } };
		store.openShared(own);
		expect(store.pendingShare).toBeNull();
		expect(store.state.branding.logo).not.toBeNull();
		expect(texts(store)).toEqual(['vorher']);
	});

	it('a link for another generator is refused with a notice', () => {
		const store = new AppStore(compileContent(config));
		expect(store.applyShared({ configId: 'anderer' })).toBe(false);
		expect(store.notices[0]?.kind).toBe('error');
	});
});
