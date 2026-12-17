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
<p class="licence">
	<img src={asset('cc/cc.svg')} alt="" width="20" height="20" /><img
		src={asset('cc/zero.svg')}
		alt=""
		width="20"
		height="20"
	/>
	<span
		>{t('impressum.licence')}
		<a href="https://creativecommons.org/publicdomain/zero/1.0/deed.de" rel="license noopener"
			>{t('impressum.licenceName')}</a
		>.</span
	>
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
	.licence {
		display: flex;
		align-items: flex-start;
		gap: var(--spacing-xs);
	}
	.licence img {
		flex: none;
		margin-top: 0.15em;
	}
	.licence span {
		margin-left: var(--spacing-xs);
	}
</style>
