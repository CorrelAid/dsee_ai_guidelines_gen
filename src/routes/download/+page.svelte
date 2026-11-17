<script lang="ts">
	import { resolve } from '$app/paths';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import PrevNext from '#lib/components/PrevNext.svelte';
	import SettingsTransfer from '#lib/components/SettingsTransfer.svelte';
	import { theme } from '#lib/content.ts';
	import { exportFileName } from '#lib/export/filename.ts';
	import { saveBlob } from '#lib/state/app.svelte.ts';
	import { useApp } from '#lib/state/context.ts';
	import { t, tn } from '#lib/ui.ts';
	import type { PdfProgress } from '#lib/pdf/progress.ts';

	const mb = (bytes: number) => (bytes / 1_048_576).toFixed(1).replace('.', ',');

	const MAX_LOGO = 500 * 1024;
	const app = useApp();

	let format = $state<'pdf' | 'docx'>('pdf');
	let busy = $state(false);
	let progress = $state<PdfProgress | null>(null);
	let pdfError = $state<string | null>(null);
	let warnGaps = $state(false);
	let logoError = $state<string | null>(null);
	const issueCount = $derived(app.issues.length);
	const gapLabels = $derived([
		...new Set(app.issues.flatMap((i) => (i.kind === 'gap' ? [i.label] : [])))
	]);
	const color = $derived(app.state.branding.primary ?? theme.colors.primary);

	function start() {
		if (issueCount > 0) warnGaps = true;
		else void download();
	}

	async function download() {
		const doc = app.doc;
		if (!doc) return;
		busy = true;
		pdfError = null;
		try {
			const branding = $state.snapshot(app.state.branding);
			let blob: Blob;
			if (format === 'pdf') {
				progress = { phase: 'download', loaded: 0, total: null };
				try {
					const { renderPdf } = await import('#lib/pdf/render.ts');
					blob = await renderPdf(doc, theme, branding, (p) => (progress = p));
				} catch (e) {
					// wasm failed to load or ran out of memory: point to Word instead of a dead end
					pdfError = e instanceof Error ? e.message : String(e);
					return;
				}
			} else {
				blob = await (await import('#lib/docx/render.ts')).renderDocx(doc, theme, branding);
			}
			const name = exportFileName(app.state.variables.orgName, app.state.variables.date, format);
			saveBlob(blob, name);
			app.notify(t('download.done', { name }));
		} catch (e) {
			app.notify(
				t('download.failed', { error: e instanceof Error ? e.message : String(e) }),
				'error'
			);
		} finally {
			busy = false;
			progress = null;
		}
	}

	function onLogo(e: Event & { currentTarget: HTMLInputElement }) {
		const input = e.currentTarget;
		const file = input.files?.[0];
		logoError = null;
		if (!file) return;
		if (!/^image\/(png|jpeg|svg\+xml)$/.test(file.type)) logoError = t('download.logoType');
		else if (file.size > MAX_LOGO) logoError = t('download.logoTooBig');
		if (logoError) {
			input.value = '';
			return;
		}
		const reader = new FileReader();
		reader.onload = () => {
			app.state.branding.logo = String(reader.result);
		};
		reader.readAsDataURL(file);
	}
</script>

<svelte:head>
	<title>{t('download.title')} – {t('app.title')}</title>
</svelte:head>

<h1>{t('download.title')}</h1>

<form
	class="panel"
	onsubmit={(e) => {
		e.preventDefault();
		start();
	}}
