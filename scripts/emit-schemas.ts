/** Writes content.schema.json + theme.schema.json for YAML editor autocompletion. Stream A may extend. */
import { writeFileSync } from 'node:fs';
import { z } from 'zod';
import { ContentConfigSchema } from '../src/lib/schema/content';
import { ThemeSchema } from '../src/lib/schema/theme';

const opts = { unrepresentable: 'any', io: 'input' } as const;
writeFileSync(
	'content.schema.json',
	JSON.stringify(z.toJSONSchema(ContentConfigSchema, opts), null, 2) + '\n'
);
writeFileSync(
	'theme.schema.json',
	JSON.stringify(z.toJSONSchema(ThemeSchema, opts), null, 2) + '\n'
);
console.log('wrote content.schema.json, theme.schema.json');
