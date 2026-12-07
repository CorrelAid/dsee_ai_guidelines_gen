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
	import { stripLeadLabel } from './card-lead.ts';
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
	const lead = $derived(stripLeadLabel(app.content.rich[key], block.label));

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
		{@const rich = stripLeadLabel(app.content.rich[okey], o.label)}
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
					aria-describedby={o.label ? tid : undefined}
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
					{:else if o.label}
						<!-- text only describes the option; clicking it selects the card for the preview -->
						<div id={tid} class="text">
							<CardText {rich} owner={okey} appendKey={okey} phrasing />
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
		margin-bottom: var(--spacing-sm);
		display: flex;
		flex-direction: column;
	}
	.title {
		font-weight: 600;
	}
	.sub {
		font-size: var(--font-size-sm);
		color: var(--color-muted);
	}
	/* Options have no own border (the block card is the one outline): a hairline divider between
	   them, the chosen one gets a soft tint + the left bar. Keyboard focus: the global ring on the
	   radio/checkbox. */
	.option {
		position: relative;
		border-radius: var(--radius-md);
		padding: var(--spacing-sm) var(--spacing-md);
	}
	.option + .option {
		margin-top: var(--spacing-sm);
	}
	/* divider halfway into the gap; not next to the tinted (chosen) option */
	.option + .option::before {
		content: '';
		position: absolute;
		left: var(--spacing-md);
		right: var(--spacing-md);
		top: calc(-1 * var(--spacing-sm) / 2);
		border-top: var(--control-border-width) solid var(--color-border);
	}
	.option.on::before,
	.option.on + .option::before {
		display: none;
	}
	.option.on {
		background: var(--color-surface-muted);
		box-shadow: inset var(--border-accent-width-md) 0 0 var(--color-primary);
	}
	.row {
		display: flex;
		gap: var(--spacing-sm);
		align-items: flex-start;
	}
	.row > input {
		margin-top: var(--spacing-xs);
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
		margin-bottom: var(--spacing-xs);
	}
	.children {
		margin: var(--spacing-sm) 0 0 var(--spacing-lg);
		padding-left: var(--spacing-md);
		border-left: var(--control-focus-width) solid var(--color-border);
	}
</style>
