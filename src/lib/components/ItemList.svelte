<!--
  Several single entries (#68): own entries of a choice list (`allowCustom`, ListBlock) and `list`
  fields (InlineInput). Each entry is a row with an editable text field and a ✕ remove button; below,
  a labelled add field with „Hinzufügen“ (Enter adds too). Pasting several lines into the add field
  adds one entry per non-empty line. Storage stays with the caller: it gets the new array via
  `onchange` (customItems keep the array, list fields join it with newlines).
  Added/removed entries are announced in a polite live region; after removing, focus moves to the
  next row, or to the add field.
-->
<script lang="ts">
	import { tick } from 'svelte';
	import { Confirmation } from '#lib/state/confirm.svelte.ts';
	import { t, tn } from '#lib/ui.ts';

	interface Props {
		items: string[];
		onchange: (items: string[]) => void;
		/** visible label of the add field; also names the list */
		label: string;
		/** id of the add field (anchor target of gap links) */
		id: string;
		/** name of an entry's field, numbered („<itemLabel> 2“); defaults to `label` */
		itemLabel?: string;
		placeholder?: string;
		disabled?: boolean;
		/** the list leaves a gap in the document: warning style + „noch offen“ on the add field */
		empty?: boolean;
		/** label for screen readers only (e.g. the card title already says it) */
		hideLabel?: boolean;
	}

	let {
		items,
		onchange,
		label,
		id,
		itemLabel,
		placeholder,
		disabled = false,
		empty = false,
		hideLabel = false
	}: Props = $props();

	let draft = $state('');
	let addField = $state<HTMLInputElement>();
	const rows: HTMLInputElement[] = $state([]);
	const status = new Confirmation(4000);
	const name = (i: number) => `${itemLabel ?? label} ${i + 1}`;

	/** adds the non-empty (trimmed) lines of `text`; returns how many */
	function addLines(text: string): number {
		const lines = text
			.split(/\r?\n/)
			.map((l) => l.trim())
			.filter(Boolean);
		if (!lines.length) return 0;
		onchange([...items, ...lines]);
		status.confirm(
			lines.length === 1 ? t('list.added', { text: lines[0] }) : tn('list.addedMany', lines.length)
		);
		return lines.length;
	}

	function add() {
		if (addLines(draft)) draft = '';
	}

	function paste(e: ClipboardEvent & { currentTarget: HTMLInputElement }) {
		const text = e.clipboardData?.getData('text/plain') ?? '';
		if (!/[\r\n]/.test(text)) return;
		e.preventDefault();
		const el = e.currentTarget;
		const start = el.selectionStart ?? draft.length;
		const end = el.selectionEnd ?? draft.length;
		addLines(draft.slice(0, start) + text + draft.slice(end));
		draft = '';
	}

	function update(i: number, v: string) {
		onchange(items.map((x, j) => (j === i ? v : x)));
	}

	async function remove(i: number) {
		const entry = items[i];
		onchange(items.filter((_, j) => j !== i));
		status.confirm(t('list.removed', { text: entry.trim() || name(i) }));
		await tick();
		(rows[i] ?? addField)?.focus();
	}
</script>

<div class="item-list">
	{#if items.length}
		<ul class="entries" aria-label={label}>
			{#each items as entry, i (i)}
				<li>
					<input
						type="text"
						bind:this={rows[i]}
						aria-label={name(i)}
						value={entry}
						{disabled}
						oninput={(e) => update(i, e.currentTarget.value)}
					/>
					<button
						type="button"
						class="remove"
						aria-label={t('list.removeLabel', { text: entry.trim() || name(i) })}
						title={t('list.removeLabel', { text: entry.trim() || name(i) })}
						{disabled}
						onclick={() => remove(i)}
					>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
	<label for={id} class:sr-only={hideLabel}>{label}</label>
	<div class="add-row">
		<input
			{id}
			type="text"
			class:empty
			bind:this={addField}
			bind:value={draft}
			{placeholder}
			{disabled}
			aria-describedby={empty ? `${id}-gap` : undefined}
			onpaste={paste}
			onkeydown={(e) => {
				if (e.key === 'Enter') {
					e.preventDefault();
					add();
				}
			}}
		/>
		<button type="button" class="secondary" {disabled} onclick={add}>{t('action.addItem')}</button>
	</div>
	{#if empty}<span class="sr-only" id="{id}-gap">{t('input.empty')}</span>{/if}
	<span class="sr-only" aria-live="polite">{status.message}</span>
</div>

<style>
	.item-list {
		margin: var(--spacing-sm) 0;
	}
	/* also inside card text, whose lists are indented (CardText) */
	.item-list ul.entries {
		list-style: none;
		padding: 0;
		margin: 0 0 var(--spacing-sm);
	}
	li {
		display: flex;
		gap: var(--spacing-xs);
		align-items: center;
		margin-bottom: var(--spacing-xs);
	}
	input {
		flex: 1 1 var(--layout-field-basis);
		min-width: 0;
	}
	label {
		display: block;
		font-size: var(--font-size-sm);
		margin-bottom: var(--spacing-xs);
	}
	.add-row {
		display: flex;
		gap: var(--spacing-sm);
		flex-wrap: wrap;
	}
	/* gap: same look as an empty inline field (InlineInput, #37) */
	input.empty {
		background: var(--color-gap);
		border-color: var(--color-warning-border);
		color: var(--color-warning);
	}
	input.empty::placeholder {
		color: var(--color-warning);
	}
	/* quiet icon button: an action, not a link; square, as high as the field (≥ 24 × 24) */
	.remove {
		flex: none;
		justify-content: center;
		min-width: var(--control-min-height);
		min-height: var(--control-min-height);
		padding: 0;
		background: none;
		border-color: transparent;
		color: var(--color-muted);
	}
	.remove:hover:not(:disabled) {
		background: var(--color-bg-blue);
		color: var(--color-primary);
	}
	svg {
		width: 1.1em;
		height: 1.1em;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}
</style>
