<!--
  One config block as a card: picks the card type, handles `when` (hide or disable with reason),
  help, {{append}} and nested children (disabled while the parent is off).
-->
<script lang="ts">
	import type { Block } from '#lib/schema/content.ts';
	import { useApp } from '#lib/state/context.ts';
	import { anchor, blockKey, richHas } from '#lib/state/keys.ts';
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
	const hidden = $derived(!activity.whenOk && block.whenFalse !== 'disable');
	const disabled = $derived(parentDisabled || !activity.whenOk);
	const childrenOff = $derived(block.type === 'toggle' && !toggleOn(app.state, key, block));
	const hasAppend = $derived(
		richHas(app.content.rich[key], 'append') ||
			(block.variants ?? []).some((v) => richHas(app.content.rich[`${key}.${v.id}`], 'append'))
	);
</script>

{#if !hidden}
	<div
		class="card type-{block.type}"
		class:disabled
		id={anchor.block(key)}
		aria-disabled={disabled ? 'true' : undefined}
	>
		{#if !activity.whenOk && block.whenReason}
			<p class="when-reason"><strong>{t('when.disabled')}:</strong> {block.whenReason}</p>
		{/if}
		<fieldset class="plain" {disabled}>
			{#if block.type === 'fixed'}
				<FixedCard {section} {block} {disabled} />
			{:else if block.type === 'toggle'}
				<ToggleCard {section} {block} {disabled} />
			{:else if block.type === 'list'}
				<ListBlock {section} {block} {disabled} />
			{:else}
				<VariantGroup {section} {block} {disabled} />
			{/if}
			{#if hasAppend}
				<AppendField appendKey={key} label={block.appendLabel} {disabled} />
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
{/if}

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
