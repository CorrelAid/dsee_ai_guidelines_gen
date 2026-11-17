import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { ContentConfigSchema, type ContentConfig } from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';
import type { DocBlock, DocInline, DocModel } from '#lib/model.ts';
import { compileContent, type CompiledContent } from './compile.ts';
import { defaultState, migrateState } from './state.ts';
import { findConditionCycle, formatDate, resolve } from './resolve.ts';

const FIX = resolvePath(import.meta.dirname, '../../../tests/fixtures');
const TODAY = '2026-11-17';

function loadFixture(name: string): CompiledContent {
	const raw = parse(readFileSync(`${FIX}/content/${name}.yaml`, 'utf8'));
	return compileContent(ContentConfigSchema.parse(raw) as ContentConfig);
}
const compiled = loadFixture('engine-basic');
const settings = (name: string): AppState =>
	migrateState(
		JSON.parse(readFileSync(`${FIX}/settings/${name}.json`, 'utf8')),
		compiled.config,
		TODAY
	).state;

/** Minimal config from a list of section objects. */
function mini(
	sections: unknown[],
	variables: unknown[] = [],
	meta: Record<string, string> = {}
): CompiledContent {
	return compileContent(
		ContentConfigSchema.parse({
			meta: {
				id: 'mini',
				version: '0.0.1',
				locale: 'de-AT',
				documentTitle: 'T',
				disclaimer: 'D',
				footerNote: 'F',
				...meta
			},
			variables,
			sections,
			links: [],
			ui: { intro: 'x' }
		}) as ContentConfig
	);
}

/** Plain text of a DocModel body with gaps as [label], for compact assertions. */
function text(blocks: DocBlock[], depth = 0): string {
	const inl = (ns: DocInline[]): string =>
		ns.map((n) => (n.t === 'text' ? n.v : n.t === 'gap' ? `[${n.label}]` : inl(n.c))).join('');
	return blocks
		.map((b) => {
			const pad = '  '.repeat(depth);
			if (b.t === 'heading') return `${pad}${'#'.repeat(b.level)} ${inl(b.c)}`;
			if (b.t === 'p') return `${pad}${inl(b.c)}`;
			return b.items.map((it) => `${pad}- ${text(it.c, depth + 1).trimStart()}`).join('\n');
		})
		.join('\n');
}
const srcs = (doc: DocModel): string[] => {
	const out: string[] = [];
	const walk = (bs: DocBlock[]) => {
		for (const b of bs) {
			if (b.t === 'heading') out.push(`#${b.id}`);
			else if (b.t === 'p' && b.src) out.push(b.src);
			else if (b.t === 'ul')
				for (const it of b.items) {
					if (it.src) out.push(it.src);
					walk(it.c);
				}
		}
	};
	walk(doc.body);
	return out;
};

describe('resolve snapshots (engine-basic × settings)', () => {
	for (const name of ['all-defaults', 'all-off', 'nur-liste', 'everything-on', 'old-version'])
		it(name, () => {
			const doc = resolve(compiled, settings(name));
			expect(doc).toMatchSnapshot();
			expect(text(doc.body)).toMatchSnapshot();
		});
});

