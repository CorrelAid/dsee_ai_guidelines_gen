<!-- Required text block (`required: legal | recommended`): always included. The status is a non-focusable tag; the reason it can't be removed is the visible `.why` text. -->
<script lang="ts">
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
	<span class="tag" class:strong={reason === 'legal'}>
		{t(reason === 'legal' ? 'badge.legal' : 'badge.recommended')}
	</span>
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
