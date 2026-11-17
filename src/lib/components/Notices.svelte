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
		gap: 0.5rem;
	}
	.notices:not(:empty) {
		margin-bottom: 1rem;
	}
	.notice {
		display: flex;
		gap: 0.75rem;
		align-items: flex-start;
		justify-content: space-between;
		padding: 0.6rem 0.8rem;
		border-radius: 6px;
		background: var(--ui-info-bg);
		border-left: 4px solid var(--color-primary, #3e7a99);
	}
	.notice.warning {
		background: var(--ui-warn-bg);
		border-left-color: var(--ui-warn-text);
	}
	.notice.error {
		background: var(--ui-error-bg);
		border-left-color: var(--ui-error-text);
	}
	p {
		margin: 0;
	}
	button {
		font-size: 1.25rem;
		line-height: 1;
	}
</style>
