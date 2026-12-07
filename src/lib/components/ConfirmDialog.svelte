<!-- Native modal <dialog> for confirmations (restart, reset, gap warning before download). -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { t } from '#lib/ui.ts';

	interface Props {
		open: boolean;
		title: string;
		confirmLabel?: string;
		onconfirm: () => void;
		/** body text / extra content */
		children: Snippet;
		/** extra action (e.g. a link), rendered before the buttons */
		extra?: Snippet;
	}

	let {
		open = $bindable(false),
		title,
		confirmLabel = t('action.confirm'),
		onconfirm,
		children,
		extra
	}: Props = $props();

	let dialog = $state<HTMLDialogElement>();
	const titleId = $props.id();

	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		if (!open && dialog.open) dialog.close();
	});
</script>

<dialog bind:this={dialog} aria-labelledby={titleId} onclose={() => (open = false)}>
	<h2 id={titleId}>{title}</h2>
	<div class="body">{@render children()}</div>
	<div class="actions">
		{@render extra?.()}
		<button type="button" class="secondary" onclick={() => (open = false)}
			>{t('action.cancel')}</button
		>
		<button
			type="button"
			class="primary"
			onclick={() => {
				// confirm first: a bound `open` setter may treat closing as cancelling
				onconfirm();
				open = false;
			}}>{confirmLabel}</button
		>
	</div>
</dialog>

<style>
	dialog {
		max-width: min(var(--layout-dialog-max), calc(100vw - 2 * var(--spacing-base)));
		border: 0;
		border-radius: var(--radius-lg);
		padding: var(--spacing-base) var(--spacing-lg);
		background: var(--color-surface);
		color: var(--color-text);
		box-shadow: var(--shadow-xl);
	}
	dialog::backdrop {
		background: var(--color-overlay);
	}
	h2 {
		margin: 0 0 var(--spacing-sm);
		font-size: var(--font-size-xl);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--spacing-sm);
		justify-content: flex-end;
		align-items: center;
		margin-top: var(--spacing-base);
	}
</style>
