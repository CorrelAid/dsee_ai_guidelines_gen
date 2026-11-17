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
	{#if app.result.fallback}
		<p class="dev-note">{t('app.devFallback')}</p>
	{/if}
	{#if app.result.doc}
		<div class="paper" style:--color-primary={primary}>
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
		top: 1rem;
		max-height: calc(100vh - 2rem);
		overflow: auto;
		border: 1px solid var(--ui-border);
		border-radius: 8px;
		background: var(--ui-paper);
		padding: 1rem 1.25rem 1.5rem;
		font-size: 0.9rem;
	}
	.preview-title {
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--ui-muted);
		margin: 0 0 0.75rem;
	}
	.mobile {
		display: none;
	}
	.dev-note {
		font-size: 0.8rem;
		background: var(--ui-info-bg);
		padding: 0.3rem 0.5rem;
		border-radius: 4px;
	}
	.error {
		color: var(--ui-warn-text);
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
