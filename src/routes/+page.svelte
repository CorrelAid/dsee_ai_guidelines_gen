<script lang="ts">
	import { resolve } from '$app/paths';
	import CardText from '#lib/components/CardText.svelte';
	import SettingsTransfer from '#lib/components/SettingsTransfer.svelte';
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';

	const app = useApp();
	const started = $derived(app.visited.length > 0);
</script>

<svelte:head>
	<title>{t('app.title')}</title>
</svelte:head>

<h1>{t('app.title')}</h1>
<p class="tagline">{t('app.tagline')}</p>

<div class="intro">
	<CardText rich={app.content.rich['ui#intro']} />
</div>

{#if started}
	<p>{t('intro.resume')}</p>
{/if}
<p>
	<a class="button primary" href={resolve('setup/')}>
		{started ? t('action.continue') : t('action.start')} →
	</a>
</p>

<p class="privacy">{t('app.privacy')}</p>

<section class="import" aria-labelledby="import-title">
	<h2 id="import-title">{t('intro.import')}</h2>
	<SettingsTransfer compact />
</section>

<style>
	.tagline {
		font-size: 1.15rem;
		color: var(--ui-muted);
		margin-top: -0.5rem;
	}
	.intro {
		font-size: 1.05rem;
		margin: 1.5rem 0;
	}
	.privacy {
		color: var(--ui-muted);
	}
	.import {
		margin-top: 2.5rem;
		border-top: 1px solid var(--ui-border);
		padding-top: 1rem;
	}
	.import h2 {
		font-size: 1.05rem;
	}
</style>
