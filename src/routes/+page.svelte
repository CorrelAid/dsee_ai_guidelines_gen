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
		font-size: var(--font-size-lg);
		color: var(--color-muted);
		margin-top: calc(-1 * var(--spacing-sm));
	}
	.intro {
		font-size: var(--font-size-base);
		margin: var(--spacing-lg) 0;
	}
	.privacy {
		color: var(--color-muted);
	}
	.import {
		margin-top: var(--spacing-xl);
		border-top: var(--control-border-width) solid var(--color-border);
		padding-top: var(--spacing-base);
	}
	.import h2 {
		font-size: var(--font-size-base);
	}
</style>
