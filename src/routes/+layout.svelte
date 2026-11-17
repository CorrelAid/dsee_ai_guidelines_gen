<script lang="ts">
	import '../app.css';
	import { Tooltip } from 'bits-ui';
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { asset, resolve } from '$app/paths';
	import { page } from '$app/state';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import Notices from '#lib/components/Notices.svelte';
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
	let remeasure: (() => void) | null = null;
	function alignPreview(node: HTMLElement) {
		const measure = () => {
			const anchor = node.querySelector<HTMLElement>('main [id^="b-"], main fieldset');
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
	<a class="skip" href="#main">{t('app.skip')}</a>
	<header class="site-header">
		<div class="wrap header-row">
			<a class="brand" href={resolve('/')}>{t('app.title')}</a>
			{#if app.ready}
				<button type="button" class="secondary small" onclick={() => (confirmRestart = true)}>
					{t('action.restart')}
				</button>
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
			<span>{t('footer.version', { version: content.config.meta.version })} · {t('footer.by')}</span
			>
			<nav aria-label={t('nav.footer')}>
				<a href={resolve('links/')}>{t('nav.links')}</a>
				<a href={resolve('datenschutz/')}>{t('nav.datenschutz')}</a>
				<a href={resolve('impressum/')}>{t('nav.impressum')}</a>
			</nav>
		</div>
		<p class="wrap privacy">{t('app.privacy')}</p>
	</footer>
</Tooltip.Provider>

{#if app.ready}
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
		max-width: 76rem;
		margin: 0 auto;
		padding: 0 1rem;
	}
	.skip {
		position: absolute;
		left: 0.5rem;
		top: -3rem;
		background: var(--ui-surface);
		padding: 0.5rem 0.75rem;
		z-index: 100;
	}
	.skip:focus {
		top: 0.5rem;
	}
	.site-header {
		background: var(--ui-surface);
		border-bottom: 1px solid var(--ui-border);
		padding: 0.75rem 0;
		margin-bottom: 1.25rem;
	}
	.header-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		margin-bottom: 0.5rem;
	}
	.brand {
		font-weight: 700;
		font-size: 1.15rem;
		color: var(--ui-text);
		text-decoration: none;
	}
	.small {
		padding: 0.3rem 0.7rem;
		font-size: 0.9rem;
	}
	.layout {
		display: grid;
		gap: 2rem;
		align-items: start;
		padding-bottom: 3rem;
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
		max-width: 48rem;
	}
	main:focus {
		outline: none;
	}
	.error {
		color: var(--ui-error-text);
	}
	.site-footer {
		border-top: 1px solid var(--ui-border);
		background: var(--ui-surface);
		padding: 1rem 0 4.5rem;
		font-size: 0.9rem;
		color: var(--ui-muted);
	}
	.footer-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.5rem 1rem;
	}
	.footer-row nav {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
	}
	.privacy {
		margin-top: 0.5rem;
	}
	@media (max-width: 768px) {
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
