<script lang="ts">
	import PrevNext from '#lib/components/PrevNext.svelte';
	import { useApp } from '#lib/state/context.ts';
	import { anchor } from '#lib/state/keys.ts';
	import { t } from '#lib/ui.ts';

	const app = useApp();
	const variables = $derived(app.content.config.variables);

	function set(id: string, v: string) {
		app.state.variables[id] = v;
	}
</script>

<svelte:head>
	<title>{t('setup.title')} – {t('app.title')}</title>
</svelte:head>

<h1>{t('setup.title')}</h1>
<p>{t('setup.intro')}</p>

<div class="fields">
	{#each variables as v (v.id)}
		{@const id = anchor.variable(v.id)}
		{@const value = app.state.variables[v.id] ?? ''}
		{@const hintId = v.help ? `${id}-hint` : undefined}
		<div class="field">
			{#if v.type === 'radio'}
				<fieldset {id} tabindex="-1">
					<legend>{v.label}</legend>
					{#each v.options ?? [] as opt (opt.value)}
						<label class="option">
							<input
								type="radio"
								name={v.id}
								value={opt.value}
								checked={value === opt.value}
								onchange={() => set(v.id, opt.value)}
							/>
							{opt.label}
						</label>
					{/each}
				</fieldset>
			{:else}
				<label for={id}>
					{v.label}
					{#if v.required}<span class="req">({t('setup.required')})</span>{/if}
				</label>
				<input
					{id}
					type={v.type === 'date' ? 'date' : 'text'}
					placeholder={v.placeholder}
					aria-describedby={hintId}
					aria-required={v.required ? 'true' : undefined}
					class:empty={value.trim() === ''}
					{value}
					oninput={(e) => set(v.id, e.currentTarget.value)}
				/>
			{/if}
			{#if v.help}<p class="hint" id={hintId}>{v.help}</p>{/if}
		</div>
	{/each}
</div>

<PrevNext current="setup" />

<style>
	.fields {
		display: grid;
		gap: 1.25rem;
		margin-top: 1.5rem;
	}
	.field {
		background: var(--ui-surface);
		border: 1px solid var(--ui-border);
		border-radius: 8px;
		padding: 0.85rem 1rem;
		scroll-margin-top: 1rem;
	}
	label,
	legend {
		display: block;
		font-weight: 600;
		margin-bottom: 0.35rem;
	}
	fieldset {
		border: 0;
		margin: 0;
		padding: 0;
	}
	.option {
		display: flex;
		gap: 0.5rem;
		align-items: center;
		font-weight: normal;
		margin: 0.25rem 0;
		cursor: pointer;
	}
	input[type='text'],
	input[type='date'] {
		width: 100%;
		max-width: 30rem;
	}
	input.empty {
		background: var(--color-gap, #fff3b0);
	}
	.req {
		font-weight: normal;
		color: var(--ui-muted);
		font-size: 0.9em;
	}
	.hint {
		margin: 0.35rem 0 0;
		color: var(--ui-muted);
		font-size: 0.9em;
	}
</style>
