<!-- list block: lead text, a checkbox per item, optional custom entries ("Eintrag hinzufügen"). -->
<script lang="ts">
	import type { Block } from '#lib/schema/content.ts';
	import { useApp } from '#lib/state/context.ts';
	import { blockKey, variantKey } from '#lib/state/keys.ts';
	import { inConfigOrder, listValue } from '#lib/state/selection.ts';
	import { t } from '#lib/ui.ts';
	import CardText from './CardText.svelte';

	let {
		section,
		block,
		disabled = false
	}: { section: string; block: Block; disabled?: boolean } = $props();
	const app = useApp();
	const key = $derived(blockKey(section, block.id));
	const items = $derived(block.items ?? []);
	const selected = $derived(listValue(app.state, key, block));
	const custom = $derived(app.state.customItems[key] ?? []);
	const rich = $derived(app.content.rich[key]);
	const customLabel = $derived(block.customLabel ?? t('list.custom'));
	let draft = $state('');

	function toggle(id: string, on: boolean) {
		const next = on ? [...selected, id] : selected.filter((x) => x !== id);
		app.state.selections[key] = inConfigOrder(next, items);
	}

	function add() {
		const v = draft.trim();
		if (!v) return;
		app.state.customItems[key] = [...custom, v];
		draft = '';
	}

	function update(i: number, v: string) {
		app.state.customItems[key] = custom.map((c, j) => (j === i ? v : c));
	}

	function remove(i: number) {
		app.state.customItems[key] = custom.filter((_, j) => j !== i);
	}
</script>

<fieldset class="list" {disabled}>
	<legend>{block.label ?? t('list.legend')}</legend>
	{#if rich?.length}
		<CardText {rich} owner={key} inputs={block.inputs} appendKey={key} />
	{/if}
	<ul>
		{#each items as item (item.id)}
			{@const ikey = variantKey(section, block.id, item.id)}
			<li>
				<input
					type="checkbox"
					id="c-{ikey}"
					checked={selected.includes(item.id)}
					onchange={(e) => toggle(item.id, e.currentTarget.checked)}
				/>
				<label for="c-{ikey}"
					><CardText rich={app.content.rich[ikey]} owner={ikey} phrasing /></label
				>
			</li>
		{/each}
		{#each custom as entry, i (i)}
			<li class="custom">
				<input
					type="text"
					aria-label="{customLabel} {i + 1}"
					value={entry}
					oninput={(e) => update(i, e.currentTarget.value)}
				/>
				<button
					type="button"
					class="link"
					aria-label={t('list.removeLabel', { text: entry })}
					onclick={() => remove(i)}>{t('list.remove')}</button
				>
			</li>
		{/each}
	</ul>
	{#if block.allowCustom}
		<div class="add">
			<label for="add-{key}">{customLabel}</label>
			<div class="add-row">
				<input
					id="add-{key}"
					type="text"
					bind:value={draft}
					onkeydown={(e) => {
						if (e.key === 'Enter') {
							e.preventDefault();
							add();
						}
					}}
				/>
				<button type="button" class="secondary" onclick={add}>{t('action.addItem')}</button>
			</div>
		</div>
	{/if}
</fieldset>

<style>
	.list {
		border: 0;
		padding: 0;
		margin: 0;
		min-width: 0;
	}
	legend {
		font-weight: 600;
		padding: 0;
		margin-bottom: var(--spacing-xs);
	}
	ul {
		list-style: none;
		padding: 0;
		margin: var(--spacing-sm) 0 0;
	}
	li {
		display: flex;
		gap: var(--spacing-sm);
		align-items: flex-start;
		margin-bottom: var(--spacing-xs);
	}
	li > input[type='checkbox'] {
		margin-top: var(--spacing-xs);
	}
	li label {
		cursor: pointer;
	}
	li.custom input {
		flex: 1;
		min-width: 0;
		font: inherit;
	}
	.add {
		margin-top: var(--spacing-sm);
	}
	.add label {
		display: block;
		font-size: var(--font-size-sm);
		margin-bottom: var(--spacing-xs);
	}
	.add-row {
		display: flex;
		gap: var(--spacing-sm);
		flex-wrap: wrap;
	}
	.add-row input {
		flex: 1 1 var(--layout-field-basis);
		min-width: 0;
		font: inherit;
	}
</style>
