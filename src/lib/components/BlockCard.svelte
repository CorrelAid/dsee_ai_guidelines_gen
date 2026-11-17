<!--
  One config block as a card: text block (required → FixedCard, optional → ToggleCard) or choice
  block (VariantGroup, or ListBlock for compact checkbox lists). A false condition shows the card
  disabled with an automatic reason. Also help, [+Label] addition and nested children.
-->
<script lang="ts">
	import { isChoice, type Block } from '#lib/schema/content.ts';
	import { useApp } from '#lib/state/context.ts';
	import { anchor, blockKey } from '#lib/state/keys.ts';
	import { toggleOn } from '#lib/state/selection.ts';
	import { t } from '#lib/ui.ts';
	import AppendField from './AppendField.svelte';
	import BlockCard from './BlockCard.svelte';
	import FixedCard from './FixedCard.svelte';
	import HelpDetails from './HelpDetails.svelte';
	import ListBlock from './ListBlock.svelte';
	import ToggleCard from './ToggleCard.svelte';
	import VariantGroup from './VariantGroup.svelte';

	let {
		section,
		block,
		parentDisabled = false
	}: { section: string; block: Block; parentDisabled?: boolean } = $props();
	const app = useApp();
	const key = $derived(blockKey(section, block.id));
	const activity = $derived(app.activityOf(key));
	const disabled = $derived(parentDisabled || !activity.whenOk);
	const childrenOff = $derived(!toggleOn(app.state, key, block));
	/** card kind (CSS class): fixed / toggle / choice-one / choice-many / list */
	const kind = $derived(
		isChoice(block)
			? compactList(block)
				? 'list'
				: `choice-${block.choose}`
			: block.required
				? 'fixed'
				: 'toggle'
	);
	const appendLabel = $derived(app.appendLabel(key));

	/** Checkbox list (no option labels, or own entries allowed) instead of option cards. */
	function compactList(b: Block): boolean {
		return (
			isChoice(b) &&
			b.choose === 'many' &&
			(b.allowCustom !== undefined || b.options.every((o) => o.label === undefined))
		);
	}
</script>

<div
	class="card type-{kind}"
	class:disabled
	id={anchor.block(key)}
	aria-disabled={disabled ? 'true' : undefined}
>
	{#if !activity.whenOk && activity.reason}
		<p class="when-reason"><strong>{t('when.disabled')}:</strong> {activity.reason}</p>
	{/if}
	<fieldset class="plain" {disabled}>
		{#if !isChoice(block)}
			{#if block.required}
				<FixedCard {section} {block} {disabled} />
			{:else}
				<ToggleCard {section} {block} {disabled} />
			{/if}
		{:else if kind === 'list'}
			<ListBlock {section} {block} {disabled} />
		{:else}
			<VariantGroup {section} {block} {disabled} />
		{/if}
		{#if appendLabel !== undefined}
			<AppendField appendKey={key} label={appendLabel} {disabled} />
		{/if}
	</fieldset>
	{#if block.help}<HelpDetails text={block.help} />{/if}

	{#if block.children?.length}
		<div class="children">
			{#if childrenOff}
				<p class="children-note">{t('children.disabled')}</p>
			{/if}
			{#each block.children as child (child.id)}
				<BlockCard {section} block={child} parentDisabled={disabled || childrenOff} />
			{/each}
		</div>
	{/if}
</div>

<style>
	.card {
		border: 1px solid var(--ui-border);
		border-radius: 8px;
		padding: 0.85rem 1rem;
		margin-bottom: 0.85rem;
		background: var(--ui-surface);
		scroll-margin-top: 1rem;
	}
	.card.disabled {
		background: var(--ui-surface-muted);
	}
	.card.disabled > .plain {
		opacity: 0.7;
	}
	.card :global(.card) {
		margin-bottom: 0.5rem;
	}
	.plain {
		border: 0;
		margin: 0;
		padding: 0;
		min-width: 0;
	}
	.when-reason {
		margin: 0 0 0.5rem;
		padding: 0.4rem 0.6rem;
		border-radius: 4px;
		background: var(--ui-info-bg);
		font-size: 0.95em;
	}
	.children {
		margin: 0.75rem 0 0 1.25rem;
		padding-left: 0.75rem;
		border-left: 3px solid var(--ui-border);
	}
	.children-note {
		margin: 0 0 0.5rem;
		font-size: 0.9em;
		color: var(--ui-muted);
	}
</style>
