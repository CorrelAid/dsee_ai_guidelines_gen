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
		border: var(--control-border-width) solid var(--color-border);
		border-radius: var(--radius-lg);
		padding: var(--spacing-md) var(--spacing-base);
		margin-bottom: var(--spacing-md);
		background: var(--color-surface);
		scroll-margin-top: var(--spacing-base);
	}
	.card.disabled {
		background: var(--color-surface-muted);
	}
	.card.disabled > .plain {
		opacity: 0.7;
	}
	.card :global(.card) {
		margin-bottom: var(--spacing-sm);
	}
	.plain {
		border: 0;
		margin: 0;
		padding: 0;
		min-width: 0;
	}
	.when-reason {
		margin: 0 0 var(--spacing-sm);
		padding: var(--spacing-sm) var(--spacing-sm);
		border-radius: var(--radius-base);
		background: var(--color-surface-muted);
		font-size: var(--font-size-sm);
	}
	.children {
		margin: var(--spacing-md) 0 0 var(--spacing-base);
		padding-left: var(--spacing-md);
		border-left: var(--control-focus-width) solid var(--color-border);
	}
	.children-note {
		margin: 0 0 var(--spacing-sm);
		font-size: var(--font-size-sm);
		color: var(--color-muted);
	}
</style>
