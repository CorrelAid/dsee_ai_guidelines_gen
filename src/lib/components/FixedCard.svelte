<!-- Required text block (`required: legal | recommended`): always included. The reason it can't be removed is visible text, not only a tooltip. -->
<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import type { TextBlock } from '#lib/schema/content.ts';
	import { useApp } from '#lib/state/context.ts';
	import { blockKey } from '#lib/state/keys.ts';
	import { t } from '#lib/ui.ts';
	import { stripLeadLabel } from './card-lead.ts';
	import CardText from './CardText.svelte';

	let {
		section,
		block,
		disabled = false
	}: { section: string; block: TextBlock; disabled?: boolean } = $props();
	const app = useApp();
	const key = $derived(blockKey(section, block.id));
	const reason = $derived(block.required ?? 'recommended');
</script>

<div class="head">
	<Tooltip.Root>
		<Tooltip.Trigger class="badge badge-{reason}">
			{t(reason === 'legal' ? 'badge.legal' : 'badge.recommended')}
		</Tooltip.Trigger>
		<Tooltip.Portal>
			<Tooltip.Content class="tooltip" sideOffset={6}>
				{t(reason === 'legal' ? 'fixed.tooltip.legal' : 'fixed.tooltip.recommended')}
			</Tooltip.Content>
		</Tooltip.Portal>
	</Tooltip.Root>
	<span class="title">{block.label}</span>
</div>
<p class="why">{t(reason === 'legal' ? 'fixed.legal' : 'fixed.recommended')}</p>
<CardText
	rich={stripLeadLabel(app.content.rich[key], block.label)}
	owner={key}
	inputs={app.inputsOf(key)}
	appendKey={key}
	{disabled}
/>

<style>
	.head {
		display: flex;
		align-items: center;
		gap: var(--spacing-sm);
		flex-wrap: wrap;
		margin-bottom: var(--spacing-xs);
	}
	.title {
		font-weight: 600;
	}
	.why {
		margin: 0 0 var(--spacing-sm);
		font-size: var(--font-size-sm);
		color: var(--color-muted);
	}
</style>
