<script lang="ts">
	import 'virtual:tokens.css';
	import '../app.css';
	import { Tooltip } from 'bits-ui';
	import { onMount } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import { asset, resolve } from '$app/paths';
	import { navigating, page } from '$app/state';
	import ChangelogDialog from '#lib/components/ChangelogDialog.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import Notices from '#lib/components/Notices.svelte';
	import HeaderActions from '#lib/components/HeaderActions.svelte';
	import Preview from '#lib/components/Preview.svelte';
	import Stepper from '#lib/components/Stepper.svelte';
	import { content, theme } from '#lib/content.ts';
	import { app } from '#lib/state/app.svelte.ts';
	import { registerServiceWorker } from '#lib/pwa.ts';
	import { decodeState, isShareQuery } from '#lib/state/share.ts';
	import { samePath } from '#lib/state/nav.ts';
	import { themeToCss } from '#lib/theme/css.ts';
	import { t } from '#lib/ui.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	/** Theme tokens as CSS custom properties. Trusted: built from theme/theme.yaml at build time. */
	const themeCss = `<style>${themeToCss(theme)}</style>`;

	const routeId = $derived(page.route.id);
	/** pages that work without the app state (static text) */
	const staticPage = $derived(
		routeId === '/datenschutz' || routeId === '/impressum' || routeId === '/links'
	);
	const home = $derived(samePath(page.url.pathname, resolve('/')));
	const withPreview = $derived(routeId === '/setup' || routeId === '/abschnitt/[section]');
	let confirmRestart = $state(false);

	/**
	 * Align the top of the preview card with the first card of the form (not with the page
	 * heading): measure the first block card / fieldset in <main> and expose the distance as
	 * --preview-offset. Re-measured when <main> resizes (navigation, wrapping headings).
	 * The page heading may then use the full layout width (--layout-width): the preview starts below it.
	 */
	/** First box of the form in document order: section intro, block card, or setup field. */
	const PREVIEW_ANCHOR = 'main .intro, main [id^="b-"], main .field, main fieldset';
	let remeasure: (() => void) | null = null;
	function alignPreview(node: HTMLElement) {
		const measure = () => {
			const anchor = node.querySelector<HTMLElement>(PREVIEW_ANCHOR);
			const offset = anchor
				? Math.max(
						0,
						Math.round(anchor.getBoundingClientRect().top - node.getBoundingClientRect().top)
					)
				: 0;
			node.style.setProperty('--layout-width', `${node.clientWidth}px`);
			node.style.setProperty('--preview-offset', `${offset}px`);
		};
		const ro = new ResizeObserver(measure);
		const main = node.querySelector('main');
		if (main) ro.observe(main);
		remeasure = measure;
		measure();
		return () => {
			ro.disconnect();
			remeasure = null;
		};
	}

	onMount(() => {
		app.load();
		// hydrated + saved state restored: inputs are live from here on (e2e tests wait for this)
		document.documentElement.dataset.ready = 'true';
		registerServiceWorker();
		readUrl();
		// leaving within the debounce: still leave the current state in the URL (reload, history)
		const flush = () => {
			if (!urlReady || app.pendingShare !== null) return;
			const url = urlFor(app.urlQuery());
			if (url) history.replaceState(history.state, '', url);
		};
		window.addEventListener('pagehide', flush);
		return () => window.removeEventListener('pagehide', flush);
	});

	/*
	 * URL ↔ state (#23, state/share.ts). The address bar always shows the current settings as
	 * readable query parameters, so the URL can be bookmarked, reloaded or passed on. The store stays
	 * the source of truth: the URL is read once on entry and only written after that.
	 * Writes are debounced (browsers throttle history updates: Safari throws after 100 in 30 s) and
	 * replace the history entry (shallow: no load, no scroll or focus change), so typing never
	 * creates back-button steps. Internal links drop the query; afterNavigate puts it back.
	 */
	const URL_DEBOUNCE = 400;
	/** true once the URL on entry has been read; until then the URL must not be overwritten */
	let urlReady = $state(false);

	/** Settings in the URL on entry: the user's own (reload, bookmark) or a share link. */
	function readUrl() {
		if (app.ready && isShareQuery(location.search)) {
			try {
				app.openShared(decodeState(location.search, content.config));
			} catch (e) {
				app.notify(
					t('share.invalid', { error: e instanceof Error ? e.message : String(e) }),
					'error'
				);
			}
		}
		urlReady = true;
	}

	/** The current page with `query`, or null if the address bar already shows it. */
	function urlFor(query: string): string | null {
		if (location.search.replace(/^\?/, '') === query) return null;
		return `${location.pathname}${query ? `?${query}` : ''}${location.hash}`;
	}

	function writeUrl(query: string) {
		const url = urlFor(query);
		// the current page, only the query changes: already a resolved path
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		if (url) void goto(url, { shallow: true, replace: true, state: page.state });
	}

	$effect(() => {
		// not while a share link waits for confirmation: its query must stay until then
		if (!urlReady || !app.ready || app.pendingShare !== null) return;
		const query = app.urlQuery();
		// Not while navigating: `location` still shows the page being left, so the write would replace
		// the URL with the old page and cancel the navigation (Weiter pressed within the debounce).
		// afterNavigate writes the query for the new page.
		const timer = setTimeout(() => {
			if (!navigating.to) writeUrl(query);
		}, URL_DEBOUNCE);
		return () => clearTimeout(timer);
	});

	afterNavigate(({ type }) => {
		if (type !== 'enter' && urlReady && app.ready && app.pendingShare === null)
			writeUrl(app.urlQuery());
	});

	// Mark form steps as visited. Gap links point at a field: focus it (the browser only scrolls).
	afterNavigate(() => requestAnimationFrame(() => remeasure?.()));
	afterNavigate(({ to }) => {
		const step =
			to?.route.id === '/setup'
				? 'setup'
				: to?.route.id === '/abschnitt/[section]'
					? to.params?.section
					: undefined;
		if (step && app.ready) app.markVisited(step);
		const hash = to?.url.hash;
		if (!hash) return;
		const el = document.getElementById(decodeURIComponent(hash.slice(1)));
		if (
			el instanceof HTMLInputElement ||
			el instanceof HTMLSelectElement ||
			el instanceof HTMLTextAreaElement
		)
			el.focus();
	});
