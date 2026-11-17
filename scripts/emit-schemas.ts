/** pnpm schemas — writes content.schema.json + theme.schema.json for YAML editor autocompletion. */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { ContentConfigSchema } from '../src/lib/schema/content.ts';
import { ThemeSchema } from '../src/lib/schema/theme.ts';

const ROOT = resolve(import.meta.dirname, '..');
const opts = { unrepresentable: 'any', io: 'input' } as const;
const write = (file: string, schema: z.ZodType) =>
	writeFileSync(
		resolve(ROOT, file),
		JSON.stringify(z.toJSONSchema(schema, opts), null, '\t') + '\n'
	);

write('content.schema.json', ContentConfigSchema);
write('theme.schema.json', ThemeSchema);
console.log('wrote content.schema.json, theme.schema.json');
