<!--
  Live preview. Shows only the selected block of the current step (with its section heading);
  on the setup step the document frame. Desktop: sticky panel. Mobile (≤ 768px): hidden behind a
  toggle button that opens a Bits UI Dialog.
-->
<script lang="ts">
	import { Dialog } from 'bits-ui';
	import { Debounced } from 'runed';
	import { resolve } from '$app/paths';
	import type { DocModel } from '#lib/model.ts';
	import { filterBody, inlineText, plainText } from '#lib/preview-filter.ts';
	import { useApp } from '#lib/state/context.ts';
	import { focus } from '#lib/state/focus.svelte.ts';
	import { indexBlocks } from '#lib/state/keys.ts';
	import { t } from '#lib/ui.ts';
	import DocView from './DocView.svelte';

	/** 'setup' or a section id */
	let { step }: { step: string } = $props();

	const app = useApp();
	let open = $state(false);
	const primary = $derived(
		/^#[0-9a-fA-F]{6}$/.test(app.state.branding.primary ?? '') ? app.state.branding.primary : null
	);

	const index = $derived(indexBlocks(app.content.config));
	const section = $derived(app.content.config.sections.find((s) => s.id === step));
	const picked = $derived(focus.get(step));

	/** Default when nothing is selected: first block of the section that is part of the document. */
	const fallback = $derived.by(() => {
		const doc = app.result.doc;
		if (!doc || !section) return null;
		for (const [ref, info] of index)
			if (info.section === section.id && filterBody(doc.body, index, ref).length) return ref;
		return null;
	});
	const ref = $derived(picked && index.has(picked) ? picked : fallback);
	const hint = $derived(section !== undefined && !picked);

	const view = $derived.by((): { doc: DocModel; frame: boolean; excluded: boolean } | null => {
		const doc = app.result.doc;
		if (!doc) return null;
		if (!section) return { doc: { ...doc, body: [] }, frame: true, excluded: false };
		const body = ref ? filterBody(doc.body, index, ref) : [];
		return { doc: { ...doc, body }, frame: false, excluded: body.length === 0 };
	});

	/** Announce changes politely, but not on every keystroke. */
	const announcement = new Debounced(
		() =>
			view
				? view.frame
					? inlineText(view.doc.frame.title)
					: view.excluded
						? t('preview.excluded')
						: plainText(view.doc.body)
				: '',
		300
	);
</script>

{#snippet body()}
	{#if view}
		{#if hint}<p class="hint">{t('preview.hint')}</p>{/if}
		<div class="paper" style:--doc-color-primary={primary}>
			{#if view.excluded}
				<p class="muted">{t('preview.excluded')}</p>
			{:else}
				<DocView
					doc={view.doc}
					numbering="none"
					titleLevel={2}
					frame={view.frame}
					showEmpty={false}
				/>
			{/if}
		</div>
		<p class="full"><a href={resolve('pruefen/')}>{t('preview.full')}</a></p>
	{:else}
		<p class="error" role="alert">{t('app.previewError')} {app.result.error}</p>
	{/if}
{/snippet}

{#snippet live()}
	<p class="sr-only" aria-live="polite" aria-atomic="true">{announcement.current}</p>
{/snippet}

<aside class="preview" aria-labelledby="preview-title">
	<h2 id="preview-title" class="preview-title">{t('preview.title')}</h2>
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
					<Dialog.Close class="secondary">{t('preview.close')}</Dialog.Close>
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
	.preview-title {
		font-size: var(--font-size-xs);
		text-transform: uppercase;
		letter-spacing: var(--letter-spacing-lg);
		color: var(--color-muted);
		margin: 0 0 var(--spacing-md);
	}
	.mobile {
		display: none;
	}
	.error {
		color: var(--color-warning);
	}
	.hint,
	.muted {
		color: var(--color-muted);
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
