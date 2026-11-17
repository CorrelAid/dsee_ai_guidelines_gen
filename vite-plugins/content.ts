/**
 * Owner: Stream A.
 * Provides virtual modules:
 *   virtual:content/de → CompiledContent (validated + pre-tokenized)
 *   virtual:theme      → Theme
 * Any schema / validation / tokenize error fails the build (and shows the Vite overlay in dev).
 * The loaders are plain functions so scripts/check-content.ts and tests can use them without Vite.
 */
import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { parse } from 'yaml';
import type { Plugin } from 'vite';
import { ContentConfigSchema, type ContentConfig } from '../src/lib/schema/content.ts';
import { ThemeSchema } from '../src/lib/schema/theme.ts';
import { compileContent } from '../src/lib/engine/compile.ts';
import { TokenizeError } from '../src/lib/engine/tokenize.ts';
import { validateContent } from '../src/lib/engine/validate.ts';
import { z } from 'zod';

export const ROOT = resolve(import.meta.dirname, '..');
const PREFIX = '\0virtual:';

export class ContentLoadError extends Error {
	constructor(
		public file: string,
		public problems: string[]
	) {
		super(`${file} is invalid:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
		this.name = 'ContentLoadError';
	}
}

function parseYaml(file: string, label: string): unknown {
	try {
		return parse(readFileSync(file, 'utf8'));
	} catch (e) {
		throw new ContentLoadError(label, [`YAML: ${(e as Error).message}`]);
	}
}

/** zod issue path → readable path, using ids instead of array indices where possible. */
function issuePath(raw: unknown, path: PropertyKey[]): string {
	let node: unknown = raw;
	let out = '';
	for (const key of path) {
		const next = (node as Record<PropertyKey, unknown> | undefined)?.[key];
		const id = (next as { id?: unknown } | undefined)?.id;
		if (typeof key === 'number') out += typeof id === 'string' ? `[${id}]` : `[${key}]`;
		else out += (out ? '.' : '') + String(key);
		node = next;
	}
	return out || '(root)';
}

/** Parse + schema + cross-ref validation + tokenize. Throws ContentLoadError listing every problem. */
export function loadContentFile(file: string) {
	const label = relative(ROOT, file) || file;
	const raw = parseYaml(file, label);
	const parsed = ContentConfigSchema.safeParse(raw);
	if (!parsed.success)
		throw new ContentLoadError(
			label,
			parsed.error.issues.map((i) => `${issuePath(raw, i.path)}: ${i.message}`)
		);
	const config = parsed.data as ContentConfig;
	const errors = validateContent(config);
	if (errors.length)
		throw new ContentLoadError(
			label,
			errors.map((e) => `${e.path}: ${e.message}`)
		);
	try {
		return { file, compiled: compileContent(config) };
	} catch (e) {
		if (e instanceof TokenizeError) throw new ContentLoadError(label, [e.message]);
		throw e;
	}
}

export function loadContent(locale: string) {
	return loadContentFile(resolve(ROOT, `content/${locale}.yaml`));
}

export function loadTheme() {
	const file = resolve(ROOT, 'theme/theme.yaml');
	const label = relative(ROOT, file);
	const parsed = ThemeSchema.safeParse(parseYaml(file, label));
	if (!parsed.success) throw new ContentLoadError(label, [z.prettifyError(parsed.error)]);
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
			const file = resolve(ROOT, `content/${name.slice('content/'.length)}.yaml`);
			// watch before loading so a broken file still triggers a rebuild once fixed
			this.addWatchFile(file);
			const { compiled } = loadContentFile(file);
			return `export default ${JSON.stringify(compiled)};`;
		}
	};
}
