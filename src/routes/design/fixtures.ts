/**
 * Fixture content + state for the /design/ page. This is the ONLY place that knows the shape of
 * block-card props and the content format: when the content config format changes, update this file.
 *
 * Section ids are the real ones from content/de/ so that links in the rendered components (stepper,
 * gap links) point to prerendered routes.
 */
import { content } from '#lib/content.ts';
import { compileContent } from '#lib/engine/compile.ts';
import type { Issue } from '#lib/model.ts';
import type { Block, ContentConfig } from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';
import { AppStore } from '#lib/state/app.svelte.ts';
import { previewTarget } from '#lib/state/preview-target.svelte.ts';
import { blockKey } from '#lib/state/keys.ts';

const [first, second] = content.config.sections;
/** section id that holds the demo cards */
export const DEMO_SECTION = first.id;
const DONE_SECTION = second.id;

/** Card showcase: title shown above the card on the page + the block as the card component expects it. */
export const cards: { title: string; block: Block }[] = [
	{
		title: 'Pflichttext, rechtlich (Badge), Variablen-Chip',
		block: {
			id: 'fixed-legal',
			required: 'legal',
			label: 'Verpflichtend',
			text: 'Die Organisation [Name der Organisation] hält die gesetzlichen Vorgaben ein. Zuständig ist [Rolle/Stelle].',
			help: 'Hilfetext in einem aufklappbaren Bereich.\n\nEin zweiter Absatz.'
		}
	},
	{
		title: 'Pflichttext, empfohlen, Eingabefelder (Auswahl, Text, URL, Textfeld) und Lücke',
		block: {
			id: 'fixed-inputs',
			required: 'recommended',
			label: 'Empfohlen',
			text: 'Wir prüfen [Rhythmus] die Tools. Ansprechperson: [Name]. Liste: [Link zur Tool-Liste]. [Anmerkung]',
			fields: {
				Rhythmus: ['einmal pro Jahr', 'halbjährlich', 'vierteljährlich'],
				Name: { example: 'Name der Person' },
				'Link zur Tool-Liste': { type: 'url', example: 'https://' },
				Anmerkung: 'long'
			}
		}
	},
	{
		title: 'Textbaustein an',
		block: { id: 'toggle-on', label: 'Transparenz', text: 'Wir nutzen KI-Tools transparent.' }
	},
	{
		title: 'Textbaustein aus',
		block: {
			id: 'toggle-off',
			label: 'Tool-Liste',
			default: false,
			text: 'Wir veröffentlichen eine Tool-Liste.'
		}
	},
	{
		title: 'Textbaustein mit Unterpunkt (Eltern aus: Unterpunkt deaktiviert)',
		block: {
			id: 'toggle-parent',
			label: 'Schulungen',
			default: false,
			text: 'Wir führen Schulungen durch.',
			children: [{ id: 'toggle-child', label: 'Pflicht', text: 'Die Schulung ist verpflichtend.' }]
		}
	},
	{
		title: 'Durch Bedingung deaktiviert (onlyIf), automatische Begründung',
		block: {
			id: 'toggle-condition',
			label: 'Abhängiger Punkt',
			text: 'Dieser Punkt hängt von einer anderen Auswahl ab.',
			onlyIf: `${DEMO_SECTION}.toggle-off`
		}
	},
	{
		title: 'Eine Option wählen (Radio-Karten)',
		block: {
			id: 'one-of',
			label: 'Eine Variante wählen',
			choose: 'one',
			default: 'a',
			options: [
				{ id: 'a', label: 'Alle', text: 'Variante A: Alle Mitarbeitenden dürfen KI-Tools nutzen.' },
				{ id: 'b', label: 'Freigabe', text: 'Variante B: Nur nach Freigabe durch [Rolle/Stelle].' },
				{ id: 'c', label: 'Frist', text: 'Variante C: Eine Frist von [Tage] Tagen.' }
			]
		}
	},
	{
		title: 'Mehrere Optionen wählen (Checkbox-Karten)',
		block: {
			id: 'any-of',
			label: 'Mehrere Varianten wählen',
			choose: 'many',
			default: ['a'],
			options: [
				{ id: 'a', label: 'Erste', text: 'Erste Option.' },
				{ id: 'b', label: 'Zweite', text: 'Zweite Option.' },
				{ id: 'c', label: 'Dritte', text: 'Dritte Option.' }
			]
		}
	},
	{
		title: 'Liste mit Einleitung, eigenen Einträgen und Ergänzungsfeld',
		block: {
			id: 'list',
			label: 'Liste',
			choose: 'many',
			text: 'Wir nutzen folgende Tools:[+Ergänzung]',
			allowCustom: 'Weiteres Tool',
			options: [
				{ id: 'a', text: 'Textgenerator' },
				{ id: 'b', text: 'Übersetzer' }
			]
		}
	}
];

