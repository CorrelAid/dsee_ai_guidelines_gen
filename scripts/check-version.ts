/**
 * pnpm check:version — guards share links and saved states against silently broken ids.
 *
 * Compares block / option ids of content/de/ with the same directory on the base ref
 * (default origin/main; override with CHECK_VERSION_BASE=<ref>). The base may still use the old
 * single-file format (content/de.yaml with variants/items); its ids are read the same way.
 * If ids were removed or renamed:
 *   - meta.version must be higher than on the base ref (error),
 *   - a removed id with a new sibling id looks like a rename: it needs a meta.migrations.renamed
 *     entry (warning, because a removal plus an unrelated addition is legitimate).
 * CHECK_VERSION_DIR=<path> reads the current content from elsewhere (for trying the guard out).
 * Skips with exit 0 when git, the base ref or the base content is not available.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';

const ROOT = resolve(import.meta.dirname, '..');
const DIR = 'content/de';
const LEGACY_FILE = 'content/de.yaml';
const BASE = process.env.CHECK_VERSION_BASE || 'origin/main';

interface Snapshot {
	version: string;
	renamed: Record<string, string>;
	/** ref → parent ref ('' for blocks directly in a section: parent = section id) */
	ids: Map<string, string>;
}

function git(...args: string[]): string | null {
	try {
		return execFileSync('git', args, {
			cwd: ROOT,
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'ignore']
		});
	} catch {
		return null;
	}
}

/** Loose shape: the base may use an older format. */
interface RawBlock {
	id?: string;
	children?: RawBlock[];
	options?: { id?: string; children?: RawBlock[] }[];
	variants?: { id?: string; children?: RawBlock[] }[];
	items?: { id?: string }[];
}
interface RawSection {
	id?: string;
	blocks?: RawBlock[];
	subsections?: { blocks?: RawBlock[] }[];
}
interface RawContent {
	meta?: { version?: string; migrations?: { renamed?: Record<string, string> } };
	sections?: RawSection[];
}

/** Tolerant id collection: the old content may not match the current schema. */
function snapshot(raw: RawContent): Snapshot {
	const ids = new Map<string, string>();
	const walk = (sectionId: string, blocks: RawBlock[] | undefined) => {
		for (const b of blocks ?? []) {
			if (!b?.id) continue;
			const ref = `${sectionId}.${b.id}`;
			ids.set(ref, sectionId);
			const subs = [...(b.options ?? []), ...(b.variants ?? [])];
			for (const v of [...subs, ...(b.items ?? [])]) if (v?.id) ids.set(`${ref}.${v.id}`, ref);
			walk(sectionId, b.children);
			for (const v of subs) walk(sectionId, v.children);
		}
	};
	for (const s of raw.sections ?? []) {
		if (!s?.id) continue;
		walk(s.id, s.blocks);
		for (const sub of s.subsections ?? []) walk(s.id, sub.blocks);
	}
	return {
		version: String(raw.meta?.version ?? '0.0.0'),
		renamed: raw.meta?.migrations?.renamed ?? {},
		ids
	};
}

/** _meta.yaml + section files (sorted by name) → one object like the old single file. */
function combine(files: { name: string; text: string }[]): RawContent {
	const meta = files.find((f) => f.name === '_meta.yaml');
	const sections = files
		.filter((f) => f.name.endsWith('.yaml') && !f.name.startsWith('_'))
		.sort((a, b) => a.name.localeCompare(b.name))
		.map((f) => parse(f.text) as RawSection);
	return { ...((meta ? parse(meta.text) : {}) as RawContent), sections };
}

function baseContent(): RawContent | null {
	const legacy = git('show', `${BASE}:${LEGACY_FILE}`);
	if (legacy !== null) return (parse(legacy) ?? {}) as RawContent;
	const list = git('ls-tree', '--name-only', `${BASE}:${DIR}`);
	if (list === null) return null;
	const names = list.split('\n').filter(Boolean);
	return combine(
		names.map((name) => ({ name, text: git('show', `${BASE}:${DIR}/${name}`) ?? '' }))
	);
}

function currentContent(): RawContent {
	const dir = resolve(ROOT, process.env.CHECK_VERSION_DIR || DIR);
	return combine(
		readdirSync(dir).map((name) => ({ name, text: readFileSync(resolve(dir, name), 'utf8') }))
	);
}

function cmpSemver(a: string, b: string): number {
	const pa = a.split('.').map(Number);
	const pb = b.split('.').map(Number);
	for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
	return 0;
}

const skip = (why: string) => {
	console.log(`check:version skipped: ${why}`);
	process.exit(0);
};

if (git('rev-parse', '--is-inside-work-tree') === null) skip('not a git repository');
if (git('rev-parse', '--verify', '--quiet', `${BASE}^{commit}`) === null)
	skip(`base ref "${BASE}" not found (no remote or no main branch yet)`);
const baseRaw = baseContent();
if (baseRaw === null) skip(`neither ${DIR}/ nor ${LEGACY_FILE} exists on ${BASE}`);

const before = snapshot(baseRaw!);
const after = snapshot(currentContent());

const removed = [...before.ids.keys()].filter((id) => !after.ids.has(id));
const added = [...after.ids.keys()].filter((id) => !before.ids.has(id));

const errors: string[] = [];
const warnings: string[] = [];

if (cmpSemver(after.version, before.version) < 0)
	errors.push(`meta.version ${after.version} is lower than ${before.version} on ${BASE}`);

if (removed.length && cmpSemver(after.version, before.version) <= 0)
	errors.push(
		`ids were removed or renamed but meta.version is still ${after.version} (same as ${BASE}); bump it:\n` +
			removed.map((r) => `      ${r}`).join('\n')
	);

/** A removed ref is covered if it, or one of its ancestors, has a rename entry. */
const covered = (ref: string): boolean => {
	for (let r = ref; r.includes('.'); r = r.slice(0, r.lastIndexOf('.')))
		if (after.renamed[r]) return true;
	return false;
};
for (const ref of removed) {
	if (covered(ref)) continue;
	const parent = before.ids.get(ref);
	const siblings = added.filter((a) => after.ids.get(a) === parent);
	if (siblings.length)
		warnings.push(
			`${ref} was removed and ${siblings.join(', ')} added next to it. If this is a rename, add\n` +
				`      meta.migrations.renamed: { "${ref}": "${siblings[0]}" }`
		);
}

console.log(
	`check:version: ${DIR}/ ${before.version} (${BASE}) → ${after.version}; ` +
		`${removed.length} removed, ${added.length} added`
);
for (const w of warnings) console.warn(`  warning: ${w}`);
for (const e of errors) console.error(`  error: ${e}`);
process.exit(errors.length ? 1 : 0);
