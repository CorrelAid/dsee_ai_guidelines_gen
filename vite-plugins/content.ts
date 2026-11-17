/**
 * Owner: Stream A. Minimal working version by supervisor so other streams can import content.
 * Provides virtual modules:
 *   virtual:content/de → CompiledContent (validated + pre-tokenized)
 *   virtual:theme      → Theme
 * Any schema / validation / tokenize error fails the build (and shows the Vite overlay in dev).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import type { Plugin } from 'vite';
import { ContentConfigSchema, type ContentConfig } from '../src/lib/schema/content';
import { ThemeSchema } from '../src/lib/schema/theme';
import { compileContent } from '../src/lib/engine/compile';
import { validateContent } from '../src/lib/engine/validate';
import { z } from 'zod';

const ROOT = resolve(import.meta.dirname, '..');
const PREFIX = '\0virtual:';

export function loadContent(locale: string) {
	const file = resolve(ROOT, `content/${locale}.yaml`);
	const raw = parse(readFileSync(file, 'utf8'));
	const parsed = ContentConfigSchema.safeParse(raw);
	if (!parsed.success)
		throw new Error(`content/${locale}.yaml invalid:\n${z.prettifyError(parsed.error)}`);
	const config = parsed.data as ContentConfig;
	const errors = validateContent(config);
	if (errors.length)
		throw new Error(
			`content/${locale}.yaml:\n${errors.map((e) => `  ${e.path}: ${e.message}`).join('\n')}`
		);
	return { file, compiled: compileContent(config) };
}

export function loadTheme() {
	const file = resolve(ROOT, 'theme/theme.yaml');
	const parsed = ThemeSchema.safeParse(parse(readFileSync(file, 'utf8')));
	if (!parsed.success)
		throw new Error(`theme/theme.yaml invalid:\n${z.prettifyError(parsed.error)}`);
	return { file, theme: parsed.data };
}

export function contentPlugin(): Plugin {
	return {
		name: 'ki-leitlinien-content',
		resolveId(id) {
			if (id.startsWith('virtual:content/') || id === 'virtual:theme') return '\0' + id;
		},
		load(id) {
			if (!id.startsWith(PREFIX)) return;
			const name = id.slice(PREFIX.length);
			if (name === 'theme') {
				const { file, theme } = loadTheme();
				this.addWatchFile(file);
				return `export default ${JSON.stringify(theme)};`;
			}
			const { file, compiled } = loadContent(name.slice('content/'.length));
			this.addWatchFile(file);
			return `export default ${JSON.stringify(compiled)};`;
		}
	};
}