describe('resolve', () => {
	it('renders defaults: frame, intro src, headings, gaps', () => {
		const doc = resolve(compiled, settings('all-defaults'));
		expect(doc.frame).toMatchObject({
			title: [{ t: 'text', v: 'Leitlinie – Beispiel e.V.' }],
			orgName: 'Beispiel e.V.',
			responsibleRole: null,
			date: '2026-11-17',
			dateDisplay: '17.11.2026',
			configId: 'engine-test',
			configVersion: '1.2.0',
			language: 'de-DE',
			disclaimer: [{ t: 'text', v: 'Keine Rechtsberatung.' }],
			footerNote: [{ t: 'text', v: 'Erstellt mit dem Generator, Version 1.2.0' }]
		});
		expect(srcs(doc)).toContain('praeambel#intro');
		expect(srcs(doc)).toContain('regeln/tools#intro');
		expect(srcs(doc)).toContain('#regeln/tools');
		expect(doc.issues.filter((i) => i.kind === 'gap').map((i) => i.src)).toEqual([
			{ step: 'setup', ref: 'region', field: 'region' },
			{ step: 'setup', ref: 'responsibleRole', field: 'responsibleRole' },
			{ step: 'bildung', ref: 'bildung.schulung', field: 'haeufigkeit' }
		]);
	});

	it('omits empty headings unless keepHeadingWhenEmpty', () => {
		const doc = resolve(compiled, settings('all-defaults'));
		const ids = srcs(doc).filter((s) => s.startsWith('#'));
		expect(ids).not.toContain('#regeln/leer');
		expect(ids).toContain('#regeln/immer');
		const off = resolve(compiled, settings('all-off'));
		expect(srcs(off).filter((s) => s.startsWith('#'))).toEqual([
			'#praeambel',
			'#regeln',
			'#regeln/tools',
			'#regeln/immer',
			'#bildung'
		]);
		expect(off.frame.footerNote).toBeNull();
		expect(off.frame.title).toEqual([
			{ t: 'text', v: 'Leitlinie – ' },
			{
				t: 'gap',
				label: 'Name der Organisation',
				src: { step: 'setup', ref: 'orgName', field: 'orgName' }
			}
		]);
	});

	it('keeps user input literal: no Markdown or token parsing', () => {
		const doc = resolve(compiled, settings('everything-on'));
		const json = JSON.stringify(doc);
		expect(json).toContain('"v":"Mitgliedsnummern **nicht fett** {{orgName}} [a](b)"');
		expect(json).toContain('https://example.org/[a](b)');
		expect(doc.frame.title).toEqual([{ t: 'text', v: 'Leitlinie – Alles **an** e.V.' }]);
		expect(text(doc.body)).toContain('Das betrifft z. B. Namen, Kontodaten.');
		// separator is added automatically; a user-typed leading comma isn't doubled
		const s = settings('everything-on');
		s.appends['praeambel.pflicht'] = '  Kontodaten ';
		expect(text(resolve(compiled, s).body)).toContain('Das betrifft z. B. Namen, Kontodaten.');
		// whitespace-only custom entries are skipped
		expect(json).not.toContain('"v":"   "');
	});

	it('collapses a double period after an abbreviation, keeps ellipses', () => {
		const s = settings('all-defaults');
		// fixture intro: 'Diese Leitlinie gilt für {{orgName}} in {{region}}.'
		s.variables.region = 'Hamburg u.a.';
		expect(text(resolve(compiled, s).body)).toContain('in Hamburg u.a.');
		expect(text(resolve(compiled, s).body)).not.toContain('u.a..');
		s.variables.region = 'Hamburg...';
		expect(text(resolve(compiled, s).body)).toContain('in Hamburg....');
	});

	it('applies gender styles', () => {
		const t = (style: AppState['variables']['genderStyle']) => {
			const s = defaultState(compiled.config, TODAY);
			s.variables.genderStyle = style;
			return text(resolve(compiled, s).body);
		};
		expect(t('star')).toContain('mit Partner*innen zusammen');
		expect(t('colon')).toContain('mit Partner:innen zusammen');
		expect(t('binary')).toContain('mit Partnerinnen und Partnern zusammen');
	});

	it('cascades: inactive blocks are not selected for dependent conditions', () => {
		const s = defaultState(compiled.config, TODAY);
		expect(text(resolve(compiled, s).body)).toContain('Die Prüfung wird dokumentiert.');
		s.selections['regeln.optionen'] = ['nur-liste'];
		const body = text(resolve(compiled, s).body);
		// weitere hidden → pruefung (selected: weitere) hidden → pruefung-detail hidden
		expect(body).not.toContain('Weitere Tools');
		expect(body).not.toContain('Neue Tools prüfen');
		expect(body).not.toContain('Die Prüfung wird dokumentiert.');
		expect(body).toContain('Erlaubt ist nur die Nutzung dieser Tools [Zweck].');
	});

	it('variant children are active only while the variant is selected', () => {
		const s = defaultState(compiled.config, TODAY);
		expect(text(resolve(compiled, s).body)).not.toContain('dokumentieren die Nutzung');
		s.selections['regeln.weitere'] = 'frei';
		const body = text(resolve(compiled, s).body);
		expect(body).toContain('- Weitere Tools dürfen frei genutzt werden.\n  - Wir dokumentieren');
		expect(body).not.toContain('Die Prüfung wird dokumentiert.');
	});

	it('equals conditions on variables and inputs', () => {
		const s = defaultState(compiled.config, TODAY);
		expect(text(resolve(compiled, s).body)).not.toContain('binäre Form');
		expect(text(resolve(compiled, s).body)).not.toContain('Monatliche');
		s.variables.genderStyle = 'binary';
		s.inputs['bildung.schulung.haeufigkeit'] = 'monatlich';
		const body = text(resolve(compiled, s).body);
		expect(body).toContain('Wir verwenden die binäre Form.');
		expect(body).toContain('Wir schulen alle monatlich.');
		expect(body).toContain('Monatliche Schulungen sind Pflicht.');
	});

	it('list blocks: lead item with nested entries, or flattened without lead; custom entries last', () => {
		const doc = resolve(compiled, settings('everything-on'));
		const body = text(doc.body);
		expect(body).toContain(
			[
				'- Ohne AVV teilen wir keine personenbezogenen Daten. Dazu gehören z. B.:',
				'  - Namen und Adressen',
				'  - E-Mail-Adressen',
				'  - Fotos',
				'  - Mitgliedsnummern'
			].join('\n')
		);
		expect(body).toContain('- Besonders schützen wir:\n  - Gesundheitsdaten');
		expect(srcs(doc)).toEqual(
			expect.arrayContaining([
				'datenschutz.avv',
				'datenschutz.beispiele.namen',
				'datenschutz.beispiele',
				'datenschutz.kategorien.gesundheit'
			])
		);
		// list with nothing selected renders nothing
		expect(text(resolve(compiled, settings('all-defaults')).body)).not.toContain(
			'Besonders schützen'
		);
	});

	it('anyOf join: inline joins selected variants into one item', () => {
		const s = defaultState(compiled.config, TODAY);
		s.selections['regeln.kanal'] = ['print', 'web'];
		const doc = resolve(compiled, s);
		expect(text(doc.body)).toContain(
			'- Wir nutzen KI auf der Website. Wir nutzen KI für Druckwerke.\n  - Druckwerke werden gekennzeichnet.'
		);
		expect(srcs(doc)).toContain('regeln.kanal');
		expect(srcs(doc)).toContain('regeln.print-hinweis');
	});

	it('paragraphs layout: blocks become paragraphs with src, children as list', () => {
		const doc = resolve(compiled, settings('everything-on'));
		const start = doc.body.findIndex((b) => b.t === 'heading' && b.id === 'bildung');
		const bildung = doc.body.slice(start);
		expect(text(bildung)).toBe(
			[
				'## Bildung',
				'Wir bilden uns weiter.',
				'- erster Punkt',
				'- zweiter Punkt',
				'Wir schulen alle monatlich.',
				'Schulungen finden in Präsenz statt.',
				'Sie dauern einen Tag.',
				'Thema Recht.',
				'Thema Technik.',
				'- Weitere Themen sind möglich.',
				'Wir verwenden die binäre Form.',
				'Monatliche Schulungen sind Pflicht.',
				'Material:',
				'- Folien',
				'- Videos'
			].join('\n')
		);
		expect(bildung.filter((b) => b.t === 'p').map((b) => (b as { src?: string }).src)).toEqual([
			'bildung#intro',
			'bildung.schulung',
			'bildung.format.praesenz',
			'bildung.format.praesenz',
			'bildung.themen.recht',
			'bildung.themen.technik',
			'bildung.binaer-hinweis',
			'bildung.monatlich',
			'bildung.material'
		]);
	});

	it('renders variables, version and dates', () => {
		const doc = resolve(compiled, settings('everything-on'));
		expect(text(doc.body)).toContain('Diese Leitlinie gilt für Alles **an** e.V. in Süd.');
		expect(text(doc.body)).toContain('*Umsicht:* Stand 31.12.2026.'.replace(/\*/g, ''));
		expect(doc.frame.dateDisplay).toBe('31.12.2026');
		expect(doc.frame.responsibleRole).toBe('KI-Beauftragte');
	});

	it('reports conflicts once and anyOf min/max', () => {
		const doc = resolve(compiled, settings('everything-on'));
		expect(doc.issues.filter((i) => i.kind !== 'gap')).toEqual([
			{
				kind: 'minmax',
				ref: 'regeln.optionen',
				min: 1,
				max: 2,
				count: 3,
				src: { step: 'regeln', ref: 'regeln.optionen' }
			},
			{
				kind: 'conflict',
				a: 'datenschutz.allgemein',
				b: 'datenschutz.avv',
				message: 'Widerspricht der AVV-Regel.',
				src: { step: 'datenschutz', ref: 'datenschutz.allgemein' }
			}
		]);
		const off = resolve(compiled, settings('all-off'));
		expect(off.issues.filter((i) => i.kind === 'minmax')).toEqual([
			{
				kind: 'minmax',
				ref: 'regeln.optionen',
				min: 1,
				max: 2,
				count: 0,
				src: { step: 'regeln', ref: 'regeln.optionen' }
			}
		]);
		expect(off.issues.filter((i) => i.kind === 'conflict')).toEqual([]);
	});

	it('reports a symmetric conflict pair once, without message', () => {
		const c = mini([
			{
				id: 's',
				title: 'S',
				blocks: [
					{ id: 'a', type: 'toggle', default: true, text: 'A', conflictsWith: ['s.b'] },
					{ id: 'b', type: 'toggle', default: true, text: 'B', conflictsWith: ['s.a'] }
				]
			}
		]);
		const doc = resolve(c, defaultState(c.config, TODAY));
		expect(doc.issues).toEqual([
			{ kind: 'conflict', a: 's.a', b: 's.b', src: { step: 's', ref: 's.a' } }
		]);
		expect(doc.frame.language).toBe('de-AT');
	});

	it('gap src for inputs and appends; missing selection keys fall back to defaults', () => {
		const s = defaultState(compiled.config, TODAY);
		s.selections = {};
		s.inputs = {};
		s.selections['regeln.optionen'] = ['link'];
		const doc = resolve(compiled, s);
		expect(doc.issues).toContainEqual({
			kind: 'gap',
			label: 'Link zur Tool-Liste',
			src: { step: 'regeln', ref: 'regeln.optionen.link', field: 'url' }
		});
		// input default from config used when the state has no value
		expect(text(doc.body)).toContain('Neue Tools prüfen wir einmal pro Jahr.');
		expect(text(doc.body)).toContain('Zweck: Wir arbeiten');
	});

	it('handles oneOf without valid selection and unknown refs', () => {
		const c = mini([
			{
				id: 's',
				title: 'S',
				blocks: [
					{
						id: 'o',
						type: 'oneOf',
						variants: [{ id: 'v', text: 'V' }],
						children: [{ id: 'k', type: 'fixed', reason: 'legal', text: 'K' }]
					},
					{ id: 'u', type: 'toggle', default: true, text: 'U', when: { selected: 'x.y.z' } },
					{ id: 'w', type: 'toggle', default: true, text: 'W', when: { selected: 's.o.v' } },
					{ id: 'f', type: 'toggle', default: true, text: 'F', when: { selected: 's.w.v' } }
				]
			}
		]);
		const s = defaultState(c.config, TODAY);
		expect(text(resolve(c, s).body)).toBe('## S\n- V\n  - K\n- W');
		s.selections['s.o'] = 'nope';
		expect(text(resolve(c, s).body)).toBe('## S\n- K');
	});

	it('throws on a condition cycle at resolve time and finds it statically', () => {
		const c = mini([
			{
				id: 's',
				title: 'S',
				blocks: [
					{ id: 'a', type: 'toggle', default: true, text: 'A', when: { selected: 's.b' } },
					{ id: 'b', type: 'toggle', default: true, text: 'B', when: { selected: 's.a' } }
				]
			}
		]);
		expect(() => resolve(c, defaultState(c.config, TODAY))).toThrow(/Zyklische Bedingung/);
		expect(findConditionCycle(c.config)).toEqual(['s.a', 's.b', 's.a']);
		const child = mini([
			{
				id: 's',
				title: 'S',
				blocks: [
					{
						id: 'p',
						type: 'oneOf',
						when: { selected: 's.k' },
						variants: [
							{
								id: 'v',
								text: 'V',
								children: [{ id: 'k', type: 'fixed', reason: 'legal', text: 'K' }]
							}
						]
					}
				]
			}
		]);
		expect(findConditionCycle(child.config)).toEqual(['s.p', 's.k', 's.p']);
		expect(findConditionCycle(compiled.config)).toBeNull();
	});

	it('is deterministic and does not mutate state', () => {
		const s = settings('everything-on');
		const before = JSON.stringify(s);
		expect(resolve(compiled, s)).toEqual(resolve(compiled, s));
		expect(JSON.stringify(s)).toBe(before);
	});
});

