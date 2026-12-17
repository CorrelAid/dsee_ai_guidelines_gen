<script lang="ts">
	import { asset } from '$app/paths';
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
<h2>{t('impressum.licenceTitle')}</h2>
<p>
	{t('impressum.licence')}
	<a href="https://creativecommons.org/publicdomain/zero/1.0/deed.de" rel="license noopener"
		>{t('impressum.licenceName')}</a
	>.
</p>
<p class="cc">
	<img src={asset('cc/cc.svg')} alt="" width="32" height="32" /><img
		src={asset('cc/zero.svg')}
		alt=""
		width="32"
		height="32"
	/>
</p>
<h2>{t('impressum.fundingTitle')}</h2>
<p>{t('impressum.funding')}</p>
<!-- DSEE Förderlogo: unchanged colour RGB file, protected space built in, on white only (#96) -->
<a class="funder" href="https://www.deutsche-stiftung-engagement-und-ehrenamt.de/" rel="noopener"
	><img
		src={asset('dsee-foerderlogo.png')}
		alt={t('impressum.funder')}
		width="258"
		height="148"
	/></a
>

<style>
	.funder {
		display: inline-block;
		background: var(--color-surface);
		border-radius: var(--radius-md);
		margin: var(--spacing-sm) 0 var(--spacing-base);
	}
	.funder img {
		display: block;
		width: 258px;
		height: auto;
	}
	.cc {
		display: flex;
		gap: var(--spacing-xs);
		margin-bottom: var(--spacing-lg);
	}
</style>
