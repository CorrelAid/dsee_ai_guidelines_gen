import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ItemList from './ItemList.svelte';

/** Renders the list and keeps `items` in sync with `onchange`, like the callers' state. */
async function setup(initial: string[] = []) {
	let items = initial;
	const onchange = vi.fn((next: string[]) => {
		items = next;
		void screen.rerender({ items, onchange, label: 'Tools', id: 'tools' });
	});
	const screen = await render(ItemList, {
		props: { items, onchange, label: 'Tools', id: 'tools' }
	});
	return { screen, onchange, current: () => items };
}

function paste(el: HTMLElement, text: string) {
	const data = new DataTransfer();
	data.setData('text/plain', text);
	el.dispatchEvent(
		new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
	);
}

describe('ItemList', () => {
	it('adds via the button and via Enter, ignoring blank input', async () => {
		const { screen, current } = await setup();
		const add = screen.getByRole('textbox', { name: 'Tools', exact: true });
		await add.fill('Tool A');
		await screen.getByRole('button', { name: 'Hinzufügen' }).click();
		expect(current()).toEqual(['Tool A']);
		await expect.element(add).toHaveValue('');

		await add.fill('  Tool B  ');
		await userEvent.keyboard('{Enter}');
		expect(current()).toEqual(['Tool A', 'Tool B']);

		await add.fill('   ');
		await userEvent.keyboard('{Enter}');
		expect(current()).toEqual(['Tool A', 'Tool B']);
		await expect.element(screen.getByRole('list', { name: 'Tools' })).toBeVisible();
		await expect.element(screen.getByRole('textbox', { name: 'Tools 2' })).toHaveValue('Tool B');
	});

	it('adds one entry per non-empty line when pasting several lines', async () => {
		const { screen, current } = await setup(['Tool A']);
		const add = screen.getByRole('textbox', { name: 'Tools', exact: true });
		paste(add.element() as HTMLElement, 'Tool B\n\n  Tool C \r\n');
		await expect.element(screen.getByRole('textbox', { name: 'Tools 3' })).toHaveValue('Tool C');
		expect(current()).toEqual(['Tool A', 'Tool B', 'Tool C']);
		await expect.element(add).toHaveValue('');
	});

	it('edits an entry in place', async () => {
		const { screen, current } = await setup(['Tool A', 'Tool B']);
		await screen.getByRole('textbox', { name: 'Tools 1' }).fill('Tool X');
		expect(current()).toEqual(['Tool X', 'Tool B']);
	});

	it('removes an entry and moves focus to the next row, then to the add field', async () => {
		const { screen, current } = await setup(['Tool A', 'Tool B']);
		const remove = screen.getByRole('button', { name: '„Tool A“ entfernen' });
		await remove.click();
		expect(current()).toEqual(['Tool B']);
		await expect.element(screen.getByRole('textbox', { name: 'Tools 1' })).toHaveFocus();

		await screen.getByRole('button', { name: '„Tool B“ entfernen' }).click();
		expect(current()).toEqual([]);
		await expect.element(screen.getByRole('textbox', { name: 'Tools', exact: true })).toHaveFocus();
		await expect.element(screen.getByRole('list')).not.toBeInTheDocument();
	});

	it('announces added and removed entries in one polite live region', async () => {
		const { screen } = await setup();
		await screen.getByRole('textbox', { name: 'Tools', exact: true }).fill('Tool A');
		await userEvent.keyboard('{Enter}');
		const live = screen.container.querySelectorAll<HTMLElement>('[aria-live="polite"]');
		expect(live).toHaveLength(1);
		await expect.element(live[0]).toHaveTextContent('„Tool A“ hinzugefügt');
		await screen.getByRole('button', { name: '„Tool A“ entfernen' }).click();
		await expect.element(live[0]).toHaveTextContent('„Tool A“ entfernt');
	});

	it('marks the add field as a gap while empty', async () => {
		const screen = await render(ItemList, {
			props: { items: [], onchange: () => {}, label: 'Tools', id: 'tools', empty: true }
		});
		await expect
			.element(screen.getByRole('textbox', { name: 'Tools' }))
			.toHaveAccessibleDescription('noch offen');
	});
});
