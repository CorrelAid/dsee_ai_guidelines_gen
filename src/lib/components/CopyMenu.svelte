<!--
  „Text kopieren“ menu (the button confirms with „Kopiert“, no notice): with formatting (pastes as headings, lists and links into Google Docs, Word or
  mail, with logo and accent colour), as Markdown or as plain text.
-->
<script lang="ts">
	import { theme } from '#lib/content.ts';
	import { copyHtml, copyText } from '#lib/export/clipboard.ts';
	import { htmlLogo, toHtml, toMarkdown, toPlainText, type TextFormat } from '#lib/export/text.ts';
	import { useApp } from '#lib/state/context.ts';
	import MenuButton, { type MenuOption } from './MenuButton.svelte';
	import { t } from '#lib/ui.ts';

	const app = useApp();
	/** briefly true after copying: the button itself confirms (no notice) */
	let done = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copy(format: TextFormat) {
		const doc = app.doc;
		if (!doc) return;
		try {
			const plain = toPlainText(doc, theme);
			if (format === 'html') {
				const branding = $state.snapshot(app.state.branding);
				const html = htmlLogo(theme, branding, doc)
					.catch(() => null)
					.then((logo) => toHtml(doc, theme, branding, logo));
				await copyHtml(html, plain);
			} else await copyText(format === 'markdown' ? toMarkdown(doc, theme) : plain);
			done = true;
			clearTimeout(timer);
			timer = setTimeout(() => (done = false), 2000);
		} catch {
			app.notify(t('copy.failed'), 'error');
		}
	}

	const options: MenuOption[] = [
		{ id: 'html', label: t('copy.html'), hint: t('copy.htmlHint') },
		{ id: 'markdown', label: t('copy.markdown'), hint: t('copy.markdownHint') },
		{ id: 'plain', label: t('copy.plain'), hint: t('copy.plainHint') }
	];
</script>

<MenuButton {options} disabled={!app.doc} onselect={(id) => copy(id as TextFormat)}>
	<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
		{#if done}
			<path d="M20 6 9 17l-5-5" />
		{:else}
			<rect x="8" y="8" width="14" height="14" rx="2" /><path
				d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"
			/>
		{/if}
	</svg>
	{done ? t('copy.copied') : t('copy.button')}
</MenuButton>
<span class="sr-only" aria-live="polite">{done ? t('copy.done') : ''}</span>

<style>
	.icon {
		width: 1.1em;
		height: 1.1em;
		flex-shrink: 0;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
