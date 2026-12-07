<!--
  Private working notes for one section ("Notizen für die Weiterbearbeitung"). Stored in
  state.notes and in the settings file, never in the guideline (preview, PDF, Word, copied text).
-->
<script lang="ts">
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';

	let { section }: { section: string } = $props();
	const app = useApp();
	const id = $derived(`notes-${section}`);
	const value = $derived(app.state.notes[section] ?? '');

	function update(text: string) {
		// keep the settings file free of empty entries
		if (text === '') delete app.state.notes[section];
		else app.state.notes[section] = text;
	}
</script>

<section class="notes" aria-labelledby="{id}-title">
	<h2 id="{id}-title"><label for={id}>{t('notes.label')}</label></h2>
	<p class="hint" id="{id}-hint">{t('notes.hint')}</p>
	<textarea
		{id}
		rows="4"
		aria-describedby="{id}-hint"
		placeholder={t('notes.placeholder')}
		{value}
		oninput={(e) => update(e.currentTarget.value)}></textarea>
</section>

<style>
	/* dashed and muted: visibly not one of the guideline's text blocks */
	.notes {
		margin-top: var(--spacing-xl);
		padding: var(--spacing-md) var(--spacing-base);
		border: var(--control-border-width) dashed var(--color-border-strong);
		border-radius: var(--radius-lg);
		background: var(--color-surface-muted);
	}
	h2 {
		font-size: var(--font-size-lg);
		margin: 0 0 var(--spacing-xs);
	}
	.hint {
		margin: 0 0 var(--spacing-sm);
		color: var(--color-muted);
		font-size: var(--font-size-sm);
	}
	textarea {
		display: block;
		width: 100%;
		resize: vertical;
	}
</style>
