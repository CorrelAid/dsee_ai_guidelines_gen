<!--
  Choice block (choose: many) as a compact checkbox list: optional lead text, a checkbox per option,
  own entries (ItemList) when `allowCustom` is set.
-->
<script lang="ts">
	import type { ChoiceBlock } from '#lib/schema/content.ts';
	import { useApp } from '#lib/state/context.ts';
	import { blockKey, optionKey } from '#lib/state/keys.ts';
	import { chosenIds, inConfigOrder } from '#lib/state/selection.ts';
	import { t } from '#lib/ui.ts';
	import BlockCard from './BlockCard.svelte';
	import { stripLeadLabel } from './card-lead.ts';
	import CardText from './CardText.svelte';
	import ItemList from './ItemList.svelte';

	let {
		section,
		block,
		disabled = false
	}: { section: string; block: ChoiceBlock; disabled?: boolean } = $props();
	const app = useApp();
	const key = $derived(blockKey(section, block.id));
	const selected = $derived(chosenIds(app.state, key, block));
	const custom = $derived(app.state.customItems[key] ?? []);
	const rich = $derived(app.content.rich[key]);
	const customLabel = $derived(block.allowCustom ?? t('list.custom'));

	function toggle(id: string, on: boolean) {
		const next = on ? [...selected, id] : selected.filter((x) => x !== id);
		app.state.selections[key] = inConfigOrder(next, block.options);
	}
</script>

<fieldset class="list" {disabled}>
	<legend>{block.label}</legend>
	{#if rich?.length}
		<CardText {rich} owner={key} inputs={app.inputsOf(key)} appendKey={key} />
	{/if}
	<ul>
		{#each block.options as option (option.id)}
			{@const okey = optionKey(section, block.id, option.id)}
			{@const on = selected.includes(option.id)}
			<li>
				<input
					type="checkbox"
					id="c-{okey}"
					checked={on}
					onchange={(e) => toggle(option.id, e.currentTarget.checked)}
				/>
				<label for="c-{okey}"
					>{#if option.label}<strong>{option.label}:</strong>
					{/if}<CardText
						rich={stripLeadLabel(app.content.rich[okey], option.label)}
						owner={okey}
						phrasing
					/></label
				>
			</li>
			{#each option.children ?? [] as child (child.id)}
				<li><BlockCard {section} block={child} parentDisabled={disabled || !on} /></li>
			{/each}
		{/each}
	</ul>
	{#if block.allowCustom !== undefined || custom.length}
		<ItemList
			items={custom}
			onchange={(items) => (app.state.customItems[key] = items)}
			label={customLabel}
			id="add-{key}"
		/>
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
</style>