>
	<fieldset>
		<legend>{t('download.format')}</legend>
		<label class="option">
			<input type="radio" name="format" value="pdf" bind:group={format} />
			<span><strong>{t('download.pdf')}</strong> – {t('download.pdfHint')}</span>
		</label>
		<label class="option">
			<input type="radio" name="format" value="docx" bind:group={format} />
			<span><strong>{t('download.docx')}</strong> – {t('download.docxHint')}</span>
		</label>
	</fieldset>

	<fieldset>
		<legend>{t('download.options')}</legend>
		<label class="option">
			<input type="checkbox" bind:checked={app.state.options.footerNote} />
			<span>{t('download.footerNote')}</span>
		</label>

		<div class="row">
			<label for="logo">{t('download.logo')}</label>
			<input
				id="logo"
				type="file"
				accept="image/png,image/jpeg,image/svg+xml"
				aria-describedby={logoError ? 'logo-error' : undefined}
				onchange={onLogo}
			/>
			{#if logoError}<p id="logo-error" class="error" role="alert">{logoError}</p>{/if}
			{#if app.state.branding.logo}
				<div class="logo-preview">
					<img src={app.state.branding.logo} alt="" />
					<button type="button" class="link" onclick={() => (app.state.branding.logo = null)}>
						{t('download.logoRemove')}
					</button>
				</div>
			{/if}
		</div>

		<div class="row inline">
			<label for="color">{t('download.color')}</label>
			<input
				id="color"
				type="color"
				value={color}
				oninput={(e) => (app.state.branding.primary = e.currentTarget.value)}
			/>
			{#if app.state.branding.primary}
				<button type="button" class="link" onclick={() => (app.state.branding.primary = null)}>
					{t('download.colorReset')}
				</button>
			{/if}
		</div>
	</fieldset>

	<p>
		<button type="submit" class="primary big" disabled={busy || !app.doc}>
			{busy ? t('download.working') : t('download.button')}
		</button>
	</p>
	<div aria-live="polite">
		{#if progress}
			<p class="status">
				{#if progress.phase === 'compile'}
					{t('download.pdfCompiling')}
				{:else if progress.loaded === 0}
					{t('download.pdfPreparing')}
				{:else if progress.total}
					{t('download.pdfDownloading', { loaded: mb(progress.loaded), total: mb(progress.total) })}
				{:else}
					{t('download.pdfDownloadingUnknown', { loaded: mb(progress.loaded) })}
				{/if}
			</p>
			{#if progress.phase === 'download' && progress.total}
				<progress max={progress.total} value={progress.loaded}></progress>
			{:else}
				<progress></progress>
			{/if}
		{/if}
	</div>
	{#if pdfError}
		<div class="pdf-error" role="alert">
			<p>{t('download.pdfFailed', { error: pdfError })}</p>
			<button
				type="button"
				class="secondary"
				onclick={() => {
					format = 'docx';
					void download();
				}}
			>
				{t('download.pdfFallback')}
			</button>
		</div>
	{/if}
	{#if issueCount > 0}
		<p class="gaps">
			{tn('download.gapsText', issueCount)}
			<a href={resolve('pruefen/')}>{t('download.gapsReview')}</a>
		</p>
	{/if}
</form>

<section class="panel">
	<SettingsTransfer />
</section>

<p><a href={resolve('links/')}>{t('nav.links')}</a></p>

<PrevNext current="download" />

<ConfirmDialog
	bind:open={warnGaps}
	title={t('download.gapsTitle')}
	confirmLabel={t('download.anyway')}
	onconfirm={() => void download()}
>
	<p>{tn('download.gapsText', issueCount)}</p>
	{#if gapLabels.length}
		<ul class="gap-list">
			{#each gapLabels as label (label)}<li><mark>[{label}]</mark></li>{/each}
		</ul>
	{/if}
	{#snippet extra()}
		<a href={resolve('pruefen/')} class="review-link">{t('download.gapsReview')}</a>
	{/snippet}
</ConfirmDialog>

<style>
	.gap-list {
		margin: 0 0 var(--spacing-base);
		padding-left: var(--spacing-base);
	}
	.gap-list mark {
		background: var(--color-gap);
		color: inherit;
	}
	.panel {
		background: var(--color-surface);
		border: var(--control-border-width) solid var(--color-border);
		border-radius: var(--radius-lg);
		padding: var(--spacing-base) var(--spacing-base);
		margin-bottom: var(--spacing-lg);
	}
	fieldset {
		border: 0;
		padding: 0;
		margin: 0 0 var(--spacing-base);
	}
	legend {
		font-weight: 700;
		margin-bottom: var(--spacing-sm);
		padding: 0;
	}
	.option {
		display: flex;
		gap: var(--spacing-sm);
		align-items: flex-start;
		margin: var(--spacing-sm) 0;
		cursor: pointer;
	}
	.option input {
		margin-top: var(--spacing-xs);
		flex: none;
	}
	.row {
		margin-top: var(--spacing-md);
	}
	.row > label {
		display: block;
		margin-bottom: var(--spacing-xs);
	}
	.row.inline {
		display: flex;
		align-items: center;
		gap: var(--spacing-md);
		flex-wrap: wrap;
	}
	.row.inline > label {
		margin: 0;
	}
	input[type='file'] {
		max-width: 100%;
	}
	input[type='color'] {
		width: var(--spacing-2xl);
		height: var(--control-min-height);
		padding: var(--spacing-xs);
		border: var(--control-border-width) solid var(--color-border-strong);
		border-radius: var(--radius-base);
	}
	.logo-preview {
		display: flex;
		align-items: center;
		gap: var(--spacing-md);
		margin-top: var(--spacing-sm);
	}
	.logo-preview img {
		max-height: var(--spacing-2xl);
		max-width: var(--layout-logo-max);
	}
	.big {
		font-size: var(--font-size-lg);
		padding: var(--spacing-md) var(--spacing-lg);
	}
	.gaps {
		color: var(--color-muted);
	}
	.error {
		color: var(--color-danger);
		margin: var(--spacing-xs) 0 0;
	}
	.review-link {
		margin-right: auto;
	}
	.status {
		margin: var(--spacing-sm) 0;
		color: var(--color-muted);
		font-size: var(--font-size-sm);
	}
	progress {
		display: block;
		width: 100%;
		height: var(--spacing-md);
		accent-color: var(--color-primary);
	}
	.pdf-error {
		margin-top: var(--spacing-md);
		padding: var(--spacing-md) var(--spacing-base);
		border-left: var(--border-accent-width-md) solid var(--color-danger);
		border-radius: var(--radius-md);
		background: var(--color-danger-bg);
		color: var(--color-danger);
	}
	.pdf-error p {
		margin: 0 0 var(--spacing-sm);
	}
</style>
