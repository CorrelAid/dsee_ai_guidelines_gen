import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { compileContent } from '#lib/engine/compile.ts';
import type { ContentConfig } from '#lib/schema/content.ts';
import { AppStore } from '#lib/state/app.svelte.ts';
import { APP_CONTEXT } from '#lib/state/context.ts';
import BlockCard from './BlockCard.svelte';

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
		{
			id: 's',
			title: 'Test',
			blocks: [
				{ id: 'ende', label: 'Ende', text: 'Gilt für [Zeitraum].' },
				{ id: 'mitte', label: 'Mitte', text: 'Liste unter [Link]. Danach mehr.' }
			]
		}
	],
	links: [],
	ui: { intro: 'Intro' }
};

function card(id: string) {
	const content = compileContent(config);
	const store = new AppStore(content);
	const context = new Map<unknown, unknown>([[APP_CONTEXT, store]]);
	return render(BlockCard, {
		context,
		props: { section: 's', block: config.sections[0].blocks!.find((b) => b.id === id)! }
	});
}

/** visible text of the card (without screen-reader-only notes such as „noch offen“) */
function visibleText(root: Element): string {
	const copy = root.querySelector('.card-text')!.cloneNode(true) as Element;
	copy.querySelectorAll('.sr-only').forEach((el) => el.remove());
	return copy.textContent ?? '';
}

describe('card text', () => {
	it('leaves out a lone full stop after a field at the end', async () => {
		const screen = await card('ende');
		await expect.element(screen.getByRole('textbox', { name: /Zeitraum/ })).toBeVisible();
		expect(visibleText(screen.container).trim()).toBe('Gilt für');
	});

	it('keeps punctuation in the middle of the text', async () => {
		const screen = await card('mitte');
		expect(screen.container.querySelector('.card-text')?.textContent).toContain('. Danach mehr.');
	});
});
