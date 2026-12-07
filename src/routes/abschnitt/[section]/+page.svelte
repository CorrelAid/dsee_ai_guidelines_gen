<script lang="ts">
	import BlockCard from '#lib/components/BlockCard.svelte';
	import CardText from '#lib/components/CardText.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import HelpDetails from '#lib/components/HelpDetails.svelte';
	import PrevNext from '#lib/components/PrevNext.svelte';
	import RestartIcon from '#lib/components/RestartIcon.svelte';
	import { useApp } from '#lib/state/context.ts';
	import { richKey } from '#lib/engine/compile.ts';
	import { trackSelection } from '#lib/state/focus.svelte.ts';
	import { indexBlocks } from '#lib/state/keys.ts';
	import { t } from '#lib/ui.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const app = useApp();
	const section = $derived(app.content.config.sections.find((s) => s.id === data.sectionId)!);
	let confirmReset = $state(false);
	const known = $derived(indexBlocks(app.content.config));
</script>

<svelte:head>
	<title>{section.title} – {t('app.title')}</title>
</svelte:head>

<div
	class="form"
	{@attach trackSelection(
		() => section.id,
		(ref) => known.has(ref)
	)}
>
	<h1>{section.title}</h1>
	{#if section.help}<HelpDetails text={section.help} />{/if}
	{#if app.content.rich[richKey.sectionIntro(section.id)]}
		<div class="intro">
			<CardText rich={app.content.rich[richKey.sectionIntro(section.id)]} />
		</div>
	{/if}

	{#each section.blocks ?? [] as block (block.id)}
		<BlockCard section={section.id} {block} />
	{/each}

	{#each section.subsections ?? [] as sub (sub.id)}
		<section class="sub" aria-labelledby="sub-{sub.id}">
			<h2 id="sub-{sub.id}">{sub.title}</h2>
			{#if sub.help}<HelpDetails text={sub.help} />{/if}
			{#if app.content.rich[richKey.subsectionIntro(section.id, sub.id)]}
				<div class="intro">
					<CardText rich={app.content.rich[richKey.subsectionIntro(section.id, sub.id)]} />
				</div>
			{/if}
			{#each sub.blocks as block (block.id)}
				<BlockCard section={section.id} {block} />
			{/each}
		</section>
	{/each}

	<p class="reset">
		<button type="button" class="quiet danger" onclick={() => (confirmReset = true)}>
			<RestartIcon />{t('action.resetSection')}
		</button>
	</p>

	<PrevNext current={section.id} />
</div>

<ConfirmDialog
	bind:open={confirmReset}
	title={t('action.resetSection')}
	confirmLabel={t('action.resetSection')}
	danger
	onconfirm={() => app.resetSection(section.id)}
>
	<p>{t('reset.confirm')}</p>
</ConfirmDialog>

<style>
	.intro {
		margin: var(--spacing-md) 0 var(--spacing-base);
		padding: var(--spacing-md) var(--spacing-base);
		border-left: var(--control-focus-width) solid var(--color-border-strong);
		background: var(--color-surface);
	}
	.sub {
		margin-top: var(--spacing-xl);
	}
	.sub h2 {
		font-size: var(--font-size-xl);
		margin-bottom: var(--spacing-sm);
	}
	.reset {
		margin-top: var(--spacing-lg);
	}
	/* quiet button: line its icon up with the content edge, not its hover padding */
	.reset button {
		margin-left: calc(-1 * var(--spacing-md));
	}
</style>
