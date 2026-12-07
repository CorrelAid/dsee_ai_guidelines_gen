<!--
  Open-points block shown on the review and download pages: a short count and the issue list, or a
  success note when there is nothing left to fill in.
-->
<script lang="ts">
	import { useApp } from '#lib/state/context.ts';
	import { t, tn } from '#lib/ui.ts';
	import IssueList from './IssueList.svelte';

	const app = useApp();
</script>

<section aria-label={t('review.issues')}>
	{#if app.issues.length}
		<p class="count">{tn('step.open', app.issues.length)}</p>
		<IssueList issues={app.issues} />
	{:else}
		<p class="ok">{t('review.none')}</p>
	{/if}
</section>

<style>
	.count {
		margin: 0 0 var(--spacing-xs);
		font-weight: var(--font-weight-medium);
	}
	.ok {
		padding: var(--spacing-sm) var(--spacing-md);
		border-radius: var(--radius-md);
		background: var(--color-success-bg);
		color: var(--color-success);
	}
</style>
