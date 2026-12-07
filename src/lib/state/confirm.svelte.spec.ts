import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import { compileContent } from '#lib/engine/compile.ts';
import type { ContentConfig } from '#lib/schema/content.ts';
import { AppStore } from '#lib/state/app.svelte.ts';
import { APP_CONTEXT } from '#lib/state/context.ts';
import CopyIconButton from '#lib/components/CopyIconButton.svelte';
import { Confirmation } from './confirm.svelte.ts';

describe('Confirmation', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('announces after a short gap and hides after the duration', () => {
		const c = new Confirmation(2000, 100);
		c.confirm('Kopiert');
		expect(c.done).toBe(true);
		expect(c.message).toBe('');
		vi.advanceTimersByTime(100);
		expect(c.message).toBe('Kopiert');
		vi.advanceTimersByTime(1900);
		expect(c.done).toBe(false);
		expect(c.message).toBe('');
	});

	it('a second confirm empties the live region, sets it again and restarts the timer', () => {
		const c = new Confirmation(2000, 100);
		c.confirm('Kopiert');
		vi.advanceTimersByTime(1500);
		expect(c.message).toBe('Kopiert');

		c.confirm('Kopiert');
		expect(c.done).toBe(true);
		expect(c.message).toBe('');
		vi.advanceTimersByTime(100);
		expect(c.message).toBe('Kopiert');
		// the first timer (due at 2000) no longer hides it
		vi.advanceTimersByTime(1000);
		expect(c.done).toBe(true);
		expect(c.message).toBe('Kopiert');
		vi.advanceTimersByTime(900);
		expect(c.done).toBe(false);
		expect(c.message).toBe('');
	});
});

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

describe('CopyIconButton live region', () => {
	beforeEach(() => {
		// record instead of touching the real clipboard
		Object.defineProperty(navigator, 'clipboard', {
			value: { write: async () => {}, writeText: async () => {} },
			configurable: true
		});
	});

	it('goes empty and is filled again when copying twice within the confirmation', async () => {
		const store = new AppStore(compileContent(config));
		const context = new Map<unknown, unknown>([[APP_CONTEXT, store]]);
		const screen = await render(CopyIconButton, {
			context,
			props: { html: () => '<p>x</p>', plain: () => 'x', label: 'Kopieren', doneLabel: 'Kopiert' }
		});
		const region = screen.container.querySelector('[aria-live="polite"]')!;
		const seen: string[] = [];
		new MutationObserver(() => seen.push(region.textContent ?? '')).observe(region, {
			childList: true,
			characterData: true,
			subtree: true
		});

		const button = page.getByRole('button', { name: 'Kopieren' });
		await button.click();
		await expect.poll(() => region.textContent).toBe('Kopiert');
		await button.click();
		await expect.poll(() => seen.filter((s) => s === 'Kopiert').length).toBe(2);
		// between the two announcements the region was empty
		const first = seen.indexOf('Kopiert');
		expect(seen.slice(first + 1, seen.lastIndexOf('Kopiert'))).toContain('');
	});
});
