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

<!-- line icons (Lucide shapes, ISC licence), inline so nothing is fetched -->
{#snippet icon(name: 'download' | 'upload' | 'restart' | 'chevron')}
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
		{#if name === 'download'}
			<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path
				d="M12 15V3"
			/>
		{:else if name === 'upload'}
			<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m17 8-5-5-5 5" /><path
				d="M12 3v12"
			/>
		{:else if name === 'restart'}
			<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" />
		{:else}
			<path d="m6 9 6 6 6-6" />
		{/if}
	</svg>
{/snippet}

<DropdownMenu.Root>
	<DropdownMenu.Trigger class="secondary menu-trigger">
		{t('menu.progress')}
		{@render icon('chevron')}
	</DropdownMenu.Trigger>
	<DropdownMenu.Portal>
		<DropdownMenu.Content class="menu" sideOffset={6} align="end">
			<DropdownMenu.Item class="menu-item" onSelect={exportFile}>
				{@render icon('download')}{t('settings.export')}
			</DropdownMenu.Item>
			<DropdownMenu.Item class="menu-item" onSelect={() => fileInput?.click()}>
				{@render icon('upload')}{t('settings.import')}
			</DropdownMenu.Item>
			<DropdownMenu.Separator class="menu-separator" />
			<DropdownMenu.Item class="menu-item danger" onSelect={onrestart}>
				{@render icon('restart')}{t('action.restart')}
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
		gap: var(--spacing-xs);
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
	.icon {
		width: 1.1em;
		height: 1.1em;
		flex-shrink: 0;
	}
	:global(.menu-separator) {
		height: var(--control-border-width);
		margin: var(--spacing-xs) 0;
		background: var(--color-border);
	}
</style>
