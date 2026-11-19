<!--
  Header menu „Fortschritt“: save/load the settings file and start over.
  „Neu beginnen“ is separated and styled as destructive; it asks for confirmation (onrestart).
-->
<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import { saveBlob } from '#lib/state/app.svelte.ts';
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';

	let { onrestart }: { onrestart: () => void } = $props();
	const app = useApp();
	let fileInput: HTMLInputElement | undefined = $state();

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

<DropdownMenu.Root>
	<DropdownMenu.Trigger class="secondary menu-trigger">
		{t('menu.progress')} <span aria-hidden="true">▾</span>
	</DropdownMenu.Trigger>
	<DropdownMenu.Portal>
		<DropdownMenu.Content class="menu" sideOffset={6} align="end">
			<DropdownMenu.Item class="menu-item" onSelect={exportFile}>
				<span class="menu-icon" aria-hidden="true">⤓</span>{t('settings.export')}
			</DropdownMenu.Item>
			<DropdownMenu.Item class="menu-item" onSelect={() => fileInput?.click()}>
				<span class="menu-icon" aria-hidden="true">⤒</span>{t('settings.import')}
			</DropdownMenu.Item>
			<DropdownMenu.Separator class="menu-separator" />
			<DropdownMenu.Item class="menu-item danger" onSelect={onrestart}>
				<span class="menu-icon" aria-hidden="true">↺</span>{t('action.restart')}
			</DropdownMenu.Item>
		</DropdownMenu.Content>
	</DropdownMenu.Portal>
</DropdownMenu.Root>

<!-- opened by the „Einstellungen laden“ item; labelled so it stays reachable for tests and AT -->
<input
	bind:this={fileInput}
	class="file"
	type="file"
	accept="application/json,.json"
	aria-label={t('settings.import')}
	tabindex="-1"
	onchange={importFile}
/>

<style>
	.file {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	:global(.menu-trigger) {
		min-height: 0;
		padding: var(--spacing-xs) var(--spacing-md);
		font-size: var(--font-size-sm);
	}
	:global(.menu) {
		min-width: 14rem;
		padding: var(--spacing-xs);
		border: var(--control-border-width) solid var(--color-border);
		border-radius: var(--radius-md);
		background: var(--color-surface);
		box-shadow: var(--shadow-md);
		z-index: 40;
	}
	:global(.menu-item) {
		display: flex;
		align-items: center;
		gap: var(--spacing-sm);
		padding: var(--spacing-sm) var(--spacing-md);
		border-radius: var(--radius-base);
		font-size: var(--font-size-sm);
		cursor: pointer;
		outline: none;
	}
	:global(.menu-item[data-highlighted]) {
		background: var(--color-bg-blue);
		color: var(--color-primary);
	}
	:global(.menu-item.danger) {
		color: var(--color-danger);
	}
	:global(.menu-item.danger[data-highlighted]) {
		background: var(--color-danger-bg);
		color: var(--color-danger);
	}
	:global(.menu-icon) {
		width: 1.25em;
		text-align: center;
	}
	:global(.menu-separator) {
		height: var(--control-border-width);
		margin: var(--spacing-xs) 0;
		background: var(--color-border);
	}
</style>
