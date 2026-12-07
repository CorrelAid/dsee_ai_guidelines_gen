<script lang="ts">
	import PrevNext from '#lib/components/PrevNext.svelte';
	import { useApp } from '#lib/state/context.ts';
	import { followsToday } from '#lib/engine/state.ts';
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
<p class="page-lead">{t('setup.intro')}</p>

<div class="fields">
	{#each variables as v (v.id)}
		{@const id = anchor.variable(v.id)}
		{@const value = app.state.variables[v.id] ?? ''}
		{@const auto = followsToday(app.content.config, v.id)}
		{@const hintId = v.help || auto ? `${id}-hint` : undefined}
		{@const empty = !auto && value.trim() === ''}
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
				<!-- same tag + label row as FixedCard. The tag is aria-hidden: aria-required on the
				     input already announces „erforderlich“, so the name stays just the label -->
				<label for={id} class="head">
					{#if v.required}<span class="tag strong" aria-hidden="true">{t('setup.required')}</span
						>{/if}
					<span>{v.label}</span>
				</label>
				<input
					{id}
					type={v.type === 'date' ? 'date' : 'text'}
					placeholder={v.example}
					aria-describedby={[hintId, empty ? `${id}-gap` : ''].filter(Boolean).join(' ') ||
						undefined}
					aria-required={v.required ? 'true' : undefined}
					class:empty
					value={app.variable(v.id)}
					oninput={(e) => set(v.id, e.currentTarget.value)}
				/>
				{#if empty}<span class="sr-only" id="{id}-gap">{t('input.empty')}</span>{/if}
			{/if}
			{#if v.help || auto}
				<p class="hint" id={hintId}>
					{v.help ?? ''}
					<!-- a date that follows the day: stored as '' until set by hand; emptying the field goes back -->
					{#if auto && value === ''}{t('setup.dateAuto')}{:else if auto}<button
							type="button"
							class="quiet"
							class:flush={!v.help}
							onclick={() => set(v.id, '')}
							><!-- undo-2 (Lucide, ISC licence) --><svg
								class="icon"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
								><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg
							>{t('setup.dateToday')}</button
						>{/if}
				</p>
			{/if}
		</div>
	{/each}
</div>

<PrevNext current="setup" />

<style>
	.fields {
		display: grid;
		gap: var(--spacing-base);
		margin-top: var(--spacing-lg);
	}
	.field {
		background: var(--color-surface);
		border: var(--control-border-width) solid var(--color-border);
		border-radius: var(--radius-lg);
		padding: var(--spacing-md) var(--spacing-base);
		scroll-margin-top: var(--spacing-base);
	}
	label,
	legend {
		display: block;
		font-weight: 600;
		margin-bottom: var(--spacing-xs);
	}
	fieldset {
		border: 0;
		margin: 0;
		padding: 0;
	}
	.option {
		display: flex;
		gap: var(--spacing-sm);
		align-items: center;
		font-weight: normal;
		margin: var(--spacing-xs) 0;
		cursor: pointer;
	}
	input[type='text'],
	input[type='date'] {
		width: 100%;
		max-width: var(--layout-field-max);
	}
	/* gap: amber fill + warning border (≥ 3:1, identifies the field; see InlineInput) */
	input.empty {
		background: var(--color-gap);
		border-color: var(--color-warning-border);
	}
	input.empty::placeholder {
		color: var(--color-warning);
	}
	/* label with its „Pflichtfeld“ tag on one line, aligned like FixedCard's .head */
	.head {
		display: flex;
		align-items: center;
		gap: var(--spacing-sm);
		flex-wrap: wrap;
	}
	.hint {
		margin: var(--spacing-xs) 0 0;
		color: var(--color-muted);
		font-size: var(--font-size-sm);
	}
	/* the reset alone under the field: its icon lines up with the field's left edge, the pill
	   background only shows on hover */
	.flush {
		margin-left: calc(-1 * var(--spacing-md));
	}
	.icon {
		width: 1.1em;
		height: 1.1em;
		flex-shrink: 0;
	}
</style>