</script>

<svelte:head>
	<link rel="apple-touch-icon" sizes="180x180" href={asset('apple-touch-icon.png')} />
	<link rel="icon" type="image/png" sizes="32x32" href={asset('favicon-32x32.png')} />
	<link rel="icon" type="image/png" sizes="16x16" href={asset('favicon-16x16.png')} />
	<title>{t('app.title')}</title>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- build-time theme CSS, no user input -->
	{@html themeCss}
</svelte:head>

<Tooltip.Provider delayDuration={200}>
	<!-- column at least as tall as the window: content grows, footer sits at the bottom -->
	<div class="page">
		<a class="skip" href="#main">{t('app.skip')}</a>
		<header class="site-header">
			<div class="wrap header-row">
				<a class="brand" href={resolve('/')} aria-current={home ? 'page' : undefined}
					>{t('app.title')}</a
				>
				{#if app.ready}
					<HeaderActions onrestart={() => (confirmRestart = true)} />
				{/if}
			</div>
			{#if app.ready}
				<div class="wrap"><Stepper /></div>
			{/if}
		</header>

		<div class="wrap">
			<Notices />
		</div>

		<div class="wrap layout" class:with-preview={withPreview && app.ready} {@attach alignPreview}>
			<main id="main" tabindex="-1">
				{#if app.ready || staticPage}
					{@render children()}
				{:else}
					<h1>{t('app.title')}</h1>
					<p class="error" role="alert">{t('app.loadError')} {app.loadError}</p>
				{/if}
			</main>
			{#if withPreview && app.ready}
				<Preview step={routeId === '/setup' ? 'setup' : (page.params.section ?? '')} />
			{/if}
		</div>

		<footer class="site-footer">
			<div class="wrap">
				<!-- DSEE Förderlogo, unchanged colour RGB file (protected space built in; the colour SVG uses live Lato text, so the PNG); rules: #96 -->
				<a
					class="funder"
					href="https://www.deutsche-stiftung-engagement-und-ehrenamt.de/"
					rel="noopener"
					><img
						src={asset('dsee-foerderlogo.png')}
						alt={t('footer.funder')}
						width="173"
						height="99"
					/></a
				>
			</div>
			<div class="wrap footer-row">
				<span
					>{t('footer.version', { version: content.config.meta.version })} · {t('footer.by')}
					<a href="https://correlaid.org" rel="noopener">CorrelAid</a> ·
					<a
						class="licence"
						href="https://creativecommons.org/publicdomain/zero/1.0/deed.de"
						rel="license noopener"
						><img src={asset('cc/cc.svg')} alt="" width="16" height="16" /><img
							src={asset('cc/zero.svg')}
							alt=""
							width="16"
							height="16"
						/>{t('footer.licence')}</a
					></span
				>
				<nav aria-label={t('nav.footer')}>
					<a href={resolve('links/')}>{t('nav.links')}</a>
					<a href={resolve('datenschutz/')}>{t('nav.datenschutz')}</a>
					<a href={resolve('impressum/')}>{t('nav.impressum')}</a>
				</nav>
			</div>
		</footer>
	</div>
</Tooltip.Provider>

{#if app.ready}
	<ChangelogDialog />
	<ConfirmDialog
		bind:open={confirmRestart}
		title={t('action.restart')}
		confirmLabel={t('action.restart')}
		danger
		onconfirm={() => app.restart()}
	>
		<p>{t('restart.confirm')}</p>
	</ConfirmDialog>
	<ConfirmDialog
		bind:open={
			() => app.pendingShare !== null,
			(open) => {
				if (!open) app.cancelShared();
			}
		}
		title={t('share.confirmTitle')}
		confirmLabel={t('share.confirmAction')}
		onconfirm={() => app.confirmShared()}
	>
		<p>{t('share.confirm')}</p>
	</ConfirmDialog>
{/if}

<style>
	.wrap {
		max-width: var(--layout-wrap-max);
		margin: 0 auto;
		padding: 0 var(--spacing-base);
	}
	.skip {
		position: absolute;
		left: var(--spacing-sm);
		top: calc(-1 * var(--spacing-2xl));
		background: var(--color-surface);
		padding: var(--spacing-sm) var(--spacing-md);
		z-index: 100;
	}
	.skip:focus {
		top: var(--spacing-sm);
	}
	.site-header {
		background: var(--color-surface);
		border-bottom: var(--control-border-width) solid var(--color-border);
		padding: var(--spacing-lg) 0 var(--spacing-md);
		margin-bottom: var(--spacing-base);
	}
	.header-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: var(--spacing-base);
		margin-bottom: var(--spacing-lg);
	}
	.brand {
		font-weight: 700;
		font-size: var(--font-size-lg);
		color: var(--color-text);
		text-decoration: none;
	}
	.brand:hover {
		text-decoration: underline;
	}
	.layout {
		display: grid;
		gap: var(--spacing-xl);
		align-items: start;
		padding-bottom: var(--spacing-2xl);
	}
	.layout.with-preview {
		grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
	}
	.layout.with-preview > :global(.preview) {
		margin-top: var(--preview-offset, 0);
	}
	/* page title spans into the empty space above the preview instead of wrapping */
	.layout.with-preview main :global(h1) {
		width: max-content;
		max-width: var(--layout-width, 100%);
	}
	main {
		min-width: 0;
		max-width: var(--layout-main-max);
	}
	main:focus {
		outline: none;
	}
	.error {
		color: var(--color-danger);
	}
	.site-footer {
		border-top: var(--control-border-width) solid var(--color-border);
		background: var(--color-surface);
		padding: var(--spacing-base) 0 var(--spacing-3xl);
		font-size: var(--font-size-sm);
		color: var(--color-muted);
	}
	.footer-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: var(--spacing-sm) var(--spacing-base);
	}
	.funder {
		display: inline-block;
		margin-bottom: var(--spacing-sm);
	}
	.funder img {
		display: block;
		width: 173px;
		height: auto;
	}
	.licence {
		display: inline-flex;
		align-items: center;
		gap: var(--spacing-xs);
	}
	.licence img:last-of-type {
		margin-right: var(--spacing-xs);
	}
	.footer-row nav {
		display: flex;
		flex-wrap: wrap;
		gap: var(--spacing-base);
	}
	.page {
		display: flex;
		flex-direction: column;
		min-height: 100vh;
		min-height: 100dvh;
	}
	/* in the flex column, centred .wrap boxes would shrink to their content: keep them full width */
	.page > .wrap {
		width: 100%;
	}
	.page > .layout {
		flex: 1 0 auto;
	}
	@media (max-width: 768px) {
		/* title and the icon-only actions share one line */
		.header-row {
			gap: var(--spacing-sm);
			margin-bottom: var(--spacing-md);
		}
		.site-header {
			padding-top: var(--spacing-md);
		}
		.layout.with-preview {
			grid-template-columns: minmax(0, 1fr);
		}
		.layout.with-preview > :global(.preview) {
			margin-top: 0;
		}
		.layout.with-preview main :global(h1) {
			width: auto;
		}
	}
</style>
