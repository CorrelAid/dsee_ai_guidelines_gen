<script lang="ts">
	import type { Input } from '#lib/schema/content.ts';
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';

	interface Props {
		/** state.inputs key, "section.block[.variant].input" */
		key: string;
		def: Input;
		id: string;
		disabled?: boolean;
		/** called when the user types (e.g. to select the owning variant) */
		onfill?: () => void;
	}

	let { key, def, id, disabled = false, onfill }: Props = $props();
	const app = useApp();

	const value = $derived(
		app.state.inputs[key] ?? (def.default !== undefined ? String(def.default) : '')
	);
	const empty = $derived(value.trim() === '');

	function set(v: string) {
		app.state.inputs[key] = v;
		if (v.trim() !== '') onfill?.();
	}
	const size = $derived(
		Math.min(Math.max(value.length, (def.placeholder ?? def.label).length, 8) + 1, 48)
	);
</script>

{#if def.type === 'select'}
	<select
		{id}
		class="inline-field"
		class:empty
		aria-label={def.label}
		{disabled}
		{value}
		onchange={(e) => set(e.currentTarget.value)}
	>
		<option value="">{def.label}: {t('input.choose')}</option>
		{#each def.options ?? [] as opt (opt)}
			<option value={opt}>{opt}</option>
		{/each}
	</select>
{:else if def.type === 'textarea'}
	<textarea
		{id}
		class="inline-field block"
		class:empty
		aria-label={def.label}
		placeholder={def.placeholder ?? def.label}
		rows="3"
		{disabled}
		{value}
		oninput={(e) => set(e.currentTarget.value)}></textarea>
{:else}
	<input
		{id}
		class="inline-field"
		class:empty
		type={def.type === 'number' ? 'number' : def.type === 'url' ? 'url' : 'text'}
		inputmode={def.type === 'url' ? 'url' : undefined}
		aria-label={def.label}
		placeholder={def.placeholder ?? def.label}
		size={def.type === 'number' ? undefined : size}
		{disabled}
		{value}
		oninput={(e) => set(e.currentTarget.value)}
	/>
{/if}

<style>
	.inline-field {
		font: inherit;
		max-width: 100%;
		padding: 0.1em 0.35em;
		margin: 0.1em 0;
		border: 1px solid var(--ui-border-strong);
		border-radius: 4px;
		background: var(--ui-surface);
		color: inherit;
		vertical-align: baseline;
	}
	.inline-field.empty {
		background: var(--color-gap, #fff3b0);
	}
	.inline-field.block {
		display: block;
		width: 100%;
		margin: 0.4em 0;
	}
	input[type='number'] {
		width: 6em;
	}
	.inline-field:disabled {
		opacity: 0.6;
	}
</style>
