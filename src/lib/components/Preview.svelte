<!--
  Live preview. Shows the current section; on the setup step the document frame. A card's
  „In der Vorschau zeigen“ button (previewTarget) highlights its block and scrolls to it, or to a
  dashed „Nicht enthalten“ marker where the block would be (#83). Desktop: sticky panel. Mobile (≤ 768px): hidden behind a
  toggle button that opens a Bits UI Dialog.
-->
<script lang="ts">
	import { Dialog } from 'bits-ui';
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { resolve as resolveDoc } from '#lib/engine/resolve.ts';
	import type { DocModel } from '#lib/model.ts';
	import {
		blockRefs,
		filterBody,
		plainText,
		sectionBody,
		srcMatches
	} from '#lib/preview-filter.ts';
	import { useApp } from '#lib/state/context.ts';
	import { indexBlocks } from '#lib/state/keys.ts';
	import { previewTarget } from '#lib/state/preview-target.svelte.ts';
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

	// a request from another step is over once the preview shows this one
	$effect(() => {
		const s = step;
		untrack(() => previewTarget.keepOnly(s));
	});

	/** the block a card's „In der Vorschau zeigen“ asked for (#83); nothing else moves the preview */
	const target = $derived.by(() => {
		const p = previewTarget.get(step);
		return p && index.has(p.ref) ? p : null;
	});
	/** the shown block and everything nested in it */
	const selRefs = $derived(target ? blockRefs(index, target.ref) : []);
	/** output of the shown block alone (empty when it's switched off / excluded) */
	const selBody = $derived(
		target && app.result.doc ? filterBody(app.result.doc.body, index, target.ref) : []
	);

	/**
	 * Preview-only document with a marker where the shown block would be, when it isn't in the
	 * guideline. Copy, PDF, Word and text always use app.result.doc, which never has a marker.
	 */
	const marked = $derived.by((): DocModel | null => {
		if (!target || selBody.length || !app.result.doc) return null;
		try {
			return resolveDoc(app.content, app.state, undefined, { marker: target.ref });
		} catch {
			return null;
		}
	});

	/** Whole current section; on the setup step the document frame. */
	const view = $derived.by((): { doc: DocModel; frame: boolean } | null => {
		const doc = marked ?? app.result.doc;
		if (!doc) return null;
		if (!section) return { doc: { ...doc, body: [] }, frame: true };
		return { doc: { ...doc, body: sectionBody(doc.body, section.id) }, frame: false };
	});
	/** the current section as exported (no marker), for the copy button */
	const copyBody = $derived(
		section && app.result.doc ? sectionBody(app.result.doc.body, section.id) : []
	);

	/** last request each rendered copy (sidebar, dialog) scrolled to */
	const scrolled = new WeakMap<HTMLElement, number>();

	/**
	 * Highlight the shown block (or its marker) in the rendered section. Scrolls it into view inside
	 * the preview panel (not the page) once per request; later document changes keep the highlight
	 * but don't move the preview.
	 */
	function highlight(refs: string[], seq: number, doc: unknown) {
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
				if (!first || !box || scrolled.get(node) === seq) return;
				scrolled.set(node, seq);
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
	 * Polite announcement, only for the explicit „zeigen“ action (not on every focus or keystroke):
	 * the block's text, or that it isn't included. Cleared first and set again after a short pause,
	 * so asking for the same block again is announced again (same pattern as the copy confirmation).
	 */
	let said = $state('');
	let sayTimer: ReturnType<typeof setTimeout> | undefined;
	function announce(text: string) {
		clearTimeout(sayTimer);
		said = '';
		sayTimer = setTimeout(() => (said = text), 100);
	}
	$effect(() => () => clearTimeout(sayTimer));
	// a request made before the preview was there (the /design/ demo) only highlights
	let handled = untrack(() => previewTarget.get(step)?.seq ?? 0);
	$effect(() => {
		const req = target;
		if (!req || req.seq === handled) return;
		handled = req.seq;
		untrack(() => {
			// mobile: the preview sits behind the „Vorschau“ toggle; open it at the block
			if (matchMedia('(max-width: 768px)').matches) {
				openedBy = req.opener;
				open = true;
			}
			announce(selBody.length ? plainText(selBody) : t('preview.excluded'));
		});
	});

	/** the card button that opened the dialog, if one did (not the „Vorschau“ toggle) */
	let openedBy: HTMLElement | null = null;

	/** After a card's button opened the dialog, closing it returns focus to that button. */
	function returnFocus(e: Event) {
		const opener = openedBy;
		openedBy = null;
		if (opener?.isConnected) {
			e.preventDefault();
			opener.focus();
		}
	}
</script>

{#snippet body()}
	{#if view}
		<div
			class="paper"
			style:--doc-color-primary={primary}
			{@attach highlight(selRefs, target?.seq ?? 0, view)}
		>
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
	{#if view && !view.frame && copyBody.length}
		{@const body = copyBody}
		<CopyIconButton
			html={() => bodyHtml(body, theme, $state.snapshot(app.state.branding))}
			plain={() => bodyPlainText(body)}
			label={t('preview.copy')}
			doneLabel={t('preview.copied')}
		/>
	{/if}
{/snippet}

{#snippet live()}
	<p class="sr-only" aria-live="polite" aria-atomic="true">{said}</p>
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
			<Dialog.Content class="dialog-content preview-dialog" onCloseAutoFocus={returnFocus}>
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
	.paper :global(.is-selected:not(.excluded)) {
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