const config: ContentConfig = {
	meta: {
		id: 'design-fixture',
		version: '1.0.0',
		locale: 'de',
		documentTitle: 'Leitlinie [Name der Organisation]',
		disclaimer: 'Hinweis: Entwurf, keine Rechtsberatung.',
		footerNote: 'Erstellt mit dem KI-Leitlinien-Generator, Version [Version]'
	},
	variables: [
		{
			id: 'orgName',
			label: 'Name der Organisation',
			type: 'text',
			required: true,
			placeholder: 'Name der Organisation'
		},
		{
			id: 'responsibleRole',
			label: 'Zuständige Stelle',
			type: 'text',
			required: true,
			placeholder: 'Rolle/Stelle'
		}
	],
	sections: [
		{
			id: DEMO_SECTION,
			title: 'Beispiel-Abschnitt',
			navTitle: 'Beispiel',
			intro: 'Einleitung mit [Name der Organisation].',
			blocks: cards.map((c) => c.block)
		},
		{
			id: DONE_SECTION,
			title: 'Fertiger Abschnitt',
			navTitle: 'Fertig',
			blocks: [
				{ id: 'plain', label: 'Satz', required: 'recommended', text: 'Ein Satz ohne Lücken.' }
			]
		}
	],
	links: [],
	ui: { intro: 'Intro' }
};

const state: AppState = {
	configId: config.meta.id,
	configVersion: config.meta.version,
	variables: {
		orgName: '',
		responsibleRole: 'Geschäftsführung',
		genderStyle: 'star',
		date: '2026-11-17'
	},
	selections: {
		[`${DEMO_SECTION}.toggle-on`]: true,
		[`${DEMO_SECTION}.toggle-off`]: false,
		[`${DEMO_SECTION}.toggle-parent`]: false,
		[`${DEMO_SECTION}.one-of`]: 'a',
		[`${DEMO_SECTION}.any-of`]: ['a'],
		[`${DEMO_SECTION}.list`]: ['a']
	},
	inputs: {},
	customItems: { [`${DEMO_SECTION}.list`]: ['Eigenes Tool'] },
	appends: {},
	options: { footerNote: true },
	branding: { primary: null, logo: null }
};

/** A store with the fixture content; provide it with provideApp() so the real components use it. */
export function createDemoStore(): AppStore {
	const store = new AppStore(compileContent(config), state);
	store.markVisited('setup');
	store.markVisited(DONE_SECTION);
	store.notifyAll([
		{ text: 'Hinweis: Einstellungen wurden geladen.', kind: 'info' },
		{ text: 'Warnung: Der Inhalt hat sich geändert.', kind: 'warning' },
		{ text: 'Fehler: Die Datei konnte nicht gelesen werden.', kind: 'error' }
	]);
	return store;
}

/** Block shown highlighted in the Preview demo. */
export const PREVIEW_BLOCK = blockKey(DEMO_SECTION, 'toggle-on');

/** Shows PREVIEW_BLOCK in the Preview demo, as its card's „In der Vorschau zeigen“ would. */
export function selectPreviewBlock(): void {
	previewTarget.show(DEMO_SECTION, PREVIEW_BLOCK);
}

/**
 * Issues for the IssueList demo. Their links must resolve on the prerendered real pages, so they
 * point at the real setup variable and at the real first block of the first real section.
 */
const realFirstBlock = first.blocks![0];
export const demoIssues: Issue[] = [
	{
		kind: 'gap',
		label: 'Name der Organisation',
		src: { step: 'setup', ref: 'orgName', field: 'orgName' }
	},
	{
		kind: 'gap',
		label: 'Rolle/Stelle',
		src: { step: 'setup', ref: 'responsibleRole', field: 'responsibleRole' }
	},
	{
		kind: 'gap',
		label: 'Geprüfte Tools',
		src: { step: DEMO_SECTION, ref: blockKey(DEMO_SECTION, realFirstBlock.id) }
	},
	{
		kind: 'conflict',
		a: blockKey(DEMO_SECTION, 'toggle-on'),
		b: blockKey(DEMO_SECTION, 'toggle-off'),
		message: 'Diese beiden Textbausteine widersprechen sich.',
		src: { step: DEMO_SECTION, ref: blockKey(DEMO_SECTION, realFirstBlock.id) }
	},
	{
		kind: 'minmax',
		ref: blockKey(DEMO_SECTION, 'any-of'),
		min: 2,
		max: 3,
		count: 1,
		src: { step: DEMO_SECTION, ref: blockKey(DEMO_SECTION, realFirstBlock.id) }
	}
];
