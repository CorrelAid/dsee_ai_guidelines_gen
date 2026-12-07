<script lang="ts">
	import { resolve } from '$app/paths';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import CopyMenu from '#lib/components/CopyMenu.svelte';
	import IssueSummary from '#lib/components/IssueSummary.svelte';
	import MenuButton from '#lib/components/MenuButton.svelte';
	import PrevNext from '#lib/components/PrevNext.svelte';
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
	/** outcome of the last download, shown under the buttons (not as a notice) */
	let result = $state<{ ok: boolean; text: string } | null>(null);
	let warnGaps = $state(false);
	let logoError = $state<string | null>(null);
	/** file name of the logo chosen on this visit (the stored logo is only a data URL) */
	let logoName = $state<string | null>(null);
	const issueCount = $derived(app.issues.length);
	const gapLabels = $derived([
		...new Set(app.issues.flatMap((i) => (i.kind === 'gap' ? [i.label] : [])))
	]);
	const color = $derived(app.state.branding.primary ?? theme.colors.primary);

	const formats = [
		{ id: 'pdf', label: t('download.pdf'), hint: t('download.pdfHint') },
		{ id: 'docx', label: t('download.docx'), hint: t('download.docxHint') }
	];

	function start(f: 'pdf' | 'docx') {
		format = f;
		if (issueCount > 0) warnGaps = true;
		else void download();
	}

	async function download() {
		const doc = app.doc;
		if (!doc) return;
		busy = true;
		pdfError = null;
		result = null;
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
			const name = exportFileName(app.state.variables.orgName, app.variable('date'), format);
			saveBlob(blob, name);
			result = { ok: true, text: t('download.done', { name }) };
		} catch (e) {
			result = {
				ok: false,
				text: t('download.failed', { error: e instanceof Error ? e.message : String(e) })
			};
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
			logoName = file.name;
		};
		reader.readAsDataURL(file);
		// the status text shows the name; an empty input lets the same file be chosen again
		input.value = '';
	}

	function removeLogo() {
		app.state.branding.logo = null;
		logoName = null;
	}
</script>

<svelte:head>
	<title>{t('download.title')} – {t('app.title')}</title>
</svelte:head>

<h1>{t('download.title')}</h1>
<p class="page-lead">{t('download.intro')}</p>

