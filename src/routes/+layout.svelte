<script lang="ts">
	import 'virtual:tokens.css';
	import '../app.css';
	import { Tooltip } from 'bits-ui';
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { asset, resolve } from '$app/paths';
	import { page } from '$app/state';
	import ChangelogDialog from '#lib/components/ChangelogDialog.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import Notices from '#lib/components/Notices.svelte';
	import SettingsTransfer from '#lib/components/SettingsTransfer.svelte';
	import Preview from '#lib/components/Preview.svelte';
	import Stepper from '#lib/components/Stepper.svelte';
	import { content, theme } from '#lib/content.ts';
	import { app } from '#lib/state/app.svelte.ts';
	import { registerServiceWorker } from '#lib/pwa.ts';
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
				<!-- plain text: the stepper's „Start“ entry is the way back to the start page -->
				<span class="brand">{t('app.title')}</span>
				{#if app.ready}
					<div class="header-actions">
						<SettingsTransfer compact />
						<button type="button" class="secondary small" onclick={() => (confirmRestart = true)}>
							{t('action.restart')}
						</button>
					</div>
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
			<div class="wrap footer-row">
				<span
					>{t('footer.version', { version: content.config.meta.version })} · {t('footer.by')}
					<a href="https://correlaid.org" rel="noopener">CorrelAid</a></span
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
		onconfirm={() => app.restart()}
	>
		<p>{t('restart.confirm')}</p>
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
		padding: var(--spacing-md) 0;
		margin-bottom: var(--spacing-base);
	}
	.header-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: var(--spacing-base);
		margin-bottom: var(--spacing-sm);
	}
	.brand {
		font-weight: 700;
		font-size: var(--font-size-lg);
		color: var(--color-text);
	}
	.header-actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--spacing-sm);
		align-items: center;
		justify-content: flex-end;
	}
	.header-actions :global(.transfer .secondary) {
		padding: var(--spacing-xs) var(--spacing-md);
		font-size: var(--font-size-sm);
	}
	.small {
		padding: var(--spacing-xs) var(--spacing-md);
		font-size: var(--font-size-sm);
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
		.header-row {
			flex-wrap: wrap;
			row-gap: var(--spacing-sm);
		}
		.header-actions {
			width: 100%;
			justify-content: flex-start;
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
