<!--
  Copy icon button (IconButton) (preview header, review document): copies `html` with `plain` as the text/plain
  fallback. Success shows as a checkmark, not a toast; errors still use a toast.
-->
<script lang="ts">
	import { copyHtml } from '#lib/export/clipboard.ts';
	import { Confirmation } from '#lib/state/confirm.svelte.ts';
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';
	import IconButton from './IconButton.svelte';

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
	const copied = new Confirmation();

	async function copy() {
		try {
			await copyHtml(html(), plain());
			copied.confirm(doneLabel);
		} catch {
			app.notify(t('copy.failed'), 'error');
		}
	}
</script>

<IconButton {label} onclick={copy}>
	<svg
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		{#if copied.done}
			<path d="M20 6 9 17l-5-5" />
		{:else}
			<rect x="8" y="8" width="14" height="14" rx="2" /><path
				d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"
			/>
		{/if}
	</svg>
</IconButton>
<span class="sr-only" aria-live="polite">{copied.message}</span>
