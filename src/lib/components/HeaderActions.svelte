<!--
  Header buttons: „Teilen“ and „Neu beginnen“ (#23).
  „Teilen“ gives a link with the current state in the URL fragment (state/share.ts): on touch
  devices through the system share sheet, otherwise copied to the clipboard; like „Text kopieren“
  the button itself confirms („Link kopiert“), no notice. The link is built ahead of time, so
  share/copy run right in the click (Safari refuses them after an await).
  „Neu beginnen“ is styled as destructive; it asks for confirmation (onrestart).
  Both are quiet (no border, #36): the stepper pills below are the header's only outlines.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { copyText } from '#lib/export/clipboard.ts';
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';

	let { onrestart }: { onrestart: () => void } = $props();
	const app = useApp();

	let link = $state<string | null>(null);
	/** briefly true after copying: the button itself confirms (no notice) */
	let done = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => {
		let stale = false;
		app.shareHash().then(
			(hash) => {
				if (stale) return;
				link = `${location.origin}${resolve('/')}#${hash}`;
			},
			() => {
				if (!stale) link = null;
			}
		);
		return () => {
			stale = true;
		};
	});

	/** The system share sheet only where it is the usual way to pass a link on (phones, tablets). */
	const useShareSheet = () =>
		typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches;

	async function share() {
		const url = link;
		if (!url) return;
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
			done = true;
			clearTimeout(timer);
			timer = setTimeout(() => (done = false), 2000);
			noLogo();
		} catch {
			app.notify(t('share.failed', { link: url }), 'error');
		}
	}
</script>

<!-- line icons (Lucide shapes, ISC licence), inline so nothing is fetched -->
{#snippet icon(name: 'share' | 'check' | 'restart')}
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
		{:else if name === 'check'}
			<path d="M20 6 9 17l-5-5" />
		{:else}
			<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" />
		{/if}
	</svg>
{/snippet}

<div class="actions">
	<button type="button" class="quiet" onclick={share} disabled={!link}>
		{@render icon(done ? 'check' : 'share')}{done ? t('share.copied') : t('share.button')}
	</button>
	<button type="button" class="quiet danger" onclick={onrestart}>
		{@render icon('restart')}{t('action.restart')}
	</button>
</div>
<span class="sr-only" aria-live="polite">{done ? t('share.copiedSr') : ''}</span>

<style>
	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: var(--spacing-xs);
	}
	/* quiet: text and icon only, a soft background on hover/focus; pill-shaped like the stepper */
	.quiet {
		gap: var(--spacing-xs);
		min-height: 0;
		padding: var(--spacing-xs) var(--spacing-md);
		border-radius: var(--radius-full);
		background: transparent;
		color: var(--color-text);
		font-size: var(--font-size-sm);
	}
	.quiet:hover:not(:disabled) {
		background: var(--color-surface-muted);
	}
	.quiet.danger {
		color: var(--color-danger);
	}
	.quiet.danger:hover {
		background: var(--color-danger-bg);
	}
	/* narrow screens: the row wraps under the title; line the first label up with it */
	@media (max-width: 768px) {
		.actions {
			justify-content: flex-start;
			margin-left: calc(-1 * var(--spacing-md));
		}
	}
	.icon {
		width: 1.1em;
		height: 1.1em;
		flex-shrink: 0;
	}
</style>
