<!--
  Live preview. Shows the current section; the selected block is highlighted and scrolled into view;
  on the setup step the document frame. Desktop: sticky panel. Mobile (≤ 768px): hidden behind a
  toggle button that opens a Bits UI Dialog.
-->
<script lang="ts">
	import { Dialog } from 'bits-ui';
	import { Debounced } from 'runed';
	import { resolve } from '$app/paths';
	import type { DocModel } from '#lib/model.ts';
	import {
		blockRefs,
		filterBody,
		inlineText,
		plainText,
		sectionBody,
		srcMatches
	} from '#lib/preview-filter.ts';
	import { useApp } from '#lib/state/context.ts';
	import { focus } from '#lib/state/focus.svelte.ts';
	import { indexBlocks } from '#lib/state/keys.ts';
	import { t } from '#lib/ui.ts';
	import DocView from './DocView.svelte';
	import { theme } from '#lib/content.ts';
	import { bodyHtml, bodyPlainText } from '#lib/export/text.ts';
	import CloseIcon from './CloseIcon.svelte';
	import CopyIconButton from './CopyIconButton.svelte';
	import IconButton from './IconButton.svelte';

	/** 'setup' or a section id */
	let { step, linkGaps = true }: { step: string; linkGaps?: boolean } = $props();

	const app = useApp();
	let open = $state(false);
	const primary = $derived(
		/^#[0-9a-fA-F]{6}$/.test(app.state.branding.primary ?? '') ? app.state.branding.primary : null
	);

	const index = $derived(indexBlocks(app.content.config));
	const section = $derived(app.content.config.sections.find((s) => s.id === step));
	const picked = $derived.by(() => {
		const p = focus.get(step);
		return p && index.has(p) ? p : null;
	});
	/** the selected block and everything nested in it */
	const selRefs = $derived(picked ? blockRefs(index, picked) : []);
	/** output of the selected block alone (empty when it's switched off / excluded) */
	const selBody = $derived(
		picked && app.result.doc ? filterBody(app.result.doc.body, index, picked) : []
	);

	/** Whole current section; on the setup step the document frame. */
	const view = $derived.by((): { doc: DocModel; frame: boolean } | null => {
		const doc = app.result.doc;
		if (!doc) return null;
		if (!section) return { doc: { ...doc, body: [] }, frame: true };
		return { doc: { ...doc, body: sectionBody(doc.body, section.id) }, frame: false };
	});

	/**
	 * Highlight the selected block in the rendered section and scroll it into view inside the
	 * preview panel (not the page). Re-runs when the selection or the document changes.
	 */
	function highlight(refs: string[], doc: unknown) {
		void doc; // only passed so the attachment re-runs when the rendered document changes
		return (node: HTMLElement) => {
			const frame = requestAnimationFrame(() => {
				let first: HTMLElement | null = null;
				for (const el of node.querySelectorAll<HTMLElement>('[data-src]')) {
					const on = srcMatches(el.dataset.src, refs) && !el.parentElement?.closest('.is-selected');
					el.classList.toggle('is-selected', on);
					if (on) first ??= el;
				}
				const box = node.closest<HTMLElement>('.preview, .preview-dialog');
				if (!first || !box) return;
				const top =
					first.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
				const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
				box.scrollTo({
					top: Math.max(0, top - box.clientHeight / 4),
					behavior: reduce ? 'auto' : 'smooth'
				});
			});
			return () => cancelAnimationFrame(frame);
		};
	}

	/**
	 * Announce the selected block politely, but not on every keystroke. A switched-off block gets
	 * no visible note (the section just shows without highlight); screen readers still hear it.
	 */
	const announcement = new Debounced(() => {
		if (!view) return '';
		if (view.frame) return inlineText(view.doc.frame.title);
		if (!picked) return '';
		return selBody.length ? plainText(selBody) : t('preview.excluded');
	}, 300);
</script>

{#snippet body()}
	{#if view}
		<div class="paper" style:--doc-color-primary={primary} {@attach highlight(selRefs, view)}>
			<DocView
				doc={view.doc}
				numbering="none"
				titleLevel={2}
				frame={view.frame}
				showEmpty={false}
				{linkGaps}
			/>
		</div>
		<p class="full"><a href={resolve('pruefen/')}>{t('preview.full')}</a></p>
	{:else}
		<p class="error" role="alert">{t('app.previewError')} {app.result.error}</p>
	{/if}
{/snippet}

{#snippet copyButton()}
	{#if view && !view.frame && view.doc.body.length}
		{@const body = view.doc.body}
		<CopyIconButton
			html={() => bodyHtml(body, theme, $state.snapshot(app.state.branding))}
			plain={() => bodyPlainText(body)}
			label={t('preview.copy')}
			doneLabel={t('preview.copied')}
		/>
	{/if}
{/snippet}

{#snippet live()}
	<p class="sr-only" aria-live="polite" aria-atomic="true">{announcement.current}</p>
{/snippet}

<aside class="preview" aria-labelledby="preview-title">
	<div class="preview-head">
		<h2 id="preview-title" class="preview-title">{t('preview.title')}</h2>
		{@render copyButton()}
	</div>
	<p class="sr-only">{t('preview.region')}</p>
	{@render live()}
	{@render body()}
</aside>

<div class="mobile">
	<Dialog.Root bind:open>
		<Dialog.Trigger class="preview-toggle">{t('preview.toggle')}</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Overlay class="dialog-overlay" />
			<Dialog.Content class="dialog-content preview-dialog">
				<div class="dialog-head">
					<Dialog.Title class="dialog-title">{t('preview.title')}</Dialog.Title>
					<span class="head-actions">{@render copyButton()}</span>
					<!-- the same ✕ as every other closable dialog (ConfirmDialog, notices) -->
					<IconButton label={t('preview.close')} onclick={() => (open = false)}
						><CloseIcon /></IconButton
					>
				</div>
				{@render live()}
				{@render body()}
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
</div>

<style>
	.preview {
		position: sticky;
		top: var(--spacing-base);
		max-height: calc(100vh - 2 * var(--spacing-base));
		overflow: auto;
		border: var(--control-border-width) solid var(--color-border);
		border-radius: var(--radius-lg);
		background: var(--color-surface);
		padding: var(--spacing-base) var(--spacing-base) var(--spacing-lg);
		font-size: var(--font-size-sm);
	}
	.preview-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--spacing-sm);
		margin: 0 0 var(--spacing-md);
	}
	.head-actions {
		margin-left: auto;
	}
	.preview-title {
		font-size: var(--font-size-xs);
		text-transform: uppercase;
		letter-spacing: var(--letter-spacing-lg);
		color: var(--color-muted);
		margin: 0;
	}
	.mobile {
		display: none;
	}
	.error {
		color: var(--color-warning);
	}
	.paper :global(.is-selected) {
		background: var(--color-bg-blue);
		border-radius: var(--radius-md);
		box-shadow: 0 0 0 var(--spacing-sm) var(--color-bg-blue);
	}
	.full {
		margin: var(--spacing-base) 0 0;
	}
	@media (max-width: 768px) {
		.preview {
			display: none;
		}
		.mobile {
			display: block;
		}
	}
</style>
