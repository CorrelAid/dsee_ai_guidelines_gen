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
		margin-top: 0.5rem;
	}
	summary {
		cursor: pointer;
		color: var(--ui-link);
		width: fit-content;
	}
	label {
		display: block;
		margin: 0.4em 0 0.2em;
		font-size: 0.95em;
	}
	textarea {
		width: 100%;
		font: inherit;
	}
</style>
