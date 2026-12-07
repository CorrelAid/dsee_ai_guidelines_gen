<!--
  Borderless copy icon (preview header, review document): copies `html` with `plain` as the text/plain
  fallback. Success shows as a checkmark, not a toast; errors still use a toast.
-->
<script lang="ts">
	import { copyHtml } from '#lib/export/clipboard.ts';
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';

	interface Props {
		/** HTML to copy; a promise is fine (the clipboard call still happens in the click) */
		html: () => string | Promise<string>;
		plain: () => string;
		label: string;
		/** announced to screen readers after copying */
		doneLabel: string;
	}
	let { html, plain, label, doneLabel }: Props = $props();
	const app = useApp();
	let done = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copy() {
		try {
			await copyHtml(html(), plain());
			done = true;
			clearTimeout(timer);
			timer = setTimeout(() => (done = false), 2000);
		} catch {
			app.notify(t('copy.failed'), 'error');
		}
	}
</script>

<button type="button" class="icon-button" aria-label={label} title={label} onclick={copy}>
	<svg viewBox="0 0 24 24" aria-hidden="true">
		{#if done}
			<path d="M20 6 9 17l-5-5" />
		{:else}
			<rect x="8" y="8" width="14" height="14" rx="2" /><path
				d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"
			/>
		{/if}
	</svg>
</button>
<span class="sr-only" aria-live="polite">{done ? doneLabel : ''}</span>

<style>
	/* borderless icon button; keyboard focus keeps the global focus ring */
	.icon-button {
		min-height: 0;
		padding: var(--spacing-xs);
		line-height: 0;
		border-color: transparent;
		background: none;
		color: var(--color-muted);
	}
	.icon-button:hover {
		background: var(--color-bg-blue);
		color: var(--color-primary);
	}
	svg {
		width: 1.1em;
		height: 1.1em;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