describe('resolve frame and variable edge cases', () => {
	it('flattens multi-block frame texts, unknown and date variables', () => {
		const c = mini(
			[
				{
					id: 's',
					title: 'S',
					blocks: [{ id: 'a', type: 'fixed', reason: 'legal', text: 'A {{stichtag}} {{other}}' }]
				}
			],
			[{ id: 'stichtag', label: 'Stichtag', type: 'date' }],
			{ disclaimer: 'Erster Absatz.\n\nZweiter {{version}}.\n\n- Punkt' }
		);
		const s = defaultState(c.config, TODAY);
		const doc = resolve(c, s);
		expect(doc.frame.disclaimer).toEqual([{ t: 'text', v: 'Erster Absatz. Zweiter 0.0.1. Punkt' }]);
		expect(text(doc.body)).toBe('## S\n- A [Stichtag] [other]');
		expect(doc.issues.map((i) => i.src.ref)).toEqual(['stichtag', 'other']);
		(s.variables as Record<string, string>).stichtag = '2026-03-01';
		(s.variables as Record<string, string>).other = 'x';
		expect(text(resolve(c, s).body)).toBe('## S\n- A 01.03.2026 x');
	});
});

describe('formatDate', () => {
	it('formats ISO dates and passes through others', () => {
		expect(formatDate('2026-01-05')).toBe('05.01.2026');
		expect(formatDate('')).toBe('');
		expect(formatDate('kaputt')).toBe('kaputt');
	});
});
