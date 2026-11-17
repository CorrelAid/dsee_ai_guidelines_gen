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
					<li data-src={item.src}>{@render blocks(item.c, false)}</li>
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
		font-family: var(--font-body, inherit);
		font-size: var(--font-size-base, 1rem);
		line-height: var(--line-height, 1.5);
		color: var(--color-text, #1d1d1b);
		overflow-wrap: break-word;
	}
	.title {
		font-family: var(--font-heading, inherit);
		font-size: var(--h1-size, 1.6em);
		color: var(--color-primary, #3e7a99);
		margin: 0 0 0.25em;
		line-height: 1.2;
	}
	.h2 {
		font-family: var(--font-heading, inherit);
		font-size: var(--h2-size, 1.25em);
		color: var(--color-primary, #3e7a99);
		margin: 1.2em 0 0.4em;
	}
	.h3 {
		font-family: var(--font-heading, inherit);
		font-size: var(--h3-size, 1.05em);
		color: var(--color-text, #1d1d1b);
		margin: 1em 0 0.3em;
	}
	.num {
		margin-right: 0.4em;
	}
	.meta,
	footer {
		color: var(--color-muted, #6b6b6b);
		font-size: 0.9em;
	}
	p {
		margin: 0 0 var(--paragraph-space-after, 0.5em);
	}
	ul {
		margin: 0 0 var(--paragraph-space-after, 0.5em);
		padding-left: var(--list-indent, 1.25em);
	}
	li {
		margin-bottom: var(--list-item-spacing, 0.25em);
	}
	li > :global(p:last-child),
	li > :global(ul:last-child) {
		margin-bottom: 0;
	}
	footer {
		margin-top: 1.5em;
		border-top: 1px solid var(--color-rule, #d9d9d9);
		padding-top: 0.5em;
	}
	.gap {
		background: var(--color-gap, #fff3b0);
		color: inherit;
		padding: 0 0.15em;
		border-radius: 2px;
	}
	.gap a {
		color: inherit;
	}
	.empty {
		color: var(--color-muted, #6b6b6b);
	}
</style>
