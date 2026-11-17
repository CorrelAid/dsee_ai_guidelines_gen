import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { ContentConfigSchema, type ContentConfig } from '#lib/schema/content.ts';
import { validateContent } from './validate.ts';
import { ContentLoadError, loadContentFile } from '../../../vite-plugins/content.ts';

const DIR = resolve(import.meta.dirname, '../../../tests/fixtures/content');

function load(name: string): { text: string; config: ContentConfig } {
	const text = readFileSync(resolve(DIR, name), 'utf8');
	const parsed = ContentConfigSchema.safeParse(parse(text));
	if (!parsed.success) throw new Error(`${name} fails the schema: ${parsed.error.message}`);
	return { text, config: parsed.data as ContentConfig };
}

const invalid = readdirSync(DIR).filter((f) => /^invalid-.*\.yaml$/.test(f));

describe('validateContent', () => {
	it('accepts the valid base fixture', () => {
		expect(validateContent(load('valid-minimal.yaml').config)).toEqual([]);
	});

	it('has invalid fixtures', () => {
		expect(invalid.length).toBeGreaterThan(20);
	});

	it.each(invalid)('%s fails with the expected path', (name) => {
		const { text, config } = load(name);
		const path = /^# expect-path: (.+)$/m.exec(text)?.[1];
		const message = /^# expect-message: (.+)$/m.exec(text)?.[1];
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
	});

	it('fails with file name and path on a broken ref (what the build shows)', () => {
		const file = resolve(DIR, 'invalid-when-ref.yaml');
		expect(() => loadContentFile(file)).toThrow(ContentLoadError);
		expect(() => loadContentFile(file)).toThrow(
			/tests\/fixtures\/content\/invalid-when-ref\.yaml is invalid:\n\s+- beta\.bedingt\.when: unknown ref "alpha\.zwei"/
		);
	});
});
