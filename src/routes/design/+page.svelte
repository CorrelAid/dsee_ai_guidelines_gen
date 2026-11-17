<!--
  Living style guide: real tokens (read from tokens/*.json) and real components in their states.
  Not linked from anywhere, noindex. Fixtures: ./fixtures.ts, token data: ./tokens.ts.
-->
<script lang="ts">
	import BlockCard from '#lib/components/BlockCard.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import DocView from '#lib/components/DocView.svelte';
	import HelpDetails from '#lib/components/HelpDetails.svelte';
	import Notices from '#lib/components/Notices.svelte';
	import Stepper from '#lib/components/Stepper.svelte';
	import { theme } from '#lib/content.ts';
	import { provideApp } from '#lib/state/context.ts';
	import { cards, createDemoStore, DEMO_SECTION } from './fixtures.ts';
	import { contrastOnWhite, ofGroup, ofType, resolveValue } from './tokens.ts';

	const store = createDemoStore();
	provideApp(store);

	const colors = ofType('color');
	const fontSizes = ofGroup('fontSize').filter((t) => t.layer === 'app');
	const fluidSizes = ofGroup('fontSize').filter((t) => t.layer === 'brand');
	const spacing = ofGroup('spacing');
	const radii = ofGroup('radius');
	const shadows = ofType('shadow');
	const families = ofType('fontFamily');
	const ratio = (hex: string) => {
		const r = contrastOnWhite(hex);
		return r === null ? null : r.toFixed(2);
	};

	const helpText = 'Eine Hilfe zum Aufklappen.\n\nMit zwei Absätzen.';
	let confirmOpen = $state(false);
	let confirmed = $state(false);
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
	<title>Design</title>
</svelte:head>

<h1>Design</h1>
<p class="muted">
	Tokens come from <code>tokens/correlaid.json</code> (brand) and <code>tokens/app.json</code> (app layer);
	components are the real ones, rendered with fixture content.
</p>

<nav aria-label="Seiteninhalt" class="toc">
	<a href="#tokens">Tokens</a>
	<a href="#komponenten">Komponenten</a>
</nav>

<section id="tokens" aria-labelledby="h-tokens">
	<h2 id="h-tokens">Tokens</h2>

	<h3>Farben</h3>
	<p class="muted">Kontrast gegen Weiß (WCAG: 4,5 für Text, 3 für große Schrift/Bedienelemente).</p>
	<ul class="swatches">
		{#each colors as tk (tk.name)}
			{@const value = resolveValue(tk)}
			{@const c = ratio(value)}
			<li>
				<span class="chip" style:background="var({tk.name})"></span>
				<span class="meta">
					<code>{tk.name}</code>
					<span>{value}{tk.alias ? ` ← ${tk.alias}` : ''}</span>
					<span class="muted">
						{#if c}
							{c}:1 auf Weiß {Number(c) >= 4.5
								? '(AA)'
								: Number(c) >= 3
									? '(nur groß)'
									: '(zu niedrig)'}
						{:else}
							Transparenz
						{/if}
					</span>
				</span>
			</li>
		{/each}
	</ul>

	<h3>Typografie</h3>
	<ul class="plain">
		{#each families as tk (tk.name)}
			<li style:font-family="var({tk.name})">
				<code>{tk.name}</code>: Franz jagt im komplett verwahrlosten Taxi quer durch Bayern
				0123456789
			</li>
		{/each}
	</ul>
	<ul class="plain type-scale">
		{#each fontSizes as tk (tk.name)}
			<li style:font-size="var({tk.name})">
				<code>{tk.name}</code>
				{resolveValue(tk)}: Beispieltext
			</li>
		{/each}
	</ul>
	<p class="muted">
		Fluide Größen der Website (px, min bis max):
		{#each fluidSizes as tk (tk.name)}
			<code>{tk.path.replace('fontSize.', '')} {tk.value}</code>
		{/each}
	</p>

	<h3>Abstände</h3>
	<ul class="plain">
		{#each spacing as tk (tk.name)}
			<li class="bar-row">
				<code>{tk.name}</code>
				<span class="bar" style:width="var({tk.name})"></span>
				<span class="muted">{tk.value}</span>
			</li>
		{/each}
	</ul>

	<h3>Radien</h3>
	<ul class="boxes">
		{#each radii as tk (tk.name)}
			<li>
				<span class="box" style:border-radius="var({tk.name})"></span>
				<code>{tk.name}</code>
				<span class="muted">{tk.value}</span>
			</li>
		{/each}
	</ul>

	<h3>Schatten</h3>
	<ul class="boxes">
		{#each shadows as tk (tk.name)}
			<li>
				<span class="box" style:box-shadow="var({tk.name})"></span>
				<code>{tk.name}</code>
			</li>
		{/each}
	</ul>
</section>

<section id="komponenten" aria-labelledby="h-comp">
	<h2 id="h-comp">Komponenten</h2>

	<h3>Buttons und Links</h3>
	<p class="row">
		<button type="button" class="primary">Primär</button>
		<button type="button" class="secondary">Sekundär</button>
		<button type="button">Standard</button>
		<button type="button" class="link">Link-Button</button>
		<button type="button" class="primary" disabled>Deaktiviert</button>
		<a class="button secondary" href="#tokens">Link als Button</a>
	</p>
	<p>
		Ein <a href="#tokens">normaler Link</a> (Fokus per Tab: Ring in <code>--color-focus</code>).
	</p>

	<h3>Block-Karten</h3>
	{#each cards as c (c.block.id)}
		<h4 class="card-title">{c.title}</h4>
		<BlockCard section={DEMO_SECTION} block={c.block} />
	{/each}

	<h3>Hilfe (details)</h3>
	<HelpDetails text={helpText} />

	<h3>Lücken-Markierung und Variablen-Chip</h3>
	<p>
		Platzhalter in der Vorschau: <mark class="gap-demo">[Name der Organisation]</mark>.
		Variablen-Chips stehen in den Karten oben (leer und gefüllt).
	</p>

	<h3>Stepper (erledigt, offene Punkte, offen)</h3>
	<Stepper />

	<h3>Hinweise (info, warning, error)</h3>
	<Notices />

	<h3>Bestätigungs-Dialog</h3>
	<p>
		<button type="button" class="secondary" onclick={() => (confirmOpen = true)}
			>Dialog öffnen</button
		>
		{#if confirmed}<span role="status">Bestätigt.</span>{/if}
	</p>
	<ConfirmDialog
		bind:open={confirmOpen}
		title="Neu starten?"
		confirmLabel="Neu starten"
		onconfirm={() => (confirmed = true)}
	>
		<p>Alle Eingaben werden gelöscht.</p>
	</ConfirmDialog>

	<h3>Dokument-Ausschnitt (DocView, Theme-Variablen wie im PDF)</h3>
	{#if store.doc}
		<div class="paper">
			<DocView
				doc={store.doc}
				numbering={theme.headings.numbering}
				titleLevel={2}
				linkGaps={false}
			/>
		</div>
	{/if}

	<h3>Vorschau-Button (mobil)</h3>
	<div class="mock-viewport">
		<button type="button" class="preview-toggle">Vorschau</button>
	</div>

	<h3>Download-Seite: Status, Fortschritt, Fehler</h3>
	<p class="status" role="status">PDF wird erstellt …</p>
	<progress class="pdf-progress" max="100" value="60" aria-label="Fortschritt">60 %</progress>
	<div class="pdf-error" role="alert">
		<p>Das PDF konnte nicht erstellt werden.</p>
		<button type="button" class="secondary">Erneut versuchen</button>
	</div>
</section>

<style>
	h2 {
		margin-top: var(--spacing-2xl);
	}
	h3 {
		margin-top: var(--spacing-xl);
	}
	.muted {
		color: var(--color-muted);
	}
	code {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-xs);
	}
	.toc {
		display: flex;
		gap: var(--spacing-base);
	}
	.plain,
	.swatches,
	.boxes {
		list-style: none;
		padding: 0;
		margin: 0;
	}
	.swatches {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(var(--layout-field-basis), 1fr));
		gap: var(--spacing-md);
	}
	.swatches li {
		display: flex;
		flex-direction: column;
		gap: var(--spacing-xs);
		background: var(--color-surface);
		border: var(--control-border-width) solid var(--color-border);
		border-radius: var(--radius-md);
		overflow: hidden;
	}
	.chip {
		display: block;
		height: var(--spacing-2xl);
		border-bottom: var(--control-border-width) solid var(--color-border);
	}
	.meta {
		display: flex;
		flex-direction: column;
		padding: var(--spacing-sm);
		font-size: var(--font-size-xs);
		overflow-wrap: anywhere;
	}
	.type-scale li {
		margin-bottom: var(--spacing-sm);
	}
	.bar-row {
		display: flex;
		align-items: center;
		gap: var(--spacing-md);
		margin-bottom: var(--spacing-xs);
	}
	.bar-row code {
		min-width: var(--layout-field-basis);
	}
	.bar {
		display: block;
		height: var(--spacing-md);
		background: var(--color-primary);
		max-width: 100%;
	}
	.boxes {
		display: flex;
		flex-wrap: wrap;
		gap: var(--spacing-lg);
	}
	.boxes li {
		display: flex;
		flex-direction: column;
		gap: var(--spacing-xs);
		align-items: flex-start;
	}
	.box {
		display: block;
		width: var(--spacing-4xl);
		height: var(--spacing-3xl);
		background: var(--color-surface);
		border: var(--control-border-width) solid var(--color-border);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: var(--spacing-sm);
		align-items: center;
	}
	.card-title {
		margin: var(--spacing-lg) 0 var(--spacing-xs);
		font-size: var(--font-size-sm);
		color: var(--color-muted);
	}
	.gap-demo {
		background: var(--color-gap);
		color: inherit;
		padding: 0 var(--spacing-xs);
		border-radius: var(--radius-sm);
	}
	.paper {
		background: var(--color-surface);
		border: var(--control-border-width) solid var(--color-border);
		border-radius: var(--radius-lg);
		padding: var(--spacing-lg);
	}
	/* a transformed ancestor becomes the containing block of the fixed-position trigger */
	.mock-viewport {
		position: relative;
		transform: translateZ(0);
		height: var(--spacing-4xl);
		background: var(--color-bg);
		border: var(--control-border-width) dashed var(--color-border-strong);
		border-radius: var(--radius-md);
	}
	/* download page: PDF status line, progress bar, error box (proposed token styles) */
	.status {
		margin: var(--spacing-sm) 0;
		color: var(--color-muted);
		font-size: var(--font-size-sm);
	}
	.pdf-progress {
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
