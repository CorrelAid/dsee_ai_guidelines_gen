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

<details class="append" open={value.trim() !== ''}>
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
		margin-top: var(--spacing-sm);
	}
	summary {
		cursor: pointer;
		color: var(--color-link);
		width: fit-content;
	}
	label {
		display: block;
		margin: var(--spacing-sm) 0 var(--spacing-xs);
		font-size: var(--font-size-sm);
	}
	textarea {
		width: 100%;
		font: inherit;
	}
</style>
