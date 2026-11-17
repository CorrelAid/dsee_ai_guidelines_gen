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
	{#if app.result.fallback}<p class="dev-note">{t('app.devFallback')}</p>{/if}
	{#if app.result.doc}
		<DocView doc={app.result.doc} numbering={theme.headings.numbering} titleLevel={2} />
	{:else}
		<p role="alert">{t('app.previewError')} {app.result.error}</p>
	{/if}
</section>

<PrevNext current="pruefen" />

<style>
	.ok {
		padding: 0.6rem 0.8rem;
		border-radius: 6px;
		background: var(--ui-ok-bg);
		color: var(--ui-ok-text);
	}
	.document {
		margin-top: 2rem;
		background: var(--ui-paper);
		border: 1px solid var(--ui-border);
		border-radius: 8px;
		padding: 1.5rem;
	}
	.dev-note {
		font-size: 0.85rem;
		background: var(--ui-info-bg);
		padding: 0.3rem 0.5rem;
	}
	@media (max-width: 768px) {
		.document {
			padding: 1rem;
		}
	}
</style>
