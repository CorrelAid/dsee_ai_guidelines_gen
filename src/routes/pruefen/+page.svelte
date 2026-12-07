<script lang="ts">
	import { theme } from '#lib/content.ts';
	import CopyIconButton from '#lib/components/CopyIconButton.svelte';
	import DocView from '#lib/components/DocView.svelte';
	import { htmlLogo, toHtml, toPlainText } from '#lib/export/text.ts';
	import type { DocModel } from '#lib/model.ts';
	import IssueSummary from '#lib/components/IssueSummary.svelte';
	import PrevNext from '#lib/components/PrevNext.svelte';
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';

	const app = useApp();

	/** whole guideline with formatting, as „Mit Formatierung“ on the download page */
	async function html(doc: DocModel) {
		const branding = $state.snapshot(app.state.branding);
		const logo = await htmlLogo(theme, branding, doc).catch(() => null);
		return toHtml(doc, theme, branding, logo);
	}
</script>

<svelte:head>
	<title>{t('review.title')} – {t('app.title')}</title>
</svelte:head>

<h1>{t('review.title')}</h1>
<p class="page-lead">{t('review.intro')}</p>

<IssueSummary />

<section class="document" aria-label={t('review.document')}>
	{#if app.result.doc}
		{@const doc = app.result.doc}
		<div class="copy">
			<CopyIconButton
				html={() => html(doc)}
				plain={() => toPlainText(doc, theme)}
				label={t('review.copy')}
				doneLabel={t('review.copied')}
			/>
		</div>
		<DocView doc={app.result.doc} numbering={theme.headings.numbering} titleLevel={2} />
	{:else}
		<p role="alert">{t('app.previewError')} {app.result.error}</p>
	{/if}
</section>

<PrevNext current="pruefen" />

<style>
	.copy {
		position: absolute;
		top: var(--spacing-sm);
		right: var(--spacing-sm);
	}
	/* keep the long title clear of the copy icon */
	.document :global(.title) {
		padding-right: var(--spacing-xl);
	}
	.document {
		position: relative;
		margin-top: var(--spacing-xl);
		background: var(--color-surface);
		border: var(--control-border-width) solid var(--color-border);
		border-radius: var(--radius-lg);
		padding: var(--spacing-lg);
	}
	@media (max-width: 768px) {
		.document {
			padding: var(--spacing-base);
		}
	}
</style>
