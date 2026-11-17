<script lang="ts">
	import { theme } from '#lib/content.ts';
	import DocView from '#lib/components/DocView.svelte';
	import IssueList from '#lib/components/IssueList.svelte';
	import PrevNext from '#lib/components/PrevNext.svelte';
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';

	const app = useApp();
</script>

<svelte:head>
	<title>{t('review.title')} – {t('app.title')}</title>
</svelte:head>

<h1>{t('review.title')}</h1>
<p>{t('review.intro')}</p>

<section aria-labelledby="issues-title">
	<h2 id="issues-title">{t('review.issues')}</h2>
	{#if app.issues.length}
		<IssueList issues={app.issues} />
	{:else}
		<p class="ok">{t('review.none')}</p>
	{/if}
</section>

<section class="document" aria-label={t('review.document')}>
	{#if app.result.doc}
		<DocView doc={app.result.doc} numbering={theme.headings.numbering} titleLevel={2} />
	{:else}
		<p role="alert">{t('app.previewError')} {app.result.error}</p>
	{/if}
</section>

<PrevNext current="pruefen" />

<style>
	.ok {
		padding: var(--spacing-sm) var(--spacing-md);
		border-radius: var(--radius-md);
		background: var(--color-success-bg);
		color: var(--color-success);
	}
	.document {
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
