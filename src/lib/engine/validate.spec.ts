import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { ContentConfigSchema, type ContentConfig } from '#lib/schema/content.ts';
import { validateContent } from './validate.ts';
import {
	ContentLoadError,
	loadContentDir,
	loadContentFile
} from '../../../vite-plugins/content.ts';

const DIR = resolve(import.meta.dirname, '../../../tests/fixtures/content');

function load(name: string): { text: string; config: ContentConfig } {
	const text = readFileSync(resolve(DIR, name), 'utf8');
	const parsed = ContentConfigSchema.safeParse(parse(text));
	if (!parsed.success) throw new Error(`${name} fails the schema: ${parsed.error.message}`);
	return { text, config: parsed.data as ContentConfig };
}

const invalid = readdirSync(DIR).filter((f) => /^invalid-.*\.yaml$/.test(f));
const schemaInvalid = readdirSync(DIR).filter((f) => /^schema-.*\.yaml$/.test(f));
const expected = (text: string) => ({
	path: /^# expect-path: (.+)$/m.exec(text)?.[1],
	message: /^# expect-message: (.+)$/m.exec(text)?.[1]
});

describe('validateContent', () => {
	it('accepts the valid base fixture', () => {
		expect(validateContent(load('valid-minimal.yaml').config)).toEqual([]);
	});

	it('has invalid fixtures', () => {
		expect(invalid.length).toBeGreaterThan(25);
	});

	it.each(invalid)('%s fails with the expected path', (name) => {
		const { text, config } = load(name);
		const { path, message } = expected(text);
		expect(path, 'fixture needs "# expect-path:"').toBeTruthy();
		const errors = validateContent(config);
		expect(errors.length).toBeGreaterThan(0);
		// exactly one mistake per fixture: every error points at the expected path
		for (const e of errors) expect(e.path).toBe(path);
		if (message) expect(errors.map((e) => e.message).join('\n')).toContain(message);
	});
});

describe('loadContentFile', () => {
	it('compiles the valid fixture', () => {
		const { compiled } = loadContentFile(resolve(DIR, 'valid-minimal.yaml'));
		expect(Object.keys(compiled.rich)).toContain('alpha.wahl.b');
		expect(compiled.conditions['beta.bedingt'].logic).toEqual({
			and: [
				{ var: 'alpha.eins' },
				{ '!': { or: [{ var: 'alpha.wahl.b' }, { var: 'beta.mehr.y' }] } },
				{ and: [{ '==': [{ var: 'genderStyle' }, 'star'] }, { var: 'alpha.wahl' }] }
			]
		});
	});

	it('fails with file name and path on a broken ref (what the build shows)', () => {
		const file = resolve(DIR, 'invalid-when-ref.yaml');
		expect(() => loadContentFile(file)).toThrow(ContentLoadError);
		expect(() => loadContentFile(file)).toThrow(
			/tests\/fixtures\/content\/invalid-when-ref\.yaml is invalid:\n\s+- beta\.bedingt\.when: unknown ref "alpha\.zwei"/
		);
	});

	it.each(schemaInvalid)('%s fails the schema with a readable message', (name) => {
		const file = resolve(DIR, name);
		const { path, message } = expected(readFileSync(file, 'utf8'));
		let problems: string[] = [];
		try {
			loadContentFile(file);
		} catch (e) {
			problems = (e as ContentLoadError).problems ?? [];
		}
		expect(problems).toHaveLength(1);
		expect(problems[0]).toContain(`${path}:`);
		expect(problems[0]).toContain(message);
	});
});

describe('loadContentDir', () => {
	it('loads content/de/ (meta file + one file per section, in file name order)', () => {
		const { compiled } = loadContentDir(resolve(DIR, '../../../content/de'));
		expect(compiled.config.sections.map((s) => s.id)).toEqual([
			'praeambel',
			'governance',
			'grundregeln',
			'datenschutz',
			'transparenz',
			'bildung',
			'ethik'
		]);
	});
});
