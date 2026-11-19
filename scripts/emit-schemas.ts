/**
 * pnpm schemas — writes JSON Schemas for YAML editor autocompletion (mapped in .vscode/settings.json):
 *   content-meta.schema.json     content/<locale>/_meta.yaml
 *   content-section.schema.json  content/<locale>/NN-*.yaml (one section per file)
 *   content.schema.json          the whole config in one file (test fixtures)
 *   changelog.schema.json        content/changelog.yaml
 *   theme.schema.json            theme/theme.yaml
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { ContentConfigSchema, MetaFileSchema, SectionSchema } from '../src/lib/schema/content.ts';
import { ChangelogSchema } from '../src/lib/schema/changelog.ts';
import { ThemeSchema } from '../src/lib/schema/theme.ts';

const ROOT = resolve(import.meta.dirname, '..');
const opts = { unrepresentable: 'any', io: 'input' } as const;
const write = (file: string, schema: z.ZodType) =>
	writeFileSync(
		resolve(ROOT, file),
		JSON.stringify(z.toJSONSchema(schema, opts), null, '\t') + '\n'
	);

write('content-meta.schema.json', MetaFileSchema);
write('content-section.schema.json', SectionSchema);
write('content.schema.json', ContentConfigSchema);
write('changelog.schema.json', ChangelogSchema);
write('theme.schema.json', ThemeSchema);
console.log(
	'wrote content-meta.schema.json, content-section.schema.json, content.schema.json, theme.schema.json, changelog.schema.json'
);
