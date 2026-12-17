<!--
  One field in a card text. Short fields (text, select) sit inline at their token; `url` and
  `long` are blocks on their own line below the text, full width (a growing inline field would
  jump to the next line while typing, #82); `list` is a block ItemList.
  The container (CardText) renders a paragraph with a block field as <div class="p">.
-->
<script lang="ts">
	import type { Input } from '#lib/schema/content.ts';
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';
	import ItemList from './ItemList.svelte';

	interface Props {
		/** state.inputs key, "section.block[.option].input" */
		key: string;
		def: Input;
		id: string;
		disabled?: boolean;
		/** called when the user types (e.g. to select the owning variant) */
		onfill?: () => void;
		/** list field: keep the label for screen readers only (the card title already says it) */
		hideLabel?: boolean;
	}

	let { key, def, id, disabled = false, onfill, hideLabel = false }: Props = $props();
	const app = useApp();

	const value = $derived(app.state.inputs[key] ?? def.default ?? '');
	/** empty AND needed: the field leaves a gap in the document (not e.g. in an unchosen option) */
	const empty = $derived(value.trim() === '' && app.gapKeys.has(key));

	function set(v: string) {
		app.state.inputs[key] = v;
		if (v.trim() !== '') onfill?.();
	}
	/** „noch offen“ (gap) for screen readers: the fill colour alone says nothing */
	const describedBy = $derived(empty ? `${id}-gap` : undefined);
	/** list fields keep one entry per line in state.inputs (saved states, share links) */
	const items = $derived(value.trim() === '' ? [] : value.split(/\r?\n/));
	const size = $derived(
		Math.min(Math.max(value.length, (def.example ?? def.label).length, 8) + 1, 48)
	);
</script>

{#if def.type === 'select'}
	<select
		{id}
		class="inline-field"
		class:empty
		aria-label={def.label}
		aria-describedby={describedBy}
		{disabled}
		{value}
		onchange={(e) => set(e.currentTarget.value)}
	>
		<option value="">{def.label}: {t('input.choose')}</option>
		{#each def.options ?? [] as opt (opt)}
			<option value={opt}>{opt}</option>
		{/each}
	</select>
{:else if def.type === 'list'}
	<ItemList
		{items}
		onchange={(next) => set(next.join('\n'))}
		label={def.label}
		{id}
		placeholder={def.example?.split('\n')[0]}
		{disabled}
		{empty}
		{hideLabel}
	/>
{:else if def.type === 'long'}
	<textarea
		{id}
		class="inline-field block"
		class:empty
		aria-label={def.label}
		aria-describedby={describedBy}
		placeholder={def.example ?? def.label}
		rows="3"
		{disabled}
		{value}
		oninput={(e) => set(e.currentTarget.value)}></textarea>
{:else}
	<input
		{id}
		class="inline-field"
		class:block={def.type === 'url'}
		class:empty
		type={def.type === 'url' ? 'url' : 'text'}
		inputmode={def.type === 'url' ? 'url' : undefined}
		aria-label={def.label}
		aria-describedby={describedBy}
		placeholder={def.example ?? def.label}
		{size}
		{disabled}
		{value}
		oninput={(e) => set(e.currentTarget.value)}
	/>
{/if}
{#if empty && def.type !== 'list'}<span class="sr-only" id="{id}-gap">{t('input.empty')}</span>{/if}

<style>
	.inline-field {
		font: inherit;
		max-width: 100%;
		padding: var(--spacing-xs) var(--spacing-xs);
		margin: 0;
		border: var(--control-border-width) solid var(--color-border-control);
		border-radius: var(--radius-base);
		background: var(--color-control-bg);
		color: inherit;
		vertical-align: baseline;
	}
	.inline-field:focus {
		background: var(--color-surface);
	}
	/* gap: amber fill + warning border. The fill is only 1.17:1 against the card, so the border
	   (≥ 3:1, contrast.spec.ts) is what still identifies the field as a field (1.4.11, #37);
	   focus ring stays global */
	.inline-field.empty {
		background: var(--color-gap);
		border-color: var(--color-warning-border);
		color: var(--color-warning);
	}
	.inline-field.empty::placeholder {
		color: var(--color-warning);
	}
	.inline-field.block {
		display: block;
		width: 100%;
		margin: var(--spacing-sm) 0;
	}
	.inline-field:disabled {
		opacity: 0.6;
	}
</style>
