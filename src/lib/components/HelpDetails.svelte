<script lang="ts">
	import { t } from '#lib/ui.ts';

	let { text, summary = t('help.summary') }: { text: string; summary?: string } = $props();
</script>

<details class="disclosure help">
	<summary>{summary}</summary>
	{#each text.split(/\n\s*\n/) as para, i (i)}
		<p>{para}</p>
	{/each}
</details>

<style>
	.help {
		/* the 32px summary row brings its own space above and below */
		margin-top: var(--spacing-xs);
		font-size: var(--font-size-sm);
	}
	p {
		margin: var(--spacing-xs) 0 0;
		color: var(--color-muted);
	}
</style>
