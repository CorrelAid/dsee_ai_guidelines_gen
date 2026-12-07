import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { ContentConfigSchema, type Block, type ContentConfig } from '#lib/schema/content.ts';
import { AppStateSchema } from '#lib/schema/state.ts';
import {
	defaultSelection,
	defaultState,
	indexConfig,
	isIsoDate,
	migrateState,
	resetSection
} from './state.ts';

const FIX = resolvePath(import.meta.dirname, '../../../tests/fixtures');
const config = ContentConfigSchema.parse(
	parse(readFileSync(`${FIX}/content/engine-basic.yaml`, 'utf8'))
) as ContentConfig;
const settings = (name: string): unknown =>
	JSON.parse(readFileSync(`${FIX}/settings/${name}.json`, 'utf8'));
const TODAY = '2026-11-17';

describe('defaultState', () => {
	const s = defaultState(config, TODAY);
	it('is a valid AppState with frame defaults', () => {
		expect(AppStateSchema.safeParse(s).success).toBe(true);
		expect(s.configId).toBe('engine-test');
		expect(s.configVersion).toBe('1.2.0');
		expect(s.variables).toEqual({
			orgName: '',
			responsibleRole: '',
			genderStyle: 'star',
			date: TODAY,
			region: ''
		});
		expect(s.options.footerNote).toBe(true);
		expect(s.branding).toEqual({ primary: null, logo: null });
		expect(s.customItems).toEqual({});
		expect(s.appends).toEqual({});
		expect(s.notes).toEqual({});
	});
	it('fills selection defaults for every block type incl. children, never for fixed', () => {
		expect(s.selections).toMatchObject({
			'praeambel.zweck': true,
			'praeambel.umsicht': false,
			'regeln.optionen': ['empfohlen'],
			'regeln.weitere': 'impressum',
			'regeln.frei-doku': true,
			'regeln.kanal': ['web', 'social'],
			'datenschutz.beispiele': ['namen', 'email'],
			'datenschutz.kategorien': [],
			'bildung.format': 'praesenz'
		});
		expect(s.selections).not.toHaveProperty('praeambel.pflicht');
		expect(s.selections).not.toHaveProperty('regeln.print-hinweis');
	});
	it('fills input defaults only where the config has one', () => {
		expect(s.inputs).toEqual({ 'regeln.pruefung.rhythmus': 'einmal pro Jahr' });
	});
	it('falls back when the config lacks the built-in variables', () => {
		const bare = { ...config, variables: [] };
		expect(defaultState(bare, TODAY).variables).toEqual({
			orgName: '',
			responsibleRole: '',
			genderStyle: 'star',
			date: TODAY
		});
	});
});

describe('defaultSelection', () => {
	const opts = [
		{ id: 'v1', text: '' },
		{ id: 'v2', text: '' }
	];
	it('handles missing defaults', () => {
		const b = (x: object) => ({ id: 'x', label: 'X', ...x }) as Block;
		expect(defaultSelection(b({ text: 't' }))).toBe(true);
		expect(defaultSelection(b({ text: 't', default: false }))).toBe(false);
		expect(defaultSelection(b({ text: 't', required: 'legal' }))).toBeUndefined();
		expect(defaultSelection(b({ choose: 'one', options: opts }))).toBe('v1');
		expect(defaultSelection(b({ choose: 'one', options: opts, default: 'v2' }))).toBe('v2');
		expect(defaultSelection(b({ choose: 'many', options: opts }))).toEqual([]);
		expect(defaultSelection(b({ choose: 'many', options: opts, default: ['v2'] }))).toEqual(['v2']);
	});
});

describe('indexConfig', () => {
	it('indexes nested blocks with their parents and all input paths', () => {
		const idx = indexConfig(config);
		expect(idx).toBe(indexConfig(config));
		expect(idx.blocks.get('regeln.frei-doku')).toMatchObject({
			parentBlock: 'regeln.weitere',
			parentOption: 'frei',
			sectionId: 'regeln'
		});
		expect(idx.blocks.get('datenschutz.beispiele')).toMatchObject({
			parentBlock: 'datenschutz.avv',
			parentOption: null
		});
		expect([...idx.inputs.keys()]).toEqual([
			'regeln.optionen.nur-liste.zweck',
			'regeln.optionen.link.url',
			'regeln.pruefung.rhythmus',
			'bildung.schulung.haeufigkeit'
		]);
		expect(idx.inputs.get('regeln.optionen.nur-liste.zweck')).toEqual({
			type: 'select',
			label: 'Zweck',
			options: ['für den dienstlichen Gebrauch', 'für das Ehrenamt']
		});
		expect(idx.inputs.get('regeln.pruefung.rhythmus')).toEqual({
			type: 'text',
			label: 'Rhythmus',
			default: 'einmal pro Jahr'
		});
		expect([...idx.appends]).toEqual([['praeambel.pflicht', 'Weitere Daten']]);
		expect(idx.options.get('regeln.weitere.frei')?.block.ref).toBe('regeln.weitere');
	});
});

