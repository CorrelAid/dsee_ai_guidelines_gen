<!--
  Living style guide: only the tokens and components the app actually uses, each with where.
  Usage is scanned at build time (+page.server.ts, usage.ts). Not linked from anywhere, noindex.
  Fixtures: ./fixtures.ts.
-->
<script lang="ts">
	import { cardKind, type CardKind } from '#lib/components/card-kind.ts';
	import BlockCard from '#lib/components/BlockCard.svelte';
	import ChangelogDialog from '#lib/components/ChangelogDialog.svelte';
	import CloseIcon from '#lib/components/CloseIcon.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import CopyMenu from '#lib/components/CopyMenu.svelte';
	import DocView from '#lib/components/DocView.svelte';
	import HelpDetails from '#lib/components/HelpDetails.svelte';
	import IconButton from '#lib/components/IconButton.svelte';
	import IssueList from '#lib/components/IssueList.svelte';
	import ItemList from '#lib/components/ItemList.svelte';
	import Notices from '#lib/components/Notices.svelte';
	import PrevNext from '#lib/components/PrevNext.svelte';
	import RestartIcon from '#lib/components/RestartIcon.svelte';
	import Preview from '#lib/components/Preview.svelte';
	import HeaderActions from '#lib/components/HeaderActions.svelte';
	import Stepper from '#lib/components/Stepper.svelte';
	import { theme } from '#lib/content.ts';
	import { provideApp } from '#lib/state/context.ts';
	import type { PageProps } from './$types';
	import { DEMO_KIND } from './demos.ts';
	import {
		cards,
		createDemoStore,
		DEMO_SECTION,
		demoIssues,
		selectPreviewBlock
	} from './fixtures.ts';

	let { data }: PageProps = $props();

	const store = createDemoStore();
	provideApp(store);
	selectPreviewBlock();

	type Used = PageProps['data']['used'][number];
	const categories: { title: string; test: (t: Used) => boolean }[] = [
		{ title: 'Farben', test: (t) => t.type === 'color' },
		{
			title: 'Typografie',
			test: (t) => /^(fontFamily|fontSize|fontWeight|lineHeight)/.test(t.path)
		},
		{ title: 'Abstände', test: (t) => t.path.startsWith('spacing.') },
		{ title: 'Radien', test: (t) => t.path.startsWith('radius.') },
		{ title: 'Schatten', test: (t) => t.type === 'shadow' },
		{ title: 'Rahmen', test: (t) => /border/i.test(t.path) }
	];
	const groups = $derived.by(() => {
		const taken: Used[] = [];
		const out = categories.map((c) => {
			const items = data.used.filter((t) => !taken.includes(t) && c.test(t));
			taken.push(...items);
			return { title: c.title, items };
		});
		out.push({ title: 'Sonstige', items: data.used.filter((t) => !taken.includes(t)) });
		return out.filter((g) => g.items.length > 0);
	});
	const shown = $derived(data.used.length + data.docVars.length);

	const aaLabel = (c: number) => (c >= 4.5 ? 'AA' : c >= 3 ? 'nur groß' : 'zu niedrig');
	const chainText = (t: Used) => (t.chain.length ? ` → ${t.chain.join(' → ')}` : '');

	const descriptions: Record<string, string> = {
		BlockCard:
			'Wählt je Block-Typ die passende Karte (rekursiv für Unterpunkte). Oben rechts an jeder Karte: „In der Vorschau zeigen“ (IconButton).',
		FixedCard: 'Fester Textbaustein, rechtlich verpflichtend oder empfohlen, mit Badge.',
		ToggleCard: 'Schalter für einen Textbaustein, optional mit Unterpunkten oder Bedingung.',
		VariantGroup: 'Auswahl aus Varianten: eine (Radio) oder mehrere (Checkbox).',
		ListBlock: 'Liste von Einträgen zum Ankreuzen, mit eigenen Einträgen.',
		ItemList:
			'Mehrere einzelne Einträge: Zeile mit Textfeld und ✕ zum Entfernen, darunter Feld + „Hinzufügen“ (Enter, mehrzeiliges Einfügen). Für eigene Einträge (ListBlock) und Aufzählungen (Feldtyp list).',
		AppendField: 'Freitextfeld zum Ergänzen eines Textbausteins (siehe ListBlock).',
		CardText: 'Kartentext mit Variablen-Chips und Eingabefeldern (siehe FixedCard).',
		InlineInput: 'Eingabefeld im Fließtext: Text, Auswahl, URL oder Textfeld.',
		HelpDetails: 'Aufklappbarer Hilfetext.',
		Notices: 'Hinweise (Info, Warnung, Fehler) als Live-Region.',
		Stepper:
			'Navigation durch die Abschnitte mit Status (erledigt, offene Punkte, offen). Auf schmalen Bildschirmen eingeklappt auf den aktuellen Schritt.',
		ChangelogDialog: 'Dialog „Was sich geändert hat“ nach dem Laden älterer Einstellungen.',
		ConfirmDialog:
			'Bestätigungsdialog (Abbrechen, Bestätigen, ✕). Mit danger für destruktive Aktionen: rot gefüllte Bestätigung.',
		IconButton:
			'Nur-Symbol-Button mit Tooltip bei Hover und Fokus (siehe Buttons und Links), z. B. „In der Vorschau zeigen“ oben rechts an jeder Karte.',
		CloseIcon: '✕-Symbol für IconButton in Dialogen und Hinweisen.',
		CodeIcon: 'Symbol des Fußzeilen-Links „Sourcecode“ zum GitHub-Repository.',
		RestartIcon: 'Symbol der destruktiven Rücksetzer „Neu beginnen“ und „Abschnitt zurücksetzen“.',
		DocView: 'Dokumentvorschau mit Theme-Variablen wie im PDF.',
		Preview:
			'Vorschau-Seitenleiste mit mobilem Vorschau-Button. Markiert nur den Baustein, dessen Karte „In der Vorschau zeigen“ gedrückt wurde; ist er nicht enthalten, steht an seiner Stelle eine gestrichelte Linie „Nicht enthalten: …“ (z. B. Karte „Textbaustein aus“).',
		PrevNext: 'Zurück- und Weiter-Schaltflächen am Seitenende.',
		IssueList:
			'Liste offener Punkte auf Prüfen und Fertigstellen: Lücken je Schritt in einer Zeile (Schrittname führt zum Schritt, jede Lücke zu ihrem Feld), Widersprüche einzeln.',
		CopyIconButton: 'Kopier-Symbol oben rechts in Vorschau und Prüfen-Dokument (siehe Preview).',
		IssueSummary: 'Block „Offene Punkte“ auf Prüfen und Herunterladen (siehe IssueList).',
		MenuButton:
			'Schaltfläche, die eine Auswahl mit Hinweisen öffnet (siehe CopyMenu, Herunterladen).',
		CopyMenu: 'Menü „Text kopieren“: mit Formatierung, als Markdown oder als reiner Text.',
		HeaderActions:
			'Kopfbereich: Stand als Link teilen, neu beginnen. Auf schmalen Bildschirmen nur als Symbol.'
	};

	const cardsFor: Record<string, CardKind[]> = {
		FixedCard: ['fixed'],
		ToggleCard: ['toggle'],
		VariantGroup: ['choice-one', 'choice-many'],
		ListBlock: ['list']
	};
	const demoCards = (name: string) =>
		cards.filter((c) => cardsFor[name]?.includes(cardKind(c.block)) ?? false);

	const helpText = 'Eine Hilfe zum Aufklappen.\n\nMit zwei Absätzen.';
	let demoItems = $state(['Tool A (für Texte)', 'Tool B (für Übersetzungen)']);
	let demoEmpty: string[] = $state([]);
	let confirmOpen = $state(false);
	let confirmed = $state(false);
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
	<title>Design</title>
