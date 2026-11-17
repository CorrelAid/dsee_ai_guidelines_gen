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
				open = false;
				onconfirm();
			}}>{confirmLabel}</button
		>
	</div>
</dialog>

<style>
	dialog {
		max-width: min(32rem, calc(100vw - 2rem));
		border: 0;
		border-radius: 10px;
		padding: 1.25rem 1.5rem;
		background: var(--ui-surface);
		color: var(--ui-text);
		box-shadow: 0 10px 40px rgb(0 0 0 / 0.25);
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.45);
	}
	h2 {
		margin: 0 0 0.5rem;
		font-size: 1.2rem;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		justify-content: flex-end;
		align-items: center;
		margin-top: 1rem;
	}
</style>