describe('isIsoDate', () => {
	it('accepts real dates only', () => {
		expect(isIsoDate('2024-02-29')).toBe(true);
		expect(isIsoDate('2025-02-29')).toBe(false);
		expect(isIsoDate('17.11.2026')).toBe(false);
	});
});

describe('migrateState', () => {
	it('keeps a current, complete state unchanged without notices', () => {
		const s = defaultState(config, TODAY);
		const r = migrateState(JSON.parse(JSON.stringify(s)), config, '2000-01-01');
		expect(r).toEqual({ state: s, notices: [], outdated: false });
	});
	it('fills missing keys from defaults', () => {
		const r = migrateState({ configId: 'engine-test', configVersion: '1.2.0' }, config, TODAY);
		expect(r.state).toEqual(defaultState(config, TODAY));
		expect(r.notices).toEqual([]);
	});
	it('throws for non-objects and other configs', () => {
		expect(() => migrateState(null, config, TODAY)).toThrow();
		expect(() => migrateState([], config, TODAY)).toThrow();
		expect(() => migrateState('x', config, TODAY)).toThrow();
		expect(() => migrateState({ configId: 'other' }, config, TODAY)).toThrow(/other/);
	});
	it('migrates an old settings file: renames, drops unknown, resets invalid values', () => {
		const r = migrateState(settings('old-version'), config, TODAY);
		expect(r.outdated).toBe(true);
		expect(AppStateSchema.safeParse(r.state).success).toBe(true);
		const s = r.state;
		expect(s.configVersion).toBe('1.2.0');
		expect(s.variables).toEqual({
			orgName: 'Altverein',
			responsibleRole: 'Vorstand',
			genderStyle: 'star',
			date: TODAY,
			region: ''
		});
		expect(s.selections['praeambel.umsicht']).toBe(true);
		expect(s.selections).not.toHaveProperty('praeambel.vorsicht');
		expect(s.selections['praeambel.zweck']).toBe(true);
		expect(s.selections['regeln.optionen']).toEqual(['empfohlen', 'nur-liste']);
		expect(s.selections['regeln.weitere']).toBe('erlaubnis');
		expect(s.selections).not.toHaveProperty('regeln.liste');
		expect(s.selections).not.toHaveProperty('weg.block');
		expect(s.inputs).toEqual({
			'regeln.optionen.nur-liste.zweck': 'für das Ehrenamt',
			'regeln.pruefung.rhythmus': 'einmal pro Jahr'
		});
		expect(s.customItems).toEqual({ 'datenschutz.beispiele': ['Vereinsakten'] });
		expect(s.appends).toEqual({ 'praeambel.pflicht': ', Spendenquittungen' });
		expect(s.options.footerNote).toBe(true);
		expect(s.branding.logo).toBeNull();
		expect(r.notices).toMatchSnapshot();
		expect(r.notices[0]).toMatch(/Version 1\.0\.0.*1\.2\.0/);
	});
	it('reads settings files from before section notes existed', () => {
		const old = settings('old-version') as Record<string, unknown>;
		expect(old).not.toHaveProperty('notes');
		const r = migrateState(old, config, TODAY);
		expect(r.state.notes).toEqual({});
		expect(r.notices.join(' ')).not.toMatch(/notes|Notiz/);
	});
	it('keeps section notes and drops those of unknown sections or with wrong types', () => {
		const r = migrateState(
			{
				configId: 'engine-test',
				configVersion: '1.2.0',
				notes: {
					praeambel: 'Video-Deepfakes gar nicht,\nBilder schon: Kennzeichnung.',
					regeln: '',
					bildung: 3,
					weg: 'alter Abschnitt'
				}
			},
			config,
			TODAY
		);
		expect(r.state.notes).toEqual({
			praeambel: 'Video-Deepfakes gar nicht,\nBilder schon: Kennzeichnung.'
		});
		expect(r.notices).toEqual([
			'Ungültiger Wert für „notes.bildung“ wurde auf den Standard zurückgesetzt.',
			'Den Abschnitt „weg“ gibt es nicht mehr; eure Notizen dazu wurden entfernt.'
		]);
		const bad = migrateState(
			{ configId: 'engine-test', configVersion: '1.2.0', notes: ['x'] },
			config,
			TODAY
		);
		expect(bad.state.notes).toEqual({});
		expect(bad.notices[0]).toMatch(/„notes“ hatte ein ungültiges Format/);
	});
	it('round-trips notes through a settings file', () => {
		const s = { ...defaultState(config, TODAY), notes: { regeln: 'klären' } };
		const r = migrateState(JSON.parse(JSON.stringify(s)), config, TODAY);
		expect(r).toEqual({ state: s, notices: [], outdated: false });
	});
	it('reports invalid and newer versions', () => {
		const bad = migrateState({ configId: 'engine-test', configVersion: 'x' }, config, TODAY);
		expect(bad.outdated).toBe(true);
		expect(bad.notices[0]).toMatch(/ungültig/);
		const newer = migrateState({ configId: 'engine-test', configVersion: '2.0.0' }, config, TODAY);
		expect(newer.outdated).toBe(false);
		expect(newer.notices[0]).toMatch(/neueren Version/);
	});
	it('resets wrongly typed sections and values', () => {
		const r = migrateState(
			{
				configId: 'engine-test',
				configVersion: '1.2.0',
				variables: 'x',
				selections: [],
				inputs: { 'regeln.optionen.nur-liste.zweck': 'nicht in options' },
				customItems: { 'datenschutz.beispiele': 'x' },
				appends: { 'praeambel.pflicht': 5 },
				options: null,
				branding: 'x'
			},
			config,
			TODAY
		);
		expect(r.state).toEqual(defaultState(config, TODAY));
		expect(r.notices).toHaveLength(7);
	});
	it('validates every selection type and other variables', () => {
		const r = migrateState(
			{
				configId: 'engine-test',
				configVersion: '1.2.0',
				variables: { genderStyle: 'colon', date: '2026-01-02', region: 7 },
				selections: {
					'regeln.weitere': 'gibts-nicht',
					'regeln.kanal': 'web',
					'datenschutz.beispiele': ['fotos', 'fotos', 'x'],
					'praeambel.zweck': false
				},
				branding: { primary: '#123456', logo: 'data:image/png;base64,AAAA' }
			},
			config,
			TODAY
		);
		expect(r.state.variables).toMatchObject({
			genderStyle: 'colon',
			date: '2026-01-02',
			region: ''
		});
		expect(r.state.selections).toMatchObject({
			'regeln.weitere': 'impressum',
			'regeln.kanal': ['web', 'social'],
			'datenschutz.beispiele': ['fotos'],
			'praeambel.zweck': false
		});
		expect(r.state.branding).toEqual({ primary: '#123456', logo: 'data:image/png;base64,AAAA' });
		expect(r.notices).toEqual([
			'Ungültiger Wert für „region“ wurde auf den Standard zurückgesetzt.',
			'Ungültiger Wert für „regeln.weitere“ wurde auf den Standard zurückgesetzt.',
			'Ungültiger Wert für „regeln.kanal“ wurde auf den Standard zurückgesetzt.',
			'Die Einstellung „datenschutz.beispiele.x“ gibt es nicht mehr und wurde entfernt.'
		]);
	});
	it('rejects radio values outside the options', () => {
		const r = migrateState(
			{ configId: 'engine-test', configVersion: '1.2.0', variables: { genderStyle: 'x' } },
			config,
			TODAY
		);
		expect(r.state.variables.genderStyle).toBe('star');
	});
	it('rejects wrongly typed inputs and branding colours', () => {
		const r = migrateState(
			{
				configId: 'engine-test',
				configVersion: '1.2.0',
				inputs: { 'regeln.pruefung.rhythmus': true },
				branding: { primary: 3, logo: null }
			},
			config,
			TODAY
		);
		expect(r.state).toEqual(defaultState(config, TODAY));
		expect(r.notices).toHaveLength(2);
	});
});

describe('resetSection', () => {
	it('resets only the given section to defaults', () => {
		const start = migrateState(settings('everything-on'), config, TODAY).state;
		const r = resetSection(start, config, 'regeln');
		const d = defaultState(config, TODAY);
		for (const [k, v] of Object.entries(r.selections))
			if (k.startsWith('regeln.')) expect(v).toEqual(d.selections[k]);
			else expect(v).toEqual(start.selections[k]);
		expect(r.inputs).toEqual({
			'regeln.pruefung.rhythmus': 'einmal pro Jahr',
			'bildung.schulung.haeufigkeit': 'monatlich'
		});
		expect(r.customItems).toEqual(start.customItems);
		expect(r.variables).toEqual(start.variables);
		const r2 = resetSection(start, config, 'praeambel');
		expect(r2.appends).toEqual({});
		expect(start.appends).toEqual({ 'praeambel.pflicht': ', Kontodaten' });
	});
	it('keeps the notes of the reset section', () => {
		const start = { ...defaultState(config, TODAY), notes: { regeln: 'offen', praeambel: 'x' } };
		expect(resetSection(start, config, 'regeln').notes).toEqual(start.notes);
	});
});