</svelte:head>

<h1>Design</h1>
<p class="muted">
	Nur verwendete Tokens und Komponenten, jeweils mit Verwendung. Per Build-Scan ermittelt.
</p>
<nav aria-label="Seiteninhalt" class="toc">
	<a href="#tokens">Tokens</a>
	<a href="#buttons">Buttons und Links</a>
	<a href="#komponenten">Komponenten</a>
</nav>

<section id="tokens" aria-labelledby="h-tokens">
	<h2 id="h-tokens">Tokens ({shown} verwendet)</h2>
	<p class="muted">
		Kontrast gegen Weiß: WCAG AA ab 4,5 für Text, 3 für große Schrift und Bedienelemente.
	</p>

	{#each groups as g (g.title)}
		<h3>{g.title}</h3>
		<ul class="tokens">
			{#each g.items as tk (tk.name)}
				<li>
					<span class="sample">
						{#if tk.type === 'color'}
							<span class="chip" style:background="var({tk.name})"></span>
						{:else if tk.path.startsWith('fontFamily')}
							<span style:font-family="var({tk.name})">Franz jagt 0123</span>
						{:else if tk.path.startsWith('fontSize')}
							<span style:font-size="var({tk.name})">Beispiel</span>
						{:else if tk.path.startsWith('spacing.')}
							<span class="bar" style:width="var({tk.name})"></span>
						{:else if tk.path.startsWith('radius.')}
							<span class="box" style:border-radius="var({tk.name})"></span>
						{:else if tk.type === 'shadow'}
							<span class="box" style:box-shadow="var({tk.name})"></span>
						{/if}
					</span>
					<code class="name">{tk.name}</code>
					<span class="val">
						{tk.resolved}{chainText(tk)}
						{#if tk.contrast !== null}
							<span class="muted">, {tk.contrast.toFixed(2)}:1 ({aaLabel(tk.contrast)})</span>
						{/if}
					</span>
					<span class="used muted">
						Verwendet in: {tk.usedBy.join(', ')}{#if tk.via.length}
							(über {tk.via.join(', ')}){/if}
					</span>
				</li>
			{/each}
		</ul>
	{/each}

	{#if data.docVars.length}
		<h3>Dokument-Theme (--doc-*, aus theme/theme.yaml)</h3>
		<ul class="tokens">
			{#each data.docVars as v (v.name)}
				<li>
					<code class="name">{v.name}</code>
					<span class="val">{v.value}</span>
					<span class="used muted">Verwendet in: {v.usedBy.join(', ')}</span>
				</li>
			{/each}
		</ul>
	{/if}

	<p class="muted">
		{data.brandUnused} weitere Marken-Tokens werden nicht verwendet (siehe tokens/correlaid.json).
	</p>
</section>

<section id="buttons" aria-labelledby="h-buttons">
	<h2 id="h-buttons">Buttons und Links</h2>
	<p class="muted">
		Globale Klassen (app.css). Buttons lösen Aktionen aus, Links führen woanders hin. Je Ansicht
		höchstens ein Primär-Button.
	</p>
	<dl class="tiers">
		<div>
			<dt>
				<button type="button" class="primary">Herunterladen</button>
				<code>.primary</code>
			</dt>
			<dd>
				Der Hauptweg weiter: „Weiter“, „Herunterladen“, Bestätigen im Dialog. Höchstens einer je
				Ansicht (ein Dialog zählt als eigene Ansicht).
			</dd>
		</div>
		<div>
			<dt>
				<button type="button" class="secondary">Abbrechen</button>
				<code>.secondary</code>
			</dt>
			<dd>Gleichwertige Alternativen: „Text kopieren“, „Abbrechen“, „Zurück“, Datei auswählen.</dd>
		</div>
		<div>
			<dt>
				<button type="button" class="quiet">{@render shareIcon()}Teilen</button>
				<code>.quiet</code>
			</dt>
			<dd>
				Werkzeuge neben dem eigentlichen Ablauf: „Teilen“, „Logo entfernen“, Zurücksetzen auf den
				Standard. Text mit Symbol, ohne Rahmen.
			</dd>
		</div>
		<div>
			<dt>
				<button type="button" class="quiet danger"><RestartIcon />Neu beginnen</button>
				<button type="button" class="primary danger">Neu beginnen</button>
				<code>.danger</code>
			</dt>
			<dd>
				Löscht oder setzt Eingaben zurück. Auslöser rot und leise (<code>.quiet.danger</code>), die
				Bestätigung im Dialog rot gefüllt (<code>.primary.danger</code>).
			</dd>
		</div>
		<div>
			<dt>
				<IconButton label="Schließen (Beispiel)" onclick={() => {}}><CloseIcon /></IconButton>
				<code>.icon-button</code>
			</dt>
			<dd>
				Nur Symbol, mindestens 32 × 32 px: Kopieren, Schließen. Als Komponente
				<code>IconButton</code>: der Name ist <code>aria-label</code> und Tooltip bei Hover und
				Tastaturfokus (nicht <code>title</code>). Jeder schließbare Dialog schließt mit dem ✕ oben
				rechts.
			</dd>
		</div>
		<div>
			<dt>
				<a href="#tokens">Zu den Tokens</a>
				<code>a</code>
			</dt>
			<dd>Nur Navigation, unterstrichen. Nie für Aktionen.</dd>
		</div>
		<div>
			<dt>
				<a class="button primary" href="#komponenten">Weiter: Komponenten →</a>
				<code>a.button</code>
			</dt>
			<dd>
				Link im Button-Stil, nur für die Schritt-Navigation („Weiter“, „Zurück“) und den Start.
			</dd>
		</div>
		<div>
			<dt>
				<details class="disclosure">
					<summary>Warum ist das wichtig?</summary>
					<p class="muted">Aufgeklappter Text.</p>
				</details>
				<code>details.disclosure</code>
			</dt>
			<dd>Blendet Hilfe oder ein optionales Feld ein. Das ▸ zeigt: klappt auf, führt nicht weg.</dd>
		</div>
		<div>
			<dt>
				<span class="tag">Empfohlen</span>
				<span class="tag strong">Pflicht</span>
				<code>.tag</code>
			</dt>
			<dd>Status, keine Bedienung: ein <code>span</code>, nicht fokussierbar.</dd>
		</div>
	</dl>
</section>

{#snippet shareIcon()}
	<svg class="demo-icon" viewBox="0 0 24 24" aria-hidden="true"
		><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle
			cx="18"
			cy="19"
			r="3"
		/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg
	>
{/snippet}

<section id="komponenten" aria-labelledby="h-comp">
	<h2 id="h-comp">Komponenten ({data.components.length})</h2>

	{#each data.components as c (c.name)}
		<h3>{c.name}</h3>
		<p class="muted">{descriptions[c.name] ?? ''}</p>
		<p class="used">Verwendet in: {c.usedBy.join(', ')}</p>

		{#if cardsFor[c.name]}
			<div class="cards">
				{#each demoCards(c.name) as card (card.block.id)}
					<div>
						<h4 class="card-title">{card.title}</h4>
						<BlockCard section={DEMO_SECTION} block={card.block} />
					</div>
				{/each}
			</div>
			{#if c.name === 'ListBlock' || c.name === 'FixedCard'}
				<p class="muted">
					Variablen-Chip: <code>{'{{orgName}}'}</code> als Chip (leer: Lücke, gefüllt: Wert).
				</p>
			{/if}
		{:else if c.name === 'ItemList'}
			<div class="cards">
				<div>
					<h4 class="card-title">Leer (Lücke)</h4>
					<ItemList
						items={demoEmpty}
						onchange={(v) => (demoEmpty = v)}
						label="Geprüfte Tools"
						id="demo-items-empty"
						placeholder="Tool A (für Texte)"
						empty={demoEmpty.length === 0}
					/>
				</div>
				<div>
					<h4 class="card-title">Mit Einträgen</h4>
					<ItemList
						items={demoItems}
						onchange={(v) => (demoItems = v)}
						label="Weiteres Tool"
						id="demo-items"
					/>
				</div>
			</div>
		{:else if c.name === 'HelpDetails'}
			<HelpDetails text={helpText} />
		{:else if c.name === 'Stepper'}
			<Stepper label="Schritte (Beispiel)" />
		{:else if c.name === 'Notices'}
			<Notices />
		{:else if c.name === 'ChangelogDialog'}
			<p>
				<button
					type="button"
					class="secondary"
					onclick={() =>
						(store.changelog = {
							from: '0.9.0',
							entries: [
								{
									version: '0.10.0',
									date: '2026-11-17',
									changes: ['Beispieländerung.', 'Noch eine Änderung.'],
									sections: ['setup']
								}
							]
						})}>Dialog öffnen</button
				>
			</p>
			<ChangelogDialog />
		{:else if c.name === 'ConfirmDialog'}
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
				danger
				onconfirm={() => (confirmed = true)}
			>
				<p>Alle Eingaben werden gelöscht.</p>
			</ConfirmDialog>
		{:else if c.name === 'Preview'}
			<div class="preview-demo">
				<Preview step={DEMO_SECTION} linkGaps={false} />
			</div>
		{:else if c.name === 'PrevNext'}
			<PrevNext current={DEMO_SECTION} />
		{:else if c.name === 'CopyMenu'}
			<CopyMenu />
		{:else if c.name === 'HeaderActions'}
			<HeaderActions onrestart={() => {}} />
		{:else if c.name === 'IssueList'}
			<IssueList issues={demoIssues} />
		{:else if DEMO_KIND[c.name] === 'note'}
			<p class="muted">Siehe Karten-Demos oben.</p>
		{:else if c.name === 'DocView' && store.doc}
			<div class="paper">
				<DocView
					doc={store.doc}
					numbering={theme.headings.numbering}
					titleLevel={2}
					linkGaps={false}
				/>
			</div>
			<p class="muted">
				Lücken-Markierung: <mark class="gap-demo">[Name der Organisation]</mark>
			</p>
		{/if}
	{/each}
</section>

<style>
	h2 {
		margin-top: var(--spacing-2xl);
		font-size: var(--font-size-lg);
	}
	h3 {
		margin-top: var(--spacing-lg);
		margin-bottom: var(--spacing-xs);
		font-size: var(--font-size-base);
	}
	p {
		margin: var(--spacing-xs) 0;
	}
	.muted {
		color: var(--color-muted);
		font-size: var(--font-size-sm);
	}
	code {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-xs);
	}
	.toc {
		display: flex;
		gap: var(--spacing-base);
	}
	.tokens {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(var(--layout-field-basis), 1fr));
		gap: var(--spacing-sm);
	}
	.tokens li {
		display: flex;
		flex-direction: column;
		gap: var(--spacing-xs);
		padding: var(--spacing-sm);
		background: var(--color-surface);
		border: var(--control-border-width) solid var(--color-border);
		border-radius: var(--radius-md);
		font-size: var(--font-size-xs);
		overflow-wrap: anywhere;
	}
	.sample:empty {
		display: none;
	}
	.chip {
		display: block;
		height: var(--spacing-xl);
		border: var(--control-border-width) solid var(--color-border);
		border-radius: var(--radius-sm);
	}
	.bar {
		display: block;
		height: var(--spacing-sm);
		background: var(--color-primary);
		max-width: 100%;
	}
	.box {
		display: block;
		width: var(--spacing-3xl);
		height: var(--spacing-xl);
		background: var(--color-surface);
		border: var(--control-border-width) solid var(--color-border);
	}
	.used {
		font-size: var(--font-size-xs);
	}
	.tiers {
		display: grid;
		gap: var(--spacing-md);
		margin: var(--spacing-base) 0 0;
	}
	.tiers > div {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
		gap: var(--spacing-xs) var(--spacing-base);
		align-items: center;
		padding: var(--spacing-sm) var(--spacing-md);
		background: var(--color-surface);
		border: var(--control-border-width) solid var(--color-border);
		border-radius: var(--radius-md);
	}
	@media (max-width: 40rem) {
		.tiers > div {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.tiers dt {
		display: flex;
		flex-wrap: wrap;
		gap: var(--spacing-sm);
		align-items: center;
	}
	.tiers dd {
		margin: 0;
		font-size: var(--font-size-sm);
	}
	.demo-icon {
		width: 1.1em;
		height: 1.1em;
		flex-shrink: 0;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(20rem, 100%), 1fr));
		gap: var(--spacing-md);
		align-items: start;
	}
	.card-title {
		margin: var(--spacing-sm) 0 var(--spacing-xs);
		font-size: var(--font-size-xs);
		font-weight: normal;
		color: var(--color-muted);
	}
	.gap-demo {
		background: var(--color-gap);
		color: inherit;
		padding: 0 var(--spacing-xs);
		border-radius: var(--radius-sm);
	}
	.preview-demo {
		max-width: var(--layout-dialog-max);
	}
	.paper {
		background: var(--color-surface);
		border: var(--control-border-width) solid var(--color-border);
		border-radius: var(--radius-lg);
		padding: var(--spacing-lg);
	}
</style>
