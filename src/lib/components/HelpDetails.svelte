<script lang="ts">
	import { t } from '#lib/ui.ts';

	let { text, summary = t('help.summary') }: { text: string; summary?: string } = $props();
</script>

<details class="help">
	<summary>{summary}</summary>
	{#each text.split(/\n\s*\n/) as para, i (i)}
		<p>{para}</p>
	{/each}
</details>

<style>
	.help {
		margin-top: var(--spacing-sm);
		font-size: var(--font-size-sm);
	}
	summary {
		cursor: pointer;
		color: var(--color-link);
		width: fit-content;
	}
	p {
		margin: var(--spacing-sm) 0 0;
		color: var(--color-muted);
	}
</style>
