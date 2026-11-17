<!-- aria-live region for import notices, warnings and confirmations. Always in the DOM. -->
<script lang="ts">
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';

	const app = useApp();
</script>

<div class="notices" role="status" aria-live="polite">
	{#each app.notices as n (n.id)}
		<div class="notice {n.kind}">
			<p>{n.text}</p>
			<button
				type="button"
				class="link"
				aria-label={t('notice.close')}
				onclick={() => app.dismiss(n.id)}>×</button
			>
		</div>
	{/each}
</div>

<style>
	.notices {
		display: grid;
		gap: var(--spacing-sm);
	}
	.notices:not(:empty) {
		margin-bottom: var(--spacing-base);
	}
	.notice {
		display: flex;
		gap: var(--spacing-md);
		align-items: flex-start;
		justify-content: space-between;
		padding: var(--spacing-sm) var(--spacing-md);
		border-radius: var(--radius-md);
		background: var(--color-surface-muted);
		border-left: var(--border-accent-width-md) solid var(--color-primary);
	}
	.notice.warning {
		background: var(--color-warning-bg);
		border-left-color: var(--color-warning);
	}
	.notice.error {
		background: var(--color-danger-bg);
		border-left-color: var(--color-danger);
	}
	p {
		margin: 0;
	}
	button {
		font-size: var(--font-size-xl);
		line-height: 1;
	}
</style>
