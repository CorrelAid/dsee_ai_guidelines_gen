/**
 * pnpm check:version — guards saved settings files against silently broken ids.
 *
 * Compares block / variant / list-item ids of content/de.yaml with the same file on the base ref
 * (default origin/main; override with CHECK_VERSION_BASE=<ref>). If ids were removed or renamed:
 *   - meta.version must be higher than on the base ref (error),
 *   - a removed id with a new sibling id looks like a rename: it needs a meta.migrations.renamed
 *     entry (warning, because a removal plus an unrelated addition is legitimate).
 * CHECK_VERSION_FILE=<path> reads the current file from elsewhere (for trying the guard out).
 * Skips with exit 0 when git, the base ref or the base file is not available.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import type { Block, Section } from '../src/lib/schema/content.ts';

const ROOT = resolve(import.meta.dirname, '..');
const FILE = 'content/de.yaml';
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

/** Tolerant id collection: the old file may not match the current schema. */
function snapshot(yamlText: string): Snapshot {
	const raw = (parse(yamlText) ?? {}) as {
		meta?: { version?: string; migrations?: { renamed?: Record<string, string> } };
		sections?: Section[];
	};
	const ids = new Map<string, string>();
	const walk = (sectionId: string, blocks: Block[] | undefined) => {
		for (const b of blocks ?? []) {
			if (!b?.id) continue;
			const ref = `${sectionId}.${b.id}`;
			ids.set(ref, sectionId);
			for (const v of [...(b.variants ?? []), ...(b.items ?? [])])
				if (v?.id) ids.set(`${ref}.${v.id}`, ref);
			walk(sectionId, b.children);
			for (const v of b.variants ?? []) walk(sectionId, v.children);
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
const baseText = git('show', `${BASE}:${FILE}`);
if (baseText === null) skip(`${FILE} does not exist on ${BASE}`);

const before = snapshot(baseText!);
const after = snapshot(readFileSync(resolve(ROOT, process.env.CHECK_VERSION_FILE || FILE), 'utf8'));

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
	`check:version: ${FILE} ${before.version} (${BASE}) → ${after.version}; ` +
		`${removed.length} removed, ${added.length} added`
);
for (const w of warnings) console.warn(`  warning: ${w}`);
for (const e of errors) console.error(`  error: ${e}`);
process.exit(errors.length ? 1 : 0);
