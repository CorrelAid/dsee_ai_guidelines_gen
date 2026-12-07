<!--
  Icon-only button (copy, ✕ close, „In der Vorschau zeigen“): global `.icon-button` look, `label` as the accessible name (or `name`) and
  as a tooltip on hover and keyboard focus (Bits Tooltip, not `title`, which shows on hover only).
  The tooltip only repeats the name for sighted users, so it is aria-hidden and not wired up as a
  description (screen readers would read the label twice). Pass the icon as children (an
  <svg aria-hidden="true">). Inside a native modal <dialog> the tooltip is portalled into that
  dialog, since anything outside it sits below the top layer; positioned `fixed`, so the dialog's
  overflow doesn't clip it.
-->
<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import type { Snippet } from 'svelte';

	interface Props {
		label: string;
		/**
		 * Accessible name when it needs more than the tooltip, e.g. which card a repeated button
		 * belongs to. Must start with `label` (the visible tooltip text: WCAG 2.5.3 label in name).
		 */
		name?: string;
		onclick: (e: MouseEvent) => void;
		children: Snippet;
	}
	let { label, name, onclick, children }: Props = $props();

	let ref = $state<HTMLElement | null>(null);
	const portalTo = $derived(ref?.closest('dialog') ?? 'body');

	/**
	 * Escape while the tooltip shows: one press must still close the dialog around the button, as
	 * without a tooltip. In a Bits dialog the tooltip defers to it (escapeKeydownBehavior). A native
	 * <dialog> is no Bits layer and Bits cancels the key, so close it here: requestClose() fires
	 * `cancel` like Escape does; the dialog returns focus to its opener as usual.
	 */
	function closeDialog() {
		const dialog = ref?.closest('dialog');
		if (!dialog?.open) return;
		if ('requestClose' in dialog) dialog.requestClose();
		else (dialog as HTMLDialogElement).close();
	}
</script>

<!-- own provider, so the button also works outside the layout's provider (dialogs, unit tests).
     ignoreNonKeyboardFocus: no tooltip when a dialog moves focus here after a click -->
<Tooltip.Provider delayDuration={200} ignoreNonKeyboardFocus>
	<Tooltip.Root>
		<!-- props on the Trigger, so Bits chains its own click handler (closes the tooltip) -->
		<Tooltip.Trigger bind:ref class="icon-button" aria-label={name ?? label} {onclick}>
			{#snippet child({ props })}
				<button {...props} aria-describedby={undefined}>{@render children()}</button>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Portal to={portalTo}>
			<Tooltip.Content
				class="tooltip"
				sideOffset={6}
				strategy="fixed"
				aria-hidden="true"
				escapeKeydownBehavior="defer-otherwise-close"
				onEscapeKeydown={closeDialog}>{label}</Tooltip.Content
			>
		</Tooltip.Portal>
	</Tooltip.Root>
</Tooltip.Provider>
