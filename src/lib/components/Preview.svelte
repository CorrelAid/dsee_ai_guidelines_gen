<!--
  Live preview of the document. Desktop: sticky panel. Mobile (≤ 768px): hidden behind a toggle
  button that opens a Bits UI Dialog.
-->
<script lang="ts">
	import { Dialog } from 'bits-ui';
	import { theme } from '#lib/content.ts';
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';
	import DocView from './DocView.svelte';

	const app = useApp();
	let open = $state(false);
	const primary = $derived(
		/^#[0-9a-fA-F]{6}$/.test(app.state.branding.primary ?? '') ? app.state.branding.primary : null
	);
</script>

{#snippet body()}
	{#if app.result.doc}
		<div class="paper" style:--doc-color-primary={primary}>
			<DocView doc={app.result.doc} numbering={theme.headings.numbering} titleLevel={2} />
		</div>
	{:else}
		<p class="error" role="alert">{t('app.previewError')} {app.result.error}</p>
	{/if}
{/snippet}

<aside class="preview" aria-labelledby="preview-title">
	<h2 id="preview-title" class="preview-title">{t('preview.title')}</h2>
	<p class="sr-only">{t('preview.live')}</p>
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
	@media (max-width: 768px) {
		.preview {
			display: none;
		}
		.mobile {
			display: block;
		}
	}
</style>
