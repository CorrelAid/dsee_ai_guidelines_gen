<!-- Optional text block: checkbox + full text (inputs inline). -->
<script lang="ts">
	import type { TextBlock } from '#lib/schema/content.ts';
	import { useApp } from '#lib/state/context.ts';
	import { blockKey, richHas } from '#lib/state/keys.ts';
	import { toggleOn } from '#lib/state/selection.ts';
	import { stripLeadLabel } from './card-lead.ts';
	import CardText from './CardText.svelte';

	let {
		section,
		block,
		disabled = false
	}: { section: string; block: TextBlock; disabled?: boolean } = $props();
	const app = useApp();
	const key = $derived(blockKey(section, block.id));
	const on = $derived(toggleOn(app.state, key, block));
	const rich = $derived(stripLeadLabel(app.content.rich[key], block.label));
	const hasInputs = $derived(richHas(rich, 'input'));
	const cid = $derived(`c-${key}`);
	const tid = $derived(`t-${key}`);

	function set(v: boolean) {
		app.state.selections[key] = v;
	}
</script>

<div class="head">
	<input
		type="checkbox"
		id={cid}
		checked={on}
		{disabled}
		aria-describedby={tid}
		onchange={(e) => set(e.currentTarget.checked)}
	/>
	<label for={cid} class="title">{block.label}</label>
</div>
{#if hasInputs}
	<div id={tid} class="text" class:off={!on}>
		<CardText
			{rich}
			owner={key}
			inputs={app.inputsOf(key)}
			appendKey={key}
			{disabled}
			onfill={() => set(true)}
		/>
	</div>
{:else}
	<!-- only the checkbox and its title toggle; clicking the text just selects the card for the preview.
	     Without a title the text is the checkbox's label (accessible name). -->
	{#if block.label}
		<div id={tid} class="text" class:off={!on}>
			<CardText {rich} owner={key} appendKey={key} {disabled} phrasing />
		</div>
	{:else}
		<label id={tid} for={cid} class="text" class:off={!on}>
			<CardText {rich} owner={key} appendKey={key} {disabled} phrasing />
		</label>
	{/if}
{/if}

<style>
	.head {
		display: flex;
		align-items: center;
		gap: var(--spacing-sm);
		margin-bottom: var(--spacing-xs);
	}
	.title {
		font-weight: 600;
		cursor: pointer;
	}
	.text {
		display: block;
		/* line up with the title: checkbox width + gap */
		padding-left: calc(var(--control-check-size) + var(--spacing-sm));
	}
	label.text {
		cursor: pointer;
	}
	.off {
		color: var(--color-muted);
	}
</style>
