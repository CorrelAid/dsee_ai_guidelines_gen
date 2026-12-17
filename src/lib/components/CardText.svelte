<!--
  Full text of a config block/variant/item (RichText from content.rich) for the form cards.
  Inputs appear inline at their token, global variables as chips linking to /setup,
  gender tokens follow the chosen style, [+Label] shows the user's addition if filled.
  A chip's name is its visible text; „noch offen“ and where to change it are its description
  (hidden spans after the text, referenced by aria-describedby; hidden, so they stay out of a
  surrounding <label>'s name).
  A lone full stop (or other closing punctuation) right after an input at the end of a paragraph
  or list item is left out: next to a field it reads as stray. The document keeps it.
  A paragraph with a block field (`list`: ItemList, a list and a group of fields; `url`, `long`:
  own line below the text, see InlineInput) is a <div>: a <ul> can't be inside a <p>.
-->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve -- external links from the config; internal hrefs ("/…") come from resolve() */
	import { resolve } from '$app/paths';
	import type { Path } from '$app/types';
	import type { RichText, RtInline } from '#lib/model.ts';
	import type { Input } from '#lib/schema/content.ts';
	import { useApp } from '#lib/state/context.ts';
	import { anchor, displayDate, inputKey } from '#lib/state/keys.ts';
	import { t } from '#lib/ui.ts';
	import InlineInput from './InlineInput.svelte';

	interface Props {
		rich: RichText | undefined;
		/** "section.block" or "section.block.option": owner of local inputs */
		owner?: string;
		inputs?: Record<string, Input>;
		/** state.appends key (owner of the [+Label] addition) */
		appendKey?: string;
		disabled?: boolean;
		onfill?: () => void;
		/** render only phrasing content (spans), for use inside a <label> */
		phrasing?: boolean;
		/** the card's title: a list field with the same label doesn't repeat it visibly */
		title?: string;
	}

	let {
		rich = [],
		owner = '',
		inputs = {},
		appendKey,
		disabled = false,
		onfill,
		phrasing = false,
		title
	}: Props = $props();
	const app = useApp();
	const variables = $derived(app.content.config.variables);
	const uid = $props.id();
	const descEdit = `${uid}-chip-edit`;
	const descFill = `${uid}-chip-fill`;

	/** chips in the text (vars other than the version): only then render the descriptions */
	function hasChip(nodes: RtInline[]): boolean {
		return nodes.some(
			(n) =>
				(n.t === 'var' && n.name !== 'version') ||
				((n.t === 'bold' || n.t === 'italic' || n.t === 'link') && hasChip(n.c))
		);
	}
	const chips = $derived(rich.some((b) => (b.t === 'p' ? hasChip(b.c) : b.items.some(hasChip))));

	/** fields placed on their own line below the text (InlineInput), not inline */
	const BLOCK_FIELDS = new Set(['list', 'url', 'long']);
	function hasBlockField(nodes: RtInline[]): boolean {
		return nodes.some(
			(n) =>
				(n.t === 'input' && BLOCK_FIELDS.has(inputs[n.id]?.type ?? '')) ||
				((n.t === 'bold' || n.t === 'italic' || n.t === 'link') && hasBlockField(n.c))
		);
	}

	/** "/links/" in the content → app route under the base path, same tab */
	function internalHref(href: string): string {
		return resolve(href.slice(1) as Path);
	}

	/** closing punctuation alone after an input, at the end of the line (see header) */
	function strayAfterInput(nodes: RtInline[], i: number): boolean {
		const n = nodes[i];
		return (
			n.t === 'text' &&
			i === nodes.length - 1 &&
			nodes[i - 1]?.t === 'input' &&
			/^\s*[.,;:!?]\s*$/.test(n.v)
		);
	}

	function varText(name: string): { text: string; empty: boolean } {
		if (name === 'version') return { text: app.content.config.meta.version, empty: false };
		const raw = app.variable(name);
		const def = variables.find((v) => v.id === name);
		if (raw.trim() === '') return { text: def?.placeholder ?? def?.label ?? name, empty: true };
		if (def?.type === 'date') return { text: displayDate(raw), empty: false };
		return { text: raw, empty: false };
	}
</script>

{#snippet inlines(nodes: RtInline[])}
	{#each nodes as n, i (i)}
		{#if n.t === 'text'}{#if !strayAfterInput(nodes, i)}{n.v}{/if}{:else if n.t === 'bold'}<strong
				>{@render inlines(n.c)}</strong
			>{:else if n.t === 'italic'}<em>{@render inlines(n.c)}</em
			>{:else if n.t === 'link' && n.href.startsWith('/')}<a href={internalHref(n.href)}
				>{@render inlines(n.c)}</a
			>{:else if n.t === 'link'}<a href={n.href} target="_blank" rel="noopener noreferrer"
				>{@render inlines(n.c)}</a
			>{:else if n.t === 'gender'}{app.gender(n.star, n.binary)}{:else if n.t === 'var'}
			{@const v = varText(n.name)}
			{#if n.name === 'version'}{v.text}{:else}<a
					class="chip"
					class:empty={v.empty}
					href="{resolve('setup/')}#{anchor.variable(n.name)}"
					title={t(v.empty ? 'chip.fill' : 'chip.edit')}
					aria-describedby={v.empty ? descFill : descEdit}>{v.empty ? `[${v.text}]` : v.text}</a
				>{/if}
		{:else if n.t === 'input'}
			{@const def = inputs[n.id]}
			{#if def}<InlineInput
					key={inputKey(owner, n.id)}
					id={anchor.field(owner, n.id)}
					{def}
					{disabled}
					{onfill}
					hideLabel={def.label === title}
				/>{:else}[{n.id}]{/if}
		{:else if n.t === 'append' && appendKey && (app.state.appends[appendKey] ?? '').trim()}<span
				class="append">{app.state.appends[appendKey]}</span
			>{/if}
	{/each}
{/snippet}

{#if phrasing}
	<span class="card-text">
		{#each rich as block, i (i)}
			{#if block.t === 'p'}
				<span class="p">{@render inlines(block.c)}</span>
			{:else}
				{#each block.items as item, j (j)}
					<span class="li">{@render inlines(item)}</span>
				{/each}
			{/if}
		{/each}
	</span>
{:else}
	<div class="card-text">
		{#each rich as block, i (i)}
			{#if block.t === 'p' && hasBlockField(block.c)}
				<div class="p">{@render inlines(block.c)}</div>
			{:else if block.t === 'p'}
				<p>{@render inlines(block.c)}</p>
			{:else}
				<ul>
					{#each block.items as item, j (j)}
						<li>{@render inlines(item)}</li>
					{/each}
				</ul>
			{/if}
		{/each}
	</div>
{/if}
{#if chips}<span hidden id={descFill}>{t('chip.fill')}</span><span hidden id={descEdit}
		>{t('chip.edit')}</span
	>{/if}

<style>
	.card-text :global(p) {
		margin: 0 0 var(--spacing-sm);
	}
	.card-text :global(p:last-child) {
		margin-bottom: 0;
	}
	.card-text :global(ul) {
		margin: var(--spacing-xs) 0 var(--spacing-sm);
		padding-left: var(--spacing-base);
	}
	.card-text {
		display: block;
	}
	.p {
		display: block;
		margin: 0 0 var(--spacing-sm);
	}
	.p:last-child {
		margin-bottom: 0;
	}
	.li {
		display: list-item;
		margin-left: var(--spacing-base);
	}
	.chip {
		display: inline-block;
		padding: 0 var(--spacing-sm);
		border-radius: var(--radius-full);
		background: var(--color-surface-muted);
		color: inherit;
		text-decoration: none;
		border: var(--control-border-width) solid var(--color-border);
		line-height: var(--line-height-normal);
	}
	.chip:hover {
		text-decoration: underline;
	}
	.chip.empty {
		background: var(--color-gap);
		border-color: transparent;
		color: var(--color-warning);
	}
	.append {
		background: var(--color-surface-muted);
	}
</style>
