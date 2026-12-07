<script lang="ts">
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';

	let {
		appendKey,
		label,
		disabled = false
	}: { appendKey: string; label?: string; disabled?: boolean } = $props();
	const app = useApp();
	const id = $derived(`append-${appendKey}`);
	const value = $derived(app.state.appends[appendKey] ?? '');
</script>

<details class="disclosure append" open={value.trim() !== ''}>
	<summary>{t('action.append')}</summary>
	<label for={id}>{label ?? t('append.label')}</label>
	<textarea
		{id}
		rows="2"
		{disabled}
		{value}
		oninput={(e) => (app.state.appends[appendKey] = e.currentTarget.value)}></textarea>
</details>

<style>
	.append {
		/* the 32px summary row brings its own space above and below */
		margin-top: var(--spacing-xs);
	}
	label {
		display: block;
		margin: var(--spacing-xs) 0;
		font-size: var(--font-size-sm);
	}
	textarea {
		width: 100%;
		font: inherit;
	}
</style>
