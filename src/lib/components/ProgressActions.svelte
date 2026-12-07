<!--
  Header buttons „Fortschritt“: save the progress as a file, load it again, start over.
  All three are visible at once (no menu, #25). „Neu beginnen“ is set apart and styled as
  destructive; it asks for confirmation (onrestart). A short disclosure explains saving and
  loading (#26).
-->
<script lang="ts">
	import { saveBlob } from '#lib/state/app.svelte.ts';
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';
	import HelpDetails from './HelpDetails.svelte';

	let { onrestart }: { onrestart: () => void } = $props();
	const app = useApp();
	const labelId = $props.id();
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
{#snippet icon(name: 'download' | 'upload' | 'restart')}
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
		{:else}
			<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" />
		{/if}
	</svg>
{/snippet}

<div class="progress">
	<!-- the group name gives the short button labels their context for screen readers -->
	<div class="buttons" role="group" aria-labelledby={labelId}>
		<span id={labelId} class="label">{t('progress.label')}</span>
		<button type="button" class="secondary" onclick={exportFile}>
			{@render icon('download')}{t('progress.save')}
		</button>
		<button type="button" class="secondary" onclick={() => fileInput?.click()}>
			{@render icon('upload')}{t('progress.load')}
		</button>
		<button type="button" class="secondary danger" onclick={onrestart}>
			{@render icon('restart')}{t('action.restart')}
		</button>
	</div>
	<HelpDetails summary={t('progress.helpSummary')} text={t('progress.help')} />
</div>

<!-- opened by „Laden“; labelled so it stays reachable for tests and AT -->
<input
	bind:this={fileInput}
	class="file"
	type="file"
	accept="application/json,.json"
	aria-label={t('progress.file')}
	tabindex="-1"
	onchange={importFile}
/>

<style>
	.progress {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		min-width: 0;
		max-width: 100%;
	}
	.buttons {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: var(--spacing-xs) var(--spacing-sm);
	}
	.label {
		color: var(--color-muted);
		font-size: var(--font-size-sm);
	}
	.buttons button {
		gap: var(--spacing-xs);
		min-height: 0;
		padding: var(--spacing-xs) var(--spacing-md);
		font-size: var(--font-size-sm);
	}
	/* destructive, and set apart from saving/loading */
	.buttons .danger {
		margin-left: var(--spacing-sm);
		color: var(--color-danger);
	}
	.buttons .danger:hover {
		border-color: var(--color-danger);
		background: var(--color-danger-bg);
	}
	.icon {
		width: 1.1em;
		height: 1.1em;
		flex-shrink: 0;
	}
	/* the explanation opens below the buttons, at a readable width */
	.progress :global(.help) {
		max-width: 28rem;
	}
	.progress :global(.help summary) {
		margin-left: auto;
	}
	.file {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	/* narrow screens: the row wraps under the title, so align everything to the left */
	@media (max-width: 768px) {
		.progress {
			align-items: flex-start;
		}
		/* a bit tighter so all three fit in one row on common phones (360px) */
		.buttons {
			justify-content: flex-start;
			gap: var(--spacing-xs);
		}
		.buttons button {
			padding-inline: var(--spacing-sm);
		}
		.buttons .danger {
			margin-left: 0;
		}
		.label {
			flex-basis: 100%;
		}
		.progress :global(.help summary) {
			margin-left: 0;
		}
	}
</style>
