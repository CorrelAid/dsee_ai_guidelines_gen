<!--
  Native modal <dialog> for confirmations (restart, reset, gap warning before download, shared link).
  Cancelling: „Abbrechen“, the ✕ top right, Escape (native) or a click on the backdrop.
-->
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
		/** extra action (e.g. a link), rendered left of the buttons */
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
	/** the current press started on the backdrop (not a drag from inside the content) */
	let pressedBackdrop = false;

	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		if (!open && dialog.open) dialog.close();
	});
</script>

<!--
  The content box fills the dialog, so a click on the dialog element itself is a click on the
  backdrop. Escape is the keyboard equivalent (native <dialog>).
-->
<dialog
	bind:this={dialog}
	aria-labelledby={titleId}
	onclose={() => (open = false)}
	onpointerdown={(e) => (pressedBackdrop = e.target === dialog)}
	onclick={(e) => {
		if (pressedBackdrop && e.target === dialog) open = false;
		pressedBackdrop = false;
	}}
>
	<div class="content">
		<h2 id={titleId}>{title}</h2>
		<div class="body">{@render children()}</div>
		<div class="actions">
			{#if extra}<div class="extra">{@render extra()}</div>{/if}
			<div class="buttons">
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
		</div>
		<!-- last in the DOM so the initial focus stays where it was; shown top right -->
		<button
			type="button"
			class="close"
			aria-label={t('action.close')}
			title={t('action.close')}
			onclick={() => (open = false)}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
		</button>
	</div>
</dialog>

<style>
	dialog {
		width: min(var(--layout-dialog-max), calc(100vw - 2 * var(--spacing-base)));
		max-width: none;
		border: 0;
		border-radius: var(--radius-lg);
		padding: 0;
		background: var(--color-surface);
		color: var(--color-text);
		box-shadow: var(--shadow-xl);
	}
	dialog::backdrop {
		background: var(--color-overlay);
	}
	.content {
		position: relative;
		padding: var(--spacing-base) var(--spacing-lg);
	}
	h2 {
		margin: 0 0 var(--spacing-sm);
		/* keep the title clear of the close button */
		padding-right: var(--spacing-xl);
		font-size: var(--font-size-xl);
	}
	/* extra (link) on the left, buttons on the right; the buttons wrap below as one group */
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--spacing-sm) var(--spacing-base);
		justify-content: space-between;
		align-items: center;
		margin-top: var(--spacing-base);
	}
	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: var(--spacing-sm);
		justify-content: flex-end;
		margin-left: auto;
	}
	/* narrow screens: full-width buttons, one per row */
	@media (max-width: 30rem) {
		.buttons {
			flex-direction: column;
			width: 100%;
		}
		.buttons button {
			justify-content: center;
		}
	}
	/* borderless icon button, as in Notices; keyboard focus keeps the global focus ring */
	.close {
		position: absolute;
		top: var(--spacing-sm);
		right: var(--spacing-sm);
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
