<!-- oneOf (radio cards) / anyOf (checkbox cards) in a fieldset; variant children nested below. -->
<script lang="ts">
	import type { Block, Variant } from '#lib/schema/content.ts';
	import { useApp } from '#lib/state/context.ts';
	import { anchor, blockKey, richHas, variantKey } from '#lib/state/keys.ts';
	import { anyOfValue, inConfigOrder, oneOfValue } from '#lib/state/selection.ts';
	import { t } from '#lib/ui.ts';
	import BlockCard from './BlockCard.svelte';
	import CardText from './CardText.svelte';
	import HelpDetails from './HelpDetails.svelte';

	let {
		section,
		block,
		disabled = false
	}: { section: string; block: Block; disabled?: boolean } = $props();
	const app = useApp();
	const key = $derived(blockKey(section, block.id));
	const multi = $derived(block.type === 'anyOf');
	const variants = $derived(block.variants ?? []);
	const selected = $derived(
		multi
			? anyOfValue(app.state, key, block)
			: [oneOfValue(app.state, key, block)].filter((v): v is string => v !== null)
	);

	const hint = $derived.by(() => {
		const { min, max } = block;
		if (!multi || (min === undefined && max === undefined)) return null;
		if (min !== undefined && max !== undefined) return t('anyOf.range', { min, max });
		return min !== undefined ? t('anyOf.min', { min }) : t('anyOf.max', { max: max! });
	});
	const outOfRange = $derived(
		multi &&
			((block.min !== undefined && selected.length < block.min) ||
				(block.max !== undefined && selected.length > block.max))
	);

	function choose(v: Variant, on: boolean) {
		if (!multi) {
			if (on) app.state.selections[key] = v.id;
			return;
		}
		const next = on ? [...selected, v.id] : selected.filter((id) => id !== v.id);
		app.state.selections[key] = inConfigOrder(next, variants);
	}
</script>

<fieldset class="group" {disabled}>
	<legend>
		{#if block.label}<span class="title">{block.label}</span>{/if}
		<span class="sub">{t(multi ? 'anyOf.legend' : 'oneOf.legend')}</span>
	</legend>
	{#if hint}
		<p class="hint" class:warn={outOfRange} role="status">
			{hint}
			{#if outOfRange}{t('anyOf.outOfRange', { count: selected.length })}{/if}
		</p>
	{/if}

	{#each variants as v (v.id)}
		{@const vkey = variantKey(section, block.id, v.id)}
		{@const rich = app.content.rich[vkey]}
		{@const isOn = selected.includes(v.id)}
		{@const cid = `c-${vkey}`}
		{@const tid = `t-${vkey}`}
		{@const hasInputs = richHas(rich, 'input')}
		<div class="option" class:on={isOn} id={anchor.block(vkey)}>
			<div class="row">
				<input
					type={multi ? 'checkbox' : 'radio'}
					id={cid}
					name={key}
					value={v.id}
					checked={isOn}
					aria-labelledby={v.label ? undefined : hasInputs ? tid : undefined}
					aria-describedby={v.label && hasInputs ? tid : undefined}
					onchange={(e) => choose(v, e.currentTarget.checked)}
				/>
				<div class="body">
					{#if v.label}<label for={cid} class="title">{v.label}</label>{/if}
					{#if hasInputs}
						<div id={tid}>
							<CardText
								{rich}
								owner={vkey}
								inputs={v.inputs}
								appendKey={key}
								onfill={() => choose(v, true)}
							/>
						</div>
					{:else}
						<label id={tid} for={cid} class="text">
							<CardText {rich} owner={vkey} appendKey={key} phrasing />
						</label>
					{/if}
					{#if v.help}<HelpDetails text={v.help} />{/if}
				</div>
			</div>
			{#if v.children?.length}
				<div class="children">
					{#each v.children as child (child.id)}
						<BlockCard {section} block={child} parentDisabled={disabled || !isOn} />
					{/each}
				</div>
			{/if}
		</div>
	{/each}
</fieldset>

<style>
	.group {
		border: 0;
		padding: 0;
		margin: 0;
		min-width: 0;
	}
	legend {
		padding: 0;
		margin-bottom: 0.5rem;
		display: flex;
		flex-direction: column;
	}
	.title {
		font-weight: 600;
	}
	.sub {
		font-size: 0.9em;
		color: var(--ui-muted);
	}
	.hint {
		margin: 0 0 0.5rem;
		font-size: 0.9em;
		color: var(--ui-muted);
	}
	.hint.warn {
		color: var(--ui-warn-text);
		font-weight: 600;
	}
	.option {
		border: 1px solid var(--ui-border);
		border-radius: 6px;
		padding: 0.6rem 0.75rem;
		margin-bottom: 0.5rem;
		background: var(--ui-surface);
	}
	.option.on {
		border-color: var(--color-primary, #3e7a99);
		box-shadow: inset 3px 0 0 var(--color-primary, #3e7a99);
	}
	.row {
		display: flex;
		gap: 0.6rem;
		align-items: flex-start;
	}
	.row > input {
		margin-top: 0.3em;
		flex: none;
	}
	.body {
		flex: 1;
		min-width: 0;
	}
	label.text {
		display: block;
		cursor: pointer;
	}
	label.title {
		display: block;
		cursor: pointer;
		margin-bottom: 0.2em;
	}
	.children {
		margin: 0.5rem 0 0 1.75rem;
	}
</style>
