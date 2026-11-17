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
		margin-top: 0.5rem;
		font-size: 0.95em;
	}
	summary {
		cursor: pointer;
		color: var(--ui-link);
		width: fit-content;
	}
	p {
		margin: 0.4em 0 0;
		color: var(--ui-muted);
	}
</style>