<!-- line icons (Lucide shapes, ISC licence), inline so nothing is fetched -->
{#snippet icon(name: 'upload' | 'remove' | 'reset')}
	<svg
		class="icon"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		{#if name === 'upload'}
			<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m17 8-5-5-5 5" /><path
				d="M12 3v12"
			/>
		{:else if name === 'remove'}
			<path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path
				d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"
			/>
		{:else}
			<path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
		{/if}
	</svg>
{/snippet}

<div class="issues"><IssueSummary /></div>

<section class="panel" aria-labelledby="design-title">
	<h2 id="design-title">
		{t('download.options')} <span class="optional">{t('download.optional')}</span>
	</h2>
	<p class="lead">{t('download.optionsIntro')}</p>

	<div class="fields">
		<div class="field" role="group" aria-labelledby="logo-title">
			<span class="field-label" id="logo-title">{t('download.logo')}</span>
			<p class="hint" id="logo-hint">{t('download.logoHint')}</p>
			<!-- the native picker speaks the browser's language („Choose File“): it stays focusable
			     but hidden, the label is its German button and the status text says what is chosen -->
			<div class="picker">
				<input
					id="logo"
					class="sr-only"
					type="file"
					accept="image/png,image/jpeg,image/svg+xml"
					aria-describedby={logoError
						? 'logo-status logo-hint logo-error'
						: 'logo-status logo-hint'}
					onchange={onLogo}
				/>
				<label class="secondary" for="logo">
					{@render icon('upload')}{app.state.branding.logo
						? t('download.logoChange')
						: t('download.logoChoose')}
				</label>
				<span class="status-text" id="logo-status">
					{app.state.branding.logo ? (logoName ?? t('download.logoSet')) : t('download.logoNone')}
				</span>
			</div>
			{#if logoError}<p id="logo-error" class="error" role="alert">{logoError}</p>{/if}
			{#if app.state.branding.logo}
				<div class="logo-preview">
					<img src={app.state.branding.logo} alt="" />
					<button type="button" class="quiet" onclick={removeLogo}>
						{@render icon('remove')}{t('download.logoRemove')}
					</button>
				</div>
			{/if}
		</div>

		<div class="field">
			<label class="field-label" for="color">{t('download.color')}</label>
			<p class="hint" id="color-hint">{t('download.colorHint')}</p>
			<div class="inline">
				<input
					id="color"
					type="color"
					value={color}
					aria-describedby="color-hint"
					oninput={(e) => (app.state.branding.primary = e.currentTarget.value)}
				/>
				{#if app.state.branding.primary}
					<button type="button" class="quiet" onclick={() => (app.state.branding.primary = null)}>
						{@render icon('reset')}{t('download.colorReset')}
					</button>
				{/if}
			</div>
		</div>

		<fieldset class="field">
			<legend class="field-label">{t('download.footerNoteLabel')}</legend>
			<label class="option">
				<input type="checkbox" bind:checked={app.state.options.footerNote} />
				<span>{t('download.footerNote')}</span>
			</label>
		</fieldset>
	</div>
</section>

<section class="panel" aria-labelledby="export-title">
	<h2 id="export-title">{t('download.export')}</h2>
	<p class="lead">{t('download.exportIntro')}</p>
	<div class="actions">
		<MenuButton
			variant="primary"
			class="big"
			options={formats}
			disabled={busy || !app.doc}
			onselect={(id) => start(id as 'pdf' | 'docx')}
		>
			{busy ? t('download.working') : t('download.button')}
		</MenuButton>
		<CopyMenu />
	</div>
	<div aria-live="polite">
		{#if progress}
			<p class="status">
				{#if progress.phase === 'compile'}
					{t('download.pdfCompiling')}
				{:else if progress.loaded === 0}
					{t('download.pdfPreparing')}
				{:else if progress.total}
					{t('download.pdfDownloading', {
						loaded: mb(progress.loaded),
						total: mb(progress.total)
					})}
				{:else}
					{t('download.pdfDownloadingUnknown', { loaded: mb(progress.loaded) })}
				{/if}
			</p>
			{#if progress.phase === 'download' && progress.total}
				<progress max={progress.total} value={progress.loaded}></progress>
			{:else}
				<progress></progress>
			{/if}
		{:else if result?.ok}
			<p class="status done">{result.text}</p>
		{/if}
	</div>
	{#if result && !result.ok}
		<p class="error" role="alert">{result.text}</p>
	{/if}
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
</section>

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
		<a href={resolve('pruefen/')}>{t('download.gapsReview')}</a>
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
	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--spacing-md);
	}
	.panel h2 {
		display: flex;
		align-items: baseline;
		gap: var(--spacing-sm);
		font-size: var(--font-size-lg);
		margin: 0 0 var(--spacing-xs);
	}
	.optional {
		font-size: var(--font-size-sm);
		font-weight: 400;
		color: var(--color-muted);
	}
	.lead {
		margin: 0 0 var(--spacing-md);
		color: var(--color-muted);
	}
	.fields {
		display: grid;
		gap: var(--spacing-base);
	}
	.field {
		margin: 0;
		padding: 0;
		border: 0;
		min-width: 0;
	}
	.field-label {
		display: block;
		font-weight: 600;
		margin-bottom: var(--spacing-xs);
		padding: 0;
	}
	.hint {
		margin: 0 0 var(--spacing-sm);
		color: var(--color-muted);
		font-size: var(--font-size-sm);
	}
	.inline {
		display: flex;
		align-items: center;
		gap: var(--spacing-md);
		flex-wrap: wrap;
	}
	.option {
		display: flex;
		gap: var(--spacing-sm);
		align-items: flex-start;
		cursor: pointer;
	}
	.option input {
		margin-top: var(--spacing-xs);
		flex: none;
	}
	/* file picker: hidden input, its <label> is the button (.secondary) */
	.picker {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: var(--spacing-sm) var(--spacing-md);
	}
	.picker label {
		cursor: pointer;
	}
	/* the input has the focus; the ring is drawn on the label that looks like the button */
	.picker input:focus-visible + label {
		outline: var(--control-focus-width) solid var(--color-focus);
		outline-offset: var(--control-focus-offset);
	}
	.status-text {
		min-width: 0;
		overflow-wrap: anywhere;
		color: var(--color-muted);
		font-size: var(--font-size-sm);
	}
	.icon {
		width: 1.1em;
		height: 1.1em;
		flex-shrink: 0;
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
	.actions :global(.big) {
		font-size: var(--font-size-lg);
		padding: var(--spacing-md) var(--spacing-lg);
	}
	.issues {
		margin-bottom: var(--spacing-lg);
	}
	.error {
		color: var(--color-danger);
		margin: var(--spacing-xs) 0 0;
	}
	.status.done {
		color: var(--color-success);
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
