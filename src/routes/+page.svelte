<script lang="ts">
	import { resolve } from '$app/paths';
	import CardText from '#lib/components/CardText.svelte';
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';

	const app = useApp();
	const started = $derived(app.visited.length > 0);
</script>

<svelte:head>
	<title>{t('app.title')}</title>
</svelte:head>

<h1>{t('app.title')}</h1>
<div class="page-lead">
	<CardText rich={app.content.rich['ui#intro']} />
</div>

<p>
	<a class="button primary" href={resolve('setup/')}>
		{started ? t('action.continue') : t('action.start')} →
	</a>
</p>
