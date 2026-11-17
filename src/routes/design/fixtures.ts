/**
 * Fixture content + state for the /design/ page. This is the ONLY place that knows the shape of
 * block-card props and the content format: when the content config format changes, update this file.
 *
 * Section ids are the real ones from content/*.yaml so that links in the rendered components (stepper,
 * gap links) point to prerendered routes.
 */
import { content } from '#lib/content.ts';
import { compileContent } from '#lib/engine/compile.ts';
import type { Block, ContentConfig } from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';
import { AppStore } from '#lib/state/app.svelte.ts';

const [first, second] = content.config.sections;
/** section id that holds the demo cards */
export const DEMO_SECTION = first.id;
const DONE_SECTION = second.id;

/** Card showcase: title shown above the card on the page + the block as the card component expects it. */
export const cards: { title: string; block: Block }[] = [
	{
		title: 'Fixed, legal (badge), global-variable chip',
		block: {
			id: 'fixed-legal',
			type: 'fixed',
			reason: 'legal',
			label: 'Verpflichtend',
			text: 'Die Organisation {{orgName}} hält die gesetzlichen Vorgaben ein. Zuständig ist {{responsibleRole}}.',
			help: 'Hilfetext in einem aufklappbaren Bereich.\n\nEin zweiter Absatz.'
		}
	},
	{
		title: 'Fixed, recommended, inline inputs (text, select, url, textarea) and gap',
		block: {
			id: 'fixed-inputs',
			type: 'fixed',
			reason: 'recommended',
			label: 'Empfohlen',
			text: 'Wir prüfen {{input:interval}} die Tools. Ansprechperson: {{input:person}}. Liste: {{input:url}}. {{input:note}}',
			inputs: {
				interval: {
					type: 'select',
					label: 'Rhythmus',
					options: ['einmal pro Jahr', 'halbjährlich', 'vierteljährlich']
				},
				person: { type: 'text', label: 'Name', placeholder: 'Name der Person' },
				url: { type: 'url', label: 'Link zur Tool-Liste', placeholder: 'https://' },
				note: { type: 'textarea', label: 'Anmerkung' }
			}
		}
	},
	{
		title: 'Toggle on',
		block: {
			id: 'toggle-on',
			type: 'toggle',
			default: true,
			text: 'Wir nutzen KI-Tools transparent.'
		}
	},
	{
		title: 'Toggle off',
		block: {
			id: 'toggle-off',
			type: 'toggle',
			default: false,
			text: 'Wir veröffentlichen eine Tool-Liste.'
		}
	},
	{
		title: 'Toggle with nested child (parent off: child disabled)',
		block: {
			id: 'toggle-parent',
			type: 'toggle',
			default: false,
			text: 'Wir führen Schulungen durch.',
			children: [
				{
					id: 'toggle-child',
					type: 'toggle',
					default: true,
					text: 'Die Schulung ist verpflichtend.'
				}
			]
		}
	},
	{
		title: 'Disabled by a condition, with reason',
		block: {
			id: 'toggle-condition',
			type: 'toggle',
			default: false,
			text: 'Dieser Punkt hängt von einer anderen Auswahl ab.',
			when: { selected: `${DEMO_SECTION}.never` },
			whenFalse: 'disable',
			whenReason: 'Nur verfügbar, wenn „Wir veröffentlichen eine Tool-Liste“ gewählt ist.'
		}
	},
	{
		title: 'One of (radio cards)',
		block: {
			id: 'one-of',
			type: 'oneOf',
			label: 'Eine Variante wählen',
			default: 'a',
			variants: [
				{ id: 'a', text: 'Variante A: Alle Mitarbeitenden dürfen KI-Tools nutzen.' },
				{ id: 'b', text: 'Variante B: Nur nach Freigabe durch {{responsibleRole}}.' },
				{
					id: 'c',
					text: 'Variante C: Eine Frist von {{input:days}} Tagen.',
					inputs: { days: { type: 'number', label: 'Tage' } }
				}
			]
		}
	},
	{
		title: 'Any of (checkbox cards), min 2: out of range warning',
		block: {
			id: 'any-of',
			type: 'anyOf',
			label: 'Mehrere Varianten wählen',
			min: 2,
			max: 3,
			default: ['a'],
			variants: [
				{ id: 'a', text: 'Erste Option.' },
				{ id: 'b', text: 'Zweite Option.' },
				{ id: 'c', text: 'Dritte Option.' }
			]
		}
	},
	{
		title: 'List with a custom entry and an append field',
		block: {
			id: 'list',
			type: 'list',
			label: 'Liste',
			text: 'Wir nutzen folgende Tools:{{append}}',
			allowCustom: true,
			customLabel: 'Weiteres Tool',
			appendLabel: 'Ergänzung',
			items: [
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
		documentTitle: 'Leitlinie {{orgName}}',
		disclaimer: 'Hinweis: Entwurf, keine Rechtsberatung.',
		footerNote: 'Erstellt mit dem KI-Leitlinien-Generator, Version {{version}}'
	},
	variables: [
		{
			id: 'orgName',
			label: 'Name der Organisation',
			type: 'text',
			required: true,
			gapLabel: 'Name der Organisation'
		},
		{
			id: 'responsibleRole',
			label: 'Zuständige Stelle',
			type: 'text',
			required: true,
			gapLabel: 'Rolle/Stelle'
		}
	],
	sections: [
		{
			id: DEMO_SECTION,
			title: 'Beispiel-Abschnitt',
			navTitle: 'Beispiel',
			intro: 'Einleitung mit {{orgName}}.',
			blocks: cards.map((c) => c.block)
		},
		{
			id: DONE_SECTION,
			title: 'Fertiger Abschnitt',
			navTitle: 'Fertig',
			blocks: [{ id: 'plain', type: 'fixed', reason: 'recommended', text: 'Ein Satz ohne Lücken.' }]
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
	store.notify('Hinweis: Einstellungen wurden geladen.', 'info');
	store.notify('Warnung: Der Inhalt hat sich geändert.', 'warning');
	store.notify('Fehler: Die Datei konnte nicht gelesen werden.', 'error');
	return store;
}
