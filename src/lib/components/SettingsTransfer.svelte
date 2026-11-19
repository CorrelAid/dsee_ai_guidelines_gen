<!-- Settings file export (JSON download) and import (File API → migrateState). -->
<script lang="ts">
	import { saveBlob } from '#lib/state/app.svelte.ts';
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';

	let { compact = false }: { compact?: boolean } = $props();
	const app = useApp();
	const id = $props.id();

	function exportFile() {
		const { blob, name } = app.exportSettings();
		saveBlob(blob, name);
	}

	async function importFile(e: Event & { currentTarget: HTMLInputElement }) {
		const input = e.currentTarget;
		const file = input.files?.[0];
		if (!file) return;
		app.importSettings(await file.text());
		input.value = '';
	}
</script>

<div class="transfer" class:compact>
	{#if !compact}
		<h2>{t('settings.title')}</h2>
		<p>{t('settings.intro')}</p>
	{/if}
	<div class="actions">
		<button type="button" class="secondary" aria-label={t('settings.export')} onclick={exportFile}
			><span class="full">{t('settings.export')}</span><span class="short" aria-hidden="true"
				>{t('settings.exportShort')}</span
			></button
		>
		<label class="button secondary file" for="import-{id}">
			<span class="full">{t('settings.import')}</span><span class="short" aria-hidden="true"
				>{t('settings.importShort')}</span
			>
			<input
				id="import-{id}"
				type="file"
				accept="application/json,.json"
				aria-label={t('settings.import')}
				onchange={importFile}
			/>
		</label>
	</div>
</div>

<style>
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--spacing-sm);
	}
	.file {
		position: relative;
	}
	.file input {
		position: absolute;
		inset: 0;
		opacity: 0;
		width: 100%;
		cursor: pointer;
	}
	.file:focus-within {
		outline: var(--control-focus-width) solid var(--color-focus);
		outline-offset: var(--control-focus-offset);
	}
	h2 {
		font-size: var(--font-size-lg);
	}
	.short {
		display: none;
	}
	/* compact (header) on narrow screens: short labels; the accessible name stays the full label */
	@media (max-width: 768px) {
		.compact .full {
			display: none;
		}
		.compact .short {
			display: inline;
		}
	}
</style>
