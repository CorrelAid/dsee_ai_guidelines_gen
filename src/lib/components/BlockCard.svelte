<!--
  One config block as a card: text block (required → FixedCard, optional → ToggleCard) or choice
  block (VariantGroup, or ListBlock for compact checkbox lists). A false condition shows the card
  disabled with an automatic reason. Also help, [+Label] addition and nested children.
  Top right: „In der Vorschau zeigen“ scrolls the preview to this block and highlights it, or shows
  where it would be when it isn't in the guideline (#83). Options of a choice block have no own
  button: the block's button highlights the chosen ones.
-->
<script lang="ts">
	import { isChoice, type Block } from '#lib/schema/content.ts';
	import { useApp } from '#lib/state/context.ts';
	import { previewTarget } from '#lib/state/preview-target.svelte.ts';
	import { anchor, blockKey } from '#lib/state/keys.ts';
	import { toggleOn } from '#lib/state/selection.ts';
	import { t } from '#lib/ui.ts';
	import AppendField from './AppendField.svelte';
	import BlockCard from './BlockCard.svelte';
	import { cardKind } from './card-kind.ts';
	import FixedCard from './FixedCard.svelte';
	import HelpDetails from './HelpDetails.svelte';
	import IconButton from './IconButton.svelte';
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
	const kind = $derived(cardKind(block));
	const appendLabel = $derived(app.appendLabel(key));

	function show(e: MouseEvent) {
		previewTarget.show(section, key, e.currentTarget as HTMLElement);
	}
</script>

<div
	class="card type-{kind}"
	class:disabled
	id={anchor.block(key)}
	aria-disabled={disabled ? 'true' : undefined}
>
	<!-- outside the fieldset: also works on a disabled card (shows where the block would be) -->
	<span class="show">
		<IconButton
			label={t('preview.show')}
			name={t('preview.showLabel', { label: block.label })}
			onclick={show}
		>
			<!-- „locate“ crosshair (Lucide shape, ISC licence) -->
			<svg
				viewBox="0 0 24 24"
				width="1em"
				height="1em"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				aria-hidden="true"
				><path d="M2 12h3M19 12h3M12 2v3M12 19v3" /><circle cx="12" cy="12" r="7" /><circle
					cx="12"
					cy="12"
					r="3"
				/></svg
			>
		</IconButton>
	</span>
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
		border: var(--control-border-width) solid var(--color-border);
		border-radius: var(--radius-lg);
		padding: var(--spacing-md) var(--spacing-base);
		margin-bottom: var(--spacing-md);
		background: var(--color-surface);
		scroll-margin-top: var(--spacing-base);
		position: relative;
	}
	/* top right; the card's first line (reason, title row, legend) keeps clear of it */
	.show {
		position: absolute;
		top: var(--spacing-xs, 0);
		right: var(--spacing-xs, 0);
	}
	.card > .when-reason,
	.card > .plain > :global(.head),
	.card > .plain > :global(fieldset > legend) {
		padding-right: calc(var(--control-min-height-compact) + var(--spacing-xs));
	}
	.card.disabled {
		background: var(--color-surface-muted);
	}
	.card.disabled > .plain {
		opacity: 0.7;
	}
	/* nested cards (children, option children): no second outline; the .children rule on the
	   left already shows the nesting */
	.card :global(.card) {
		margin-bottom: var(--spacing-sm);
		border: 0;
		padding: var(--spacing-sm) 0;
		background: none;
	}
	.card :global(.card.disabled) {
		background: none;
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
