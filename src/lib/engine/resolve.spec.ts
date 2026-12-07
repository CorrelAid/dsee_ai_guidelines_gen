import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { ContentConfigSchema, FieldSchema, type ContentConfig } from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';
import type { DocBlock, DocInline, DocModel } from '#lib/model.ts';
import { compileContent, type CompiledContent } from './compile.ts';
import { defaultState, migrateState } from './state.ts';
import { findConditionCycle, formatDate, resolve } from './resolve.ts';
import { conditionReason, createSelection } from './activity.ts';
import { joinLines, toInput } from './placeholders.ts';

const FIX = resolvePath(import.meta.dirname, '../../../tests/fixtures');
const TODAY = '2026-11-17';

function loadFixture(name: string): CompiledContent {
	const raw = parse(readFileSync(`${FIX}/content/${name}.yaml`, 'utf8'));
	return compileContent(ContentConfigSchema.parse(raw) as ContentConfig);
}
const compiled = loadFixture('engine-basic');
const settings = (name: string): AppState =>
	migrateState(JSON.parse(readFileSync(`${FIX}/settings/${name}.json`, 'utf8')), compiled.config)
		.state;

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
			const doc = resolve(compiled, settings(name), TODAY);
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

	it('omits empty headings', () => {
		const doc = resolve(compiled, settings('all-defaults'));
		const ids = srcs(doc).filter((s) => s.startsWith('#'));
		expect(ids).not.toContain('#regeln/leer');
		const off = resolve(compiled, settings('all-off'));
		expect(srcs(off).filter((s) => s.startsWith('#'))).toEqual([
			'#praeambel',
			'#regeln',
			'#regeln/tools',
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

	it('keeps user input literal: no Markdown or placeholder parsing', () => {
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
		s.appends['praeambel.pflicht'] = '[Name der Organisation]';
		expect(text(resolve(compiled, s).body)).toContain('Namen, [Name der Organisation].');
		// whitespace-only custom entries are skipped
		expect(json).not.toContain('"v":"   "');
	});

	it('collapses a double period after an abbreviation, keeps ellipses', () => {
		const s = settings('all-defaults');
		// fixture intro: 'Diese Leitlinie gilt für [Name der Organisation] in [Region].'
		s.variables.region = 'Hamburg u.a.';
		expect(text(resolve(compiled, s).body)).toContain('in Hamburg u.a.');
		expect(text(resolve(compiled, s).body)).not.toContain('u.a..');
		s.variables.region = 'Hamburg...';
		expect(text(resolve(compiled, s).body)).toContain('in Hamburg....');
	});

	it('applies gender styles', () => {
		const t = (style: AppState['variables']['genderStyle']) => {
			const s = defaultState(compiled.config);
			s.variables.genderStyle = style;
			return text(resolve(compiled, s).body);
		};
		expect(t('star')).toContain('mit Partner*innen zusammen');
		expect(t('colon')).toContain('mit Partner:innen zusammen');
		expect(t('binary')).toContain('mit Partnerinnen und Partnern zusammen');
	});

	it('cascades: inactive blocks are not selected for dependent conditions', () => {
		const s = defaultState(compiled.config);
		expect(text(resolve(compiled, s).body)).toContain('Die Prüfung wird dokumentiert.');
		s.selections['regeln.optionen'] = ['nur-liste'];
		const body = text(resolve(compiled, s).body);
		// weitere (hiddenIf nur-liste) off → pruefung (onlyIf weitere) off → pruefung-detail off
		expect(body).not.toContain('Weitere Tools');
		expect(body).not.toContain('Neue Tools prüfen');
		expect(body).not.toContain('Die Prüfung wird dokumentiert.');
		expect(body).toContain('Erlaubt ist nur die Nutzung dieser Tools [Zweck].');
	});

	it('option children are active only while the option is selected', () => {
		const s = defaultState(compiled.config);
		expect(text(resolve(compiled, s).body)).not.toContain('dokumentieren die Nutzung');
		s.selections['regeln.weitere'] = 'frei';
		const body = text(resolve(compiled, s).body);
		expect(body).toContain('- Weitere Tools dürfen frei genutzt werden.\n  - Wir dokumentieren');
		// hiddenIf: regeln.weitere.frei
		expect(body).not.toContain('Die Prüfung wird dokumentiert.');
	});

	it('JSON Logic `when` on variables and options', () => {
		const s = defaultState(compiled.config);
		expect(text(resolve(compiled, s).body)).not.toContain('binäre Form');
		expect(text(resolve(compiled, s).body)).not.toContain('Regionale');
		s.variables.genderStyle = 'binary';
		s.variables.region = 'Nord';
		let body = text(resolve(compiled, s).body);
		expect(body).toContain('Wir verwenden die binäre Form.');
		expect(body).toContain('Regionale Schulungen sind Pflicht.');
		s.variables.region = '';
		s.selections['bildung.themen'] = ['technik'];
		body = text(resolve(compiled, s).body);
		expect(body).toContain('Regionale Schulungen sind Pflicht.');
		s.selections['bildung.format'] = 'online';
		expect(text(resolve(compiled, s).body)).not.toContain('Regionale');
	});

	it('choice blocks: lead item with nested options, or flat options; own entries last', () => {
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
		// lead text with nothing selected renders nothing
		expect(text(resolve(compiled, settings('all-defaults')).body)).not.toContain(
			'Besonders schützen'
		);
	});

	it('choose many: one item per option (config order), option children nested, block children after', () => {
		const s = defaultState(compiled.config);
		s.selections['regeln.kanal'] = ['print', 'web'];
		s.selections['bildung.themen'] = ['technik', 'recht'];
		const doc = resolve(compiled, s);
		const body = text(doc.body);
		expect(body).toContain(
			'- Wir nutzen KI auf der Website.\n- Wir nutzen KI für Druckwerke.\n  - Druckwerke werden gekennzeichnet.'
		);
		expect(body).toContain('- Thema Recht.\n- Thema Technik.\n- Weitere Themen sind möglich.');
		expect(srcs(doc)).toContain('regeln.kanal.print');
		expect(srcs(doc)).toContain('regeln.print-hinweis');
	});

	describe('preview marker (#83)', () => {
		const markers = (doc: DocModel) => {
			const out: { src?: string; excluded: string; before?: string }[] = [];
			const walk = (bs: DocBlock[]) => {
				for (const b of bs)
					if (b.t === 'ul')
						b.items.forEach((it, i) => {
							if (it.excluded !== undefined)
								out.push({ src: it.src, excluded: it.excluded, before: b.items[i - 1]?.src });
							walk(it.c);
						});
			};
			walk(doc.body);
			return out;
		};

		it('adds nothing without a marker, or when the block is included', () => {
			const s = defaultState(compiled.config);
			const plain = resolve(compiled, s, TODAY);
			expect(markers(plain)).toEqual([]);
			expect(resolve(compiled, s, TODAY, { marker: 'praeambel.zweck' })).toEqual(plain);
		});

		it('switched off: marker in its place, everything else unchanged', () => {
			const s = defaultState(compiled.config);
			const doc = resolve(compiled, s, TODAY, { marker: 'praeambel.umsicht' });
			expect(markers(doc)).toEqual([
				{ src: 'praeambel.umsicht', excluded: 'Umsicht', before: 'praeambel.zweck' }
			]);
			const strip = (d: DocModel) => text(d.body);
			expect(strip(doc).replace(/\n- $/m, '')).toBe(
				strip(resolve(compiled, s, TODAY)).replace(/\n- $/m, '')
			);
		});

		it('condition false or parent option not chosen: marker where it would be', () => {
			const s = defaultState(compiled.config);
			s.selections['regeln.optionen'] = ['nur-liste'];
			// weitere is hidden → its position after optionen
			expect(markers(resolve(compiled, s, TODAY, { marker: 'regeln.weitere' }))).toEqual([
				{ src: 'regeln.weitere', excluded: 'Weitere Tools', before: 'regeln.optionen.nur-liste' }
			]);
			// child of option „frei“ (not chosen) of a hidden block: marked at the outermost gap
			expect(
				markers(resolve(compiled, s, TODAY, { marker: 'regeln.frei-doku' })).map((m) => m.src)
			).toEqual(['regeln.frei-doku']);
			const t = defaultState(compiled.config);
			const doc = resolve(compiled, t, TODAY, { marker: 'regeln.frei-doku' });
			expect(markers(doc)).toEqual([
				{ src: 'regeln.frei-doku', excluded: 'Doku', before: 'regeln.weitere.impressum' }
			]);
		});

		it('choice with nothing chosen is marked itself; exports never see a marker', () => {
			const s = defaultState(compiled.config);
			s.selections['regeln.optionen'] = [];
			const doc = resolve(compiled, s, TODAY, { marker: 'regeln.optionen' });
			expect(markers(doc).map((m) => m.src)).toEqual(['regeln.optionen']);
			expect(markers(resolve(compiled, s, TODAY))).toEqual([]);
		});
	});

	it('multi-paragraph option text stays inside one list item', () => {
		const body = text(resolve(compiled, settings('everything-on')).body);
		expect(body).toContain('- Schulungen finden in Präsenz statt.\n  Sie dauern einen Tag.');
	});

	it('renders variables, version and dates', () => {
		const doc = resolve(compiled, settings('everything-on'));
		expect(text(doc.body)).toContain('Diese Leitlinie gilt für Alles **an** e.V. in Süd.');
		expect(text(doc.body)).toContain('*Umsicht:* Stand 31.12.2026.'.replace(/\*/g, ''));
		expect(doc.frame.dateDisplay).toBe('31.12.2026');
		expect(doc.frame.responsibleRole).toBe('KI-Beauftragte');
	});

	it('reports conflicts once, without message (the UI builds it from the labels)', () => {
		const doc = resolve(compiled, settings('everything-on'));
		expect(doc.issues.filter((i) => i.kind !== 'gap')).toEqual([
			{
				kind: 'conflict',
				a: 'datenschutz.allgemein',
				b: 'datenschutz.avv',
				src: { step: 'datenschutz', ref: 'datenschutz.allgemein' }
			}
		]);
		const off = resolve(compiled, settings('all-off'));
		expect(off.issues.filter((i) => i.kind !== 'gap')).toEqual([]);
	});

	it('reports a symmetric conflict pair once', () => {
		const c = mini([
			{
				id: 's',
				title: 'S',
				blocks: [
					{ id: 'a', label: 'A', text: 'A', conflictsWith: ['s.b'] },
					{ id: 'b', label: 'B', text: 'B', conflictsWith: ['s.a'] }
				]
			}
		]);
		const doc = resolve(c, defaultState(c.config));
		expect(doc.issues).toEqual([
			{ kind: 'conflict', a: 's.a', b: 's.b', src: { step: 's', ref: 's.a' } }
		]);
		expect(doc.frame.language).toBe('de-AT');
	});

	it('gap src for inputs; missing selection keys fall back to defaults', () => {
		const s = defaultState(compiled.config);
		s.selections = {};
		s.inputs = {};
		s.selections['regeln.optionen'] = ['link'];
		const doc = resolve(compiled, s);
		expect(doc.issues).toContainEqual({
			kind: 'gap',
			label: 'URL',
			src: { step: 'regeln', ref: 'regeln.optionen.link', field: 'url' }
		});
		// input default from config used when the state has no value
		expect(text(doc.body)).toContain('Neue Tools prüfen wir einmal pro Jahr.');
		expect(text(doc.body)).toContain('Zweck: Wir arbeiten');
	});

	it('handles choose: one without valid selection and refs to inactive blocks', () => {
		const c = mini([
			{
				id: 's',
				title: 'S',
				blocks: [
					{
						id: 'o',
						label: 'O',
						choose: 'one',
						options: [{ id: 'v', text: 'V' }],
						children: [{ id: 'k', label: 'K', required: 'legal', text: 'K' }]
					},
					{ id: 'w', label: 'W', text: 'W', onlyIf: 's.o.v' },
					{ id: 'f', label: 'F', text: 'F', default: false },
					{ id: 'g', label: 'G', text: 'G', onlyIf: 's.f' }
				]
			}
		]);
		const s = defaultState(c.config);
		expect(text(resolve(c, s).body)).toBe('## S\n- V\n- K\n- W');
		s.selections['s.o'] = 'nope';
		expect(text(resolve(c, s).body)).toBe('## S\n- K');
		s.selections['s.f'] = true;
		expect(text(resolve(c, s).body)).toBe('## S\n- K\n- F\n- G');
	});

	it('throws on a condition cycle at resolve time and finds it statically', () => {
		const c = mini([
			{
				id: 's',
				title: 'S',
				blocks: [
					{ id: 'a', label: 'A', text: 'A', onlyIf: 's.b' },
					{ id: 'b', label: 'B', text: 'B', when: { var: 's.a' } }
				]
			}
		]);
		expect(() => resolve(c, defaultState(c.config))).toThrow(/Zyklische Bedingung/);
		expect(findConditionCycle(c.config)).toEqual(['s.a', 's.b', 's.a']);
		const child = mini([
			{
				id: 's',
				title: 'S',
				blocks: [
					{
						id: 'p',
						label: 'P',
						choose: 'one',
						onlyIf: 's.k',
						options: [
							{
								id: 'v',
								text: 'V',
								children: [{ id: 'k', label: 'K', required: 'legal', text: 'K' }]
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

describe('conditionReason', () => {
	it('explains hiddenIf, onlyIf and full `when` conditions', () => {
		const s = defaultState(compiled.config);
		s.selections['regeln.optionen'] = ['nur-liste'];
		const sel = createSelection(compiled, s);
		expect(conditionReason(compiled, sel, 'regeln.weitere')).toBe(
			'Nicht relevant, weil „Nur Liste“ gewählt ist.'
		);
		expect(conditionReason(compiled, sel, 'regeln.pruefung')).toBe(
			'Nur relevant, wenn „Weitere Tools“ gewählt ist.'
		);
		expect(conditionReason(compiled, sel, 'bildung.binaer-hinweis')).toBe(
			'Bei der aktuellen Auswahl nicht relevant.'
		);
		expect(conditionReason(compiled, sel, 'praeambel.zweck')).toBe('');
	});
});

describe('resolve frame and variable edge cases', () => {
	it('flattens multi-block frame texts, date variables and unfilled inputs', () => {
		const c = mini(
			[
				{
					id: 's',
					title: 'S',
					blocks: [{ id: 'a', label: 'A', required: 'legal', text: 'A [Stichtag] [Anderes]' }]
				}
			],
			[{ id: 'stichtag', label: 'Stichtag', type: 'date', placeholder: 'Stichtag' }],
			{ disclaimer: 'Erster Absatz.\n\nZweiter [Version].\n\n- Punkt' }
		);
		const s = defaultState(c.config);
		const doc = resolve(c, s);
		expect(doc.frame.disclaimer).toEqual([{ t: 'text', v: 'Erster Absatz. Zweiter 0.0.1. Punkt' }]);
		expect(text(doc.body)).toBe('## S\n- A [Stichtag] [Anderes]');
		expect(doc.issues.map((i) => i.src)).toEqual([
			{ step: 'setup', ref: 'stichtag', field: 'stichtag' },
			{ step: 's', ref: 's.a', field: 'anderes' }
		]);
		(s.variables as Record<string, string>).stichtag = '2026-03-01';
		s.inputs['s.a.anderes'] = 'x';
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

describe('list fields (one entry per line)', () => {
	it('joinLines: trims, drops empty lines, joins with ", "', () => {
		expect(joinLines('Tool A\nTool B')).toBe('Tool A, Tool B');
		expect(joinLines('  Tool A  \r\n\n   \nTool B\n')).toBe('Tool A, Tool B');
		// commas inside a line stay; a separator typed at the line end isn't doubled
		expect(joinLines('Tool A (Texte, Bilder),\nTool B;\nTool C')).toBe(
			'Tool A (Texte, Bilder), Tool B, Tool C'
		);
		expect(joinLines('Tool A, Tool B')).toBe('Tool A, Tool B');
		expect(joinLines(' \n \n')).toBe('');
	});

	it('schema: `list` as shorthand and as type', () => {
		expect(FieldSchema.parse('list')).toBe('list');
		expect(toInput('Tools', 'list')).toEqual({ type: 'list', label: 'Tools' });
		expect(toInput('Tools', FieldSchema.parse({ type: 'list', example: 'A\nB' }))).toEqual({
			type: 'list',
			label: 'Tools',
			example: 'A\nB'
		});
		expect(FieldSchema.safeParse({ type: 'liste' }).success).toBe(false);
	});

	it('renders lines comma-separated; long fields keep the raw value; blank is a gap', () => {
		const c = mini([
			{
				id: 's',
				title: 'S',
				blocks: [
					{
						id: 'a',
						label: 'A',
						required: 'legal',
						text: 'Geprüft: [Tools]. Sonst: [Notiz]',
						fields: { Tools: 'list', Notiz: 'long' }
					}
				]
			}
		]);
		const s = defaultState(c.config);
		s.inputs['s.a.tools'] = 'Tool A\n\nTool B\n';
		s.inputs['s.a.notiz'] = 'x\ny';
		expect(text(resolve(c, s).body)).toBe('## S\n- Geprüft: Tool A, Tool B. Sonst: x\ny');
		s.inputs['s.a.tools'] = 'Nur eins';
		expect(text(resolve(c, s).body)).toContain('Geprüft: Nur eins.');
		s.inputs['s.a.tools'] = ' \n\n ';
		const doc = resolve(c, s);
		expect(text(doc.body)).toContain('Geprüft: [Tools].');
		expect(doc.issues.map((i) => i.src)).toContainEqual({ step: 's', ref: 's.a', field: 'tools' });
	});
});
