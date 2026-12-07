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
				class="close"
				aria-label={t('notice.close')}
				title={t('notice.close')}
				onclick={() => app.dismiss(n.id)}
			>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
			</button>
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
		align-items: center;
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
	/* borderless icon button, as the copy icons; keyboard focus keeps the global focus ring */
	.close {
		flex: none;
		min-height: 0;
		padding: var(--spacing-xs);
		line-height: 0;
		border: var(--control-border-width) solid transparent;
		border-radius: var(--radius-full);
		background: none;
		color: var(--color-muted);
	}
	.close:hover {
		background: color-mix(in srgb, currentColor 12%, transparent);
		color: var(--color-text);
	}
	.close svg {
		width: 1.1em;
		height: 1.1em;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}
</style>
