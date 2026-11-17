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
		<button type="button" class="secondary" onclick={exportFile}>{t('settings.export')}</button>
		<label class="button secondary file" for="import-{id}">
			{t('settings.import')}
			<input id="import-{id}" type="file" accept="application/json,.json" onchange={importFile} />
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
</style>
