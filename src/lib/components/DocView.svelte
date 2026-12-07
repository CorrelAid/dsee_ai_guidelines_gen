<!--
  Renders a DocModel as semantic HTML. Gaps are <mark> elements linking to the step where they
  can be filled. Used by the live preview and the review page.
-->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve -- external links from the config; internal hrefs come from resolve() */
	import type { DocBlock, DocInline, DocModel } from '#lib/model.ts';
	import { sourceHref } from '#lib/state/nav.ts';
	import { t } from '#lib/ui.ts';

	interface Props {
		doc: DocModel;
		/** heading numbering, as theme.headings.numbering */
		numbering?: '1.' | '1.1' | 'none';
		/** heading level of the document title (preview inside a page: 2) */
		titleLevel?: 1 | 2;
		/** link gaps to their step */
		linkGaps?: boolean;
		/** render title, date line and footer (default); false shows only the body */
		frame?: boolean;
		/** show "nothing selected" when the body is empty (default) */
		showEmpty?: boolean;
	}

	let {
		doc,
		numbering = '1.1',
		titleLevel = 1,
		linkGaps = true,
		frame = true,
		showEmpty = true
	}: Props = $props();

	/** heading number per body index */
	const numbers = $derived.by(() => {
		const out: Record<number, string> = {};
		if (numbering === 'none') return out;
		let h2 = 0;
		let h3 = 0;
		doc.body.forEach((b, i) => {
			if (b.t !== 'heading') return;
			if (b.level === 2) {
				h2++;
				h3 = 0;
				out[i] = `${h2}.`;
			} else if (numbering === '1.1') {
				h3++;
				out[i] = `${h2}.${h3}`;
			}
		});
		return out;
	});
	/** title h1 → sections h2/h3; shifted by one when the title is an h2 */
	const shift = $derived(titleLevel - 1);
</script>

{#snippet inlines(nodes: DocInline[])}
	{#each nodes as n, i (i)}
		{#if n.t === 'text'}{n.v}{:else if n.t === 'bold'}<strong>{@render inlines(n.c)}</strong
			>{:else if n.t === 'italic'}<em>{@render inlines(n.c)}</em>{:else if n.t === 'link'}<a
				href={n.href}
				target="_blank"
				rel="noopener noreferrer">{@render inlines(n.c)}</a
			>{:else if n.t === 'gap'}<mark class="gap"
				>{#if linkGaps}<a href={sourceHref(n.src)} title={t('doc.gapLink', { label: n.label })}
						>[{n.label}]</a
					>{:else}[{n.label}]{/if}</mark
			>{/if}
	{/each}
{/snippet}

{#snippet blocks(list: DocBlock[], top: boolean)}
	{#each list as b, i (i)}
		{#if b.t === 'heading'}
			<svelte:element this={`h${b.level + shift}`} class="h{b.level}">
				{#if top && numbers[i]}<span class="num">{numbers[i]}</span>{/if}
				{@render inlines(b.c)}
			</svelte:element>
		{:else if b.t === 'p'}
			<p data-src={b.src}>{@render inlines(b.c)}</p>
		{:else}
			<ul>
				{#each b.items as item, j (j)}
					{#if item.excluded !== undefined}
						<!-- preview only (#83): where a block that isn't in the guideline would be -->
						<li class="excluded" data-src={item.src}>
							<span>{t('preview.notIncluded', { label: item.excluded })}</span>
						</li>
					{:else}
						<li data-src={item.src}>{@render blocks(item.c, false)}</li>
					{/if}
				{/each}
			</ul>
		{/if}
	{/each}
{/snippet}

<article class="doc" lang={doc.frame.language}>
	{#if frame}
		<header>
			<svelte:element this={`h${titleLevel}`} class="title"
				>{@render inlines(doc.frame.title)}</svelte:element
			>
			<p class="meta">
				{t('doc.stand')}: {doc.frame.dateDisplay}
				{#if doc.frame.responsibleRole}
					· {t('doc.responsible')}: {doc.frame.responsibleRole}
				{/if}
			</p>
		</header>
	{/if}
	{#if doc.body.length}
		{@render blocks(doc.body, true)}
	{:else if showEmpty}
		<p class="empty">{t('doc.empty')}</p>
	{/if}
	{#if frame}
		<footer>
			<p class="disclaimer">{@render inlines(doc.frame.disclaimer)}</p>
			{#if doc.frame.footerNote}
				<p class="note">{@render inlines(doc.frame.footerNote)}</p>
			{/if}
		</footer>
	{/if}
</article>

<style>
	.doc {
		font-family: var(--doc-font-body);
		font-size: var(--doc-font-size-base);
		line-height: var(--doc-line-height);
		color: var(--doc-color-text);
		overflow-wrap: break-word;
	}
	.title {
		font-family: var(--doc-font-heading);
		font-size: var(--doc-h1-size);
		color: var(--doc-color-primary);
		margin: 0 0 var(--spacing-xs);
		line-height: var(--line-height-tight);
	}
	.h2 {
		font-family: var(--doc-font-heading);
		font-size: var(--doc-h2-size);
		color: var(--doc-color-primary);
		margin: var(--spacing-base) 0 var(--spacing-sm);
	}
	.h3 {
		font-family: var(--doc-font-heading);
		font-size: var(--doc-h3-size);
		color: var(--doc-color-text);
		margin: var(--spacing-base) 0 var(--spacing-xs);
	}
	.num {
		margin-right: var(--spacing-sm);
	}
	.meta,
	footer {
		color: var(--doc-color-muted);
		font-size: var(--font-size-sm);
	}
	p {
		margin: 0 0 var(--doc-paragraph-space-after);
	}
	ul {
		margin: 0 0 var(--doc-paragraph-space-after);
		padding-left: var(--doc-list-indent);
	}
	li {
		margin-bottom: var(--doc-list-item-spacing);
	}
	li > :global(p:last-child),
	li > :global(ul:last-child) {
		margin-bottom: 0;
	}
	footer {
		margin-top: var(--spacing-lg);
		border-top: var(--control-border-width) solid var(--doc-color-rule);
		padding-top: var(--spacing-sm);
	}
	.gap {
		background: var(--doc-color-gap);
		color: inherit;
		padding: 0 var(--spacing-xs);
		border-radius: var(--radius-sm);
	}
	.gap a {
		color: inherit;
	}
	.empty {
		color: var(--doc-color-muted);
	}
	/* marker of a left-out block: a thin dashed line with a small muted label */
	.excluded {
		list-style: none;
		display: flex;
		align-items: center;
		gap: var(--spacing-sm);
		font-family: var(--font-family-main);
		font-size: var(--font-size-xs);
		color: var(--color-muted);
	}
	.excluded::after {
		content: '';
		flex: 1;
		border-top: var(--control-border-width) dashed var(--color-border-strong);
	}
</style>
