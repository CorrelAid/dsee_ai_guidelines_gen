<script lang="ts">
	import { t } from '#lib/ui.ts';
</script>

<svelte:head>
	<title>{t('impressum.title')} – {t('app.title')}</title>
</svelte:head>

<h1>{t('impressum.title')}</h1>
<p>
	{t('impressum.body')}
	<a href="https://correlaid.org/impressum/" rel="noopener">{t('impressum.link')}</a>.
</p>
<p>{t('impressum.funding')}</p>
