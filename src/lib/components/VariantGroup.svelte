<!--
  Choice block: radio cards (choose: one) or checkbox cards (choose: many) in a fieldset,
  optional lead text above, option children nested below each option.
-->
<script lang="ts">
	import type { ChoiceBlock, ChoiceOption } from '#lib/schema/content.ts';
	import { useApp } from '#lib/state/context.ts';
	import { anchor, blockKey, optionKey, richHas } from '#lib/state/keys.ts';
	import { chosenIds, inConfigOrder } from '#lib/state/selection.ts';
	import { t } from '#lib/ui.ts';
	import AppendField from './AppendField.svelte';
	import BlockCard from './BlockCard.svelte';
	import CardText from './CardText.svelte';
	import HelpDetails from './HelpDetails.svelte';

	let {
		section,
		block,
		disabled = false
	}: { section: string; block: ChoiceBlock; disabled?: boolean } = $props();
	const app = useApp();
	const key = $derived(blockKey(section, block.id));
	const multi = $derived(block.choose === 'many');
	const selected = $derived(chosenIds(app.state, key, block));
	const lead = $derived(app.content.rich[key]);

	function choose(o: ChoiceOption, on: boolean) {
		if (!multi) {
			if (on) app.state.selections[key] = o.id;
			return;
		}
		const next = on ? [...selected, o.id] : selected.filter((id) => id !== o.id);
		app.state.selections[key] = inConfigOrder(next, block.options);
	}
</script>

<fieldset class="group" {disabled}>
	<legend>
		<span class="title">{block.label}</span>
		<span class="sub">{t(multi ? 'anyOf.legend' : 'oneOf.legend')}</span>
	</legend>
	{#if lead?.length}
		<CardText rich={lead} owner={key} inputs={app.inputsOf(key)} appendKey={key} {disabled} />
	{/if}

	{#each block.options as o (o.id)}
		{@const okey = optionKey(section, block.id, o.id)}
		{@const rich = app.content.rich[okey]}
		{@const isOn = selected.includes(o.id)}
		{@const cid = `c-${okey}`}
		{@const tid = `t-${okey}`}
		{@const hasInputs = richHas(rich, 'input')}
		{@const appendLabel = app.appendLabel(okey)}
		<div class="option" class:on={isOn} id={anchor.block(okey)}>
			<div class="row">
				<input
					type={multi ? 'checkbox' : 'radio'}
					id={cid}
					name={key}
					value={o.id}
					checked={isOn}
					aria-labelledby={o.label ? undefined : hasInputs ? tid : undefined}
					aria-describedby={o.label && hasInputs ? tid : undefined}
					onchange={(e) => choose(o, e.currentTarget.checked)}
				/>
				<div class="body">
					{#if o.label}<label for={cid} class="title">{o.label}</label>{/if}
					{#if hasInputs}
						<div id={tid}>
							<CardText
								{rich}
								owner={okey}
								inputs={app.inputsOf(okey)}
								appendKey={okey}
								onfill={() => choose(o, true)}
							/>
						</div>
					{:else}
						<label id={tid} for={cid} class="text">
							<CardText {rich} owner={okey} appendKey={okey} phrasing />
						</label>
					{/if}
					{#if appendLabel !== undefined}
						<AppendField appendKey={okey} label={appendLabel} {disabled} />
					{/if}
					{#if o.help}<HelpDetails text={o.help} />{/if}
				</div>
			</div>
			{#if o.children?.length}
				<div class="children">
					{#each o.children as child (child.id)}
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
