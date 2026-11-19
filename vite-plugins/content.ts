/**
 * Provides virtual modules:
 *   virtual:content/de → CompiledContent from content/de/ (validated + pre-tokenized)
 *   virtual:theme      → Theme
 * Any schema / validation / tokenize error fails the build (and shows the Vite overlay in dev).
 * The loaders are plain functions so scripts/check-content.ts and tests can use them without Vite.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parse } from 'yaml';
import type { Plugin } from 'vite';
import {
	ContentConfigSchema,
	MetaFileSchema,
	SectionSchema,
	type ContentConfig
} from '../src/lib/schema/content.ts';
import { ThemeSchema } from '../src/lib/schema/theme.ts';
import { compileContent } from '../src/lib/engine/compile.ts';
import { TokenizeError } from '../src/lib/engine/tokenize.ts';
import { validateChangelog, validateContent } from '../src/lib/engine/validate.ts';
import { ChangelogSchema } from '../src/lib/schema/changelog.ts';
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

type Issue = z.core.$ZodIssue;

/**
 * Blocks are a union (choice block if it has `choose`, else text block). Zod reports a failed union
 * as one "invalid input" issue holding both branches' issues; show the issues of the branch the
 * author meant instead.
 */
function flattenIssues(raw: unknown, issues: readonly Issue[], base: PropertyKey[] = []): Issue[] {
	return issues.flatMap((i): Issue[] => {
		const path = [...base, ...i.path];
		if (i.code !== 'invalid_union' || !i.errors.length) return [{ ...i, path }];
		let node: unknown = raw;
		for (const k of path) node = (node as Record<PropertyKey, unknown> | undefined)?.[k];
		const isChoice = typeof node === 'object' && node !== null && 'choose' in node;
		const branch = i.errors.length === 2 ? i.errors[isChoice ? 0 : 1] : i.errors[0];
		return flattenIssues(raw, branch, path);
	});
}

function schemaProblems(raw: unknown, error: z.ZodError, prefix = ''): string[] {
	return flattenIssues(raw, error.issues).map(
		(i) => `${prefix}${issuePath(raw, i.path)}: ${i.message}`
	);
}

/**
 * content/changelog.yaml (shared by all locales, one level above the locale directory). Optional:
 * a directory without a sibling changelog compiles without one. Returns problems as a list.
 */
function loadChangelog(dir: string, config: ContentConfig) {
	const file = join(dir, '..', 'changelog.yaml');
	if (!existsSync(file)) return { changelog: undefined, problems: [] as string[] };
	const name = relative(ROOT, file);
	const raw = parseYaml(file, name);
	const parsed = ChangelogSchema.safeParse(raw);
	if (!parsed.success)
		return { changelog: undefined, problems: schemaProblems(raw, parsed.error, `${name}: `) };
	const problems = validateChangelog(parsed.data, config).map(
		(e) => `${name}: ${e.path}: ${e.message}`
	);
	return { changelog: parsed.data, problems };
}

/** Schema + cross-ref validation + tokenize of an assembled config. */
function finish(
	label: string,
	file: string,
	config: ContentConfig,
	/** file name prefix for an error path (directory mode) */
	where: (path: string) => string = () => ''
) {
	const errors = validateContent(config);
	if (errors.length)
		throw new ContentLoadError(
			label,
			errors.map((e) => `${where(e.path)}${e.path}: ${e.message}`)
		);
	try {
		return { file, compiled: compileContent(config) };
	} catch (e) {
		if (e instanceof TokenizeError) throw new ContentLoadError(label, [e.message]);
		throw e;
	}
}

/** One file with the whole config (used by test fixtures). Throws ContentLoadError listing every problem. */
export function loadContentFile(file: string) {
	const label = relative(ROOT, file) || file;
	const raw = parseYaml(file, label);
	const parsed = ContentConfigSchema.safeParse(raw);
	if (!parsed.success) throw new ContentLoadError(label, schemaProblems(raw, parsed.error));
	return finish(label, file, parsed.data as ContentConfig);
}

/** Section files of a locale directory, in file name order (01-…, 02-…). */
export function sectionFiles(dir: string): string[] {
	return readdirSync(dir)
		.filter((f) => f.endsWith('.yaml') && !f.startsWith('_'))
		.sort()
		.map((f) => join(dir, f));
}

/**
 * content/<locale>/: `_meta.yaml` (meta, variables, links, ui) + one file per section.
 * Problems are reported per file; the build lists all of them.
 */
export function loadContentDir(dir: string) {
	const label = relative(ROOT, dir) || dir;
	const problems: string[] = [];
	const metaFile = join(dir, '_meta.yaml');
	const metaRaw = parseYaml(metaFile, relative(ROOT, metaFile));
	const meta = MetaFileSchema.safeParse(metaRaw);
	if (!meta.success) problems.push(...schemaProblems(metaRaw, meta.error, '_meta.yaml: '));
	const sections = [];
	const fileOf = new Map<string, string>();
	for (const file of sectionFiles(dir)) {
		const name = relative(dir, file);
		const raw = parseYaml(file, relative(ROOT, file));
		const parsed = SectionSchema.safeParse(raw);
		if (parsed.success) {
			sections.push(parsed.data);
			fileOf.set(parsed.data.id, name);
		} else problems.push(...schemaProblems(raw, parsed.error, `${name}: `));
	}
	if (!sections.length && !problems.length) problems.push('no section files (01-….yaml) found');
	if (problems.length || !meta.success) throw new ContentLoadError(label, problems);
	const config = { ...meta.data, sections } as ContentConfig;
	const result = finish(label, dir, config, (path) => {
		const section = fileOf.get(path.split(/[./[]/)[0]);
		return `${section ?? '_meta.yaml'}: `;
	});
	const { changelog, problems: changelogProblems } = loadChangelog(dir, config);
	if (changelogProblems.length) throw new ContentLoadError(label, changelogProblems);
	if (changelog) result.compiled.changelog = changelog;
	return result;
}

export function loadContent(locale: string) {
	return loadContentDir(resolve(ROOT, 'content', locale));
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
			const dir = resolve(ROOT, 'content', name.slice('content/'.length));
			// watch before loading so a broken file still triggers a rebuild once fixed
			for (const f of readdirSync(dir)) if (f.endsWith('.yaml')) this.addWatchFile(join(dir, f));
			this.addWatchFile(join(dir, '..', 'changelog.yaml'));
			const { compiled } = loadContentDir(dir);
			return `export default ${JSON.stringify(compiled)};`;
		}
	};
}
