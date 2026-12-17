<!--
  Header buttons: „Teilen“ and „Neu beginnen“ (#23).
  „Teilen“ gives a link to the start page with the current state as query (state/share.ts): on touch
  devices through the system share sheet, otherwise copied to the clipboard; like „Text kopieren“
  the button itself confirms („Link kopiert“), no notice. The link is built synchronously in the
  click, so share/copy still count as a user action (Safari refuses them after an await).
  „Neu beginnen“ is styled as destructive; it asks for confirmation (onrestart).
  Both use the global quiet tier (no border, #36; „Neu beginnen“ as .quiet.danger): the stepper
  pills below are the header's only outlines.
  Narrow screens (≤ 768px): icon only, on the title's line. The text stays in the button, visually
  hidden, as its one accessible name; no tooltip (none on touch), the confirmation dialog /
  „Link kopiert“ say what happened.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { copyText } from '#lib/export/clipboard.ts';
	import { Confirmation } from '#lib/state/confirm.svelte.ts';
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';
	import RestartIcon from './RestartIcon.svelte';

	let { onrestart }: { onrestart: () => void } = $props();
	const app = useApp();

	/** briefly true after copying: the button itself confirms (no notice) */
	const copied = new Confirmation();

	/** The system share sheet only where it is the usual way to pass a link on (phones, tablets). */
	const useShareSheet = () =>
		typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches;

	async function share() {
		const url = `${location.origin}${resolve('/')}?${app.shareQuery()}`;
		// the one thing the link leaves out is worth a notice
		const noLogo = () => {
			if (app.state.branding.logo) app.notify(t('share.noLogo'));
		};
		if (useShareSheet()) {
			try {
				await navigator.share({ title: t('share.title'), url });
				noLogo();
				return;
			} catch (e) {
				// closed by the user: nothing to do; anything else: copy instead
				if (e instanceof DOMException && e.name === 'AbortError') return;
			}
		}
		try {
			await copyText(url);
			copied.confirm(t('share.copiedSr'));
			noLogo();
		} catch {
			app.notify(t('share.failed', { link: url }), 'error');
		}
	}
</script>

<!-- line icons (Lucide shapes, ISC licence), inline so nothing is fetched -->
{#snippet icon(name: 'share' | 'check')}
	<svg
		class="icon"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		{#if name === 'share'}
			<circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle
				cx="18"
				cy="19"
				r="3"
			/><path d="m8.59 13.51 6.83 3.98" /><path d="m15.41 6.51-6.82 3.98" />
		{:else}
			<path d="M20 6 9 17l-5-5" />
		{/if}
	</svg>
{/snippet}

<div class="actions">
	<button type="button" class="quiet" onclick={share}>
		{@render icon(copied.done ? 'check' : 'share')}<span class="text"
			>{copied.done ? t('share.copied') : t('share.button')}</span
		>
	</button>
	<button type="button" class="quiet danger" onclick={onrestart}>
		<RestartIcon /><span class="text">{t('action.restart')}</span>
	</button>
</div>
<span class="sr-only" aria-live="polite">{copied.message}</span>

<style>
	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: var(--spacing-xs);
	}
	/* narrow screens: icon-only round buttons (44 px touch target) right of the title */
	@media (max-width: 768px) {
		.actions {
			flex-wrap: nowrap;
			gap: 0;
			margin-right: calc(-1 * var(--spacing-sm));
		}
		button {
			position: relative;
			justify-content: center;
			min-width: var(--control-min-height);
			min-height: var(--control-min-height);
			padding: 0;
			font-size: var(--font-size-base);
		}
		.text {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}
	.icon {
		width: 1.1em;
		height: 1.1em;
		flex-shrink: 0;
	}
</style>
