import { describe, expect, it } from 'vitest';
import { content } from '#lib/content.ts';
import { defaultState, indexConfig, migrateState } from '#lib/engine/state.ts';
import { isChoice, type ContentConfig } from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';
import { decodeState, encodeState, isShareQuery } from './share.ts';

const TODAY = '2026-12-07';
const config = content.config;
const fresh = () => defaultState(config);
const version = config.meta.version;

/** encode → decode → migrate, as opening the link does */
const roundTrip = (s: AppState, c: ContentConfig = config) =>
	migrateState(decodeState(encodeState(s, c), c), c);

const blocks = [...indexConfig(config).blocks.values()].map((b) => b.block);
const manyBlock = [...indexConfig(config).blocks].find(
	([, b]) => isChoice(b.block) && b.block.choose === 'many'
);
const customBlock = [...indexConfig(config).blocks].find(
	([, b]) => isChoice(b.block) && b.block.allowCustom !== undefined
);
const appendOwner = [...indexConfig(config).appends.keys()][0];

describe('share links', () => {
	it('the defaults are just the version', () => {
		expect(encodeState(fresh(), config)).toBe(`v=${version}`);
	});

	it('lists only the changes, readably', () => {
		const s = fresh();
		s.variables.orgName = 'Testverein Musterstadt e.V.';
		s.selections['praeambel.zweck'] = false;
		s.selections['grundregeln.weitere-tools'] = 'nur-liste';
		s.inputs['grundregeln.liste.im-dokument.gepruefte-tools'] = 'ChatGPT, DeepL (für Texte)';
		expect(encodeState(s, config)).toBe(
			`v=${version}&orgName=Testverein+Musterstadt+e.V.&praeambel.zweck=0` +
				'&grundregeln.weitere-tools=nur-liste' +
				'&grundregeln.liste.im-dokument.gepruefte-tools=ChatGPT,+DeepL+(f%C3%BCr+Texte)'
		);
	});

	it('round-trips every kind of setting, without the logo', () => {
		const s = fresh();
		s.variables.orgName = 'Verein & Co. = 100 % „gut“ + mehr';
		s.variables.responsibleRole = 'Geschäftsführung';
		s.variables.genderStyle = 'colon';
		s.variables.date = '2026-01-31';
		const toggle = blocks.find((b) => !isChoice(b) && !b.required)!;
		const ref = [...indexConfig(config).blocks].find(([, b]) => b.block === toggle)![0];
		s.selections[ref] = !s.selections[ref];
		if (manyBlock) {
			const [mref, info] = manyBlock;
			s.selections[mref] = isChoice(info.block) ? info.block.options.map((o) => o.id) : [];
		}
		if (customBlock) s.customItems[customBlock[0]] = ['Eigener Punkt, mit Komma', 'Zweiter'];
		if (appendOwner) s.appends[appendOwner] = 'Ergänzung mit ~ und [Klammern]';
		s.inputs['grundregeln.liste.extern.link-zur-tool-liste'] = 'https://example.org/tools?a=1&b=2';
		s.options.footerNote = false;
		s.branding = { primary: '#123456', logo: 'data:image/png;base64,AAAA' };

		const r = roundTrip(s);
		expect(r.notices).toEqual([]);
		expect(r.state).toEqual({ ...s, branding: { primary: '#123456', logo: null } });
	});

	it('a choose-many block can be emptied', () => {
		if (!manyBlock) return;
		const s = fresh();
		s.selections[manyBlock[0]] = [];
		if (JSON.stringify(fresh().selections[manyBlock[0]]) === '[]') return; // already the default
		expect(roundTrip(s).state.selections[manyBlock[0]]).toEqual([]);
	});

	it('leaves out a date that follows the day; one set by hand stays set', () => {
		expect(encodeState(fresh(), config)).not.toContain('date=');
		expect(roundTrip(fresh()).state.variables.date).toBe('');
		const s = fresh();
		s.variables.date = TODAY;
		expect(encodeState(s, config)).toContain(`date=${TODAY}`);
		expect(roundTrip(s).state.variables.date).toBe(TODAY);
	});

	it('reads a hand-written link; unknown keys become notices', () => {
		const r = migrateState(
			decodeState(
				`?v=${version}&orgName=Hand+geschrieben&praeambel.zweck=0&gibt-es-nicht=1`,
				config
			),
			config
		);
		expect(r.state.variables.orgName).toBe('Hand geschrieben');
		expect(r.state.selections['praeambel.zweck']).toBe(false);
		expect(r.notices.some((n) => n.includes('gibt-es-nicht'))).toBe(true);
	});

	it('a link from an older version is migrated, renamed ids included', () => {
		const renamed: ContentConfig = {
			...config,
			meta: { ...config.meta, migrations: { renamed: { 'praeambel.alt': 'praeambel.zweck' } } }
		};
		const r = migrateState(decodeState('v=0.9.0&praeambel.alt=0', renamed), renamed);
		expect(r.outdated).toBe(true);
		expect(r.state.selections['praeambel.zweck']).toBe(false);
	});

	it('recognises settings queries only', () => {
		expect(isShareQuery(`?v=${version}`)).toBe(true);
		expect(isShareQuery(`?orgName=X&v=${version}`)).toBe(true);
		expect(isShareQuery('?utm_source=mail')).toBe(false);
		expect(isShareQuery('')).toBe(false);
	});

	it('refuses damaged queries with a readable message', () => {
		expect(() => decodeState('v=1&orgName=%E0%A4%A', config)).toThrow(/beschädigt/);
		expect(() => decodeState('?utm_source=mail', config)).toThrow(/kein Link/);
	});
});
