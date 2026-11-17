/**
 * Owner: Stream F. Bundle budget: gzipped JS + CSS that the start page loads initially
 * (build/index.html), excluding fonts, wasm (typst PDF compiler, fetched on first PDF export)
 * and dynamically imported chunks (PDF/DOCX renderers). Only .js/.css files are counted.
 *
 * Usage: pnpm build && pnpm check:bundle   (exit code 1 when over budget)
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET_KB = 200;
const ROOT = resolve(import.meta.dirname, '..');
const BUILD = join(ROOT, 'build');
const ENTRY = join(BUILD, 'index.html');
const BASE = process.env.BASE_PATH ?? '';

if (!existsSync(ENTRY)) {
	console.error('build/index.html not found. Run `pnpm build` first.');
	process.exit(2);
}

const html = readFileSync(ENTRY, 'utf8');

/** Map an href/src from a file to a path inside build/, or null for external / data URLs. */
function toFile(ref: string, fromFile: string): string | null {
	if (/^(data:|blob:|[a-z]+:\/\/|\/\/)/i.test(ref)) return null;
	const clean = ref.split(/[?#]/)[0];
	if (clean.startsWith('/')) {
		const p = BASE && clean.startsWith(BASE + '/') ? clean.slice(BASE.length) : clean;
		return join(BUILD, p);
	}
	return resolve(dirname(fromFile), clean);
}

const isFont = (f: string) => /\.(woff2?|ttf|otf|eot)$/i.test(f);
const attr = (tag: string, name: string) =>
	tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, 'i'))?.[1];

const initial = new Set<string>();
const add = (ref: string | undefined, from: string) => {
	if (!ref) return;
	const f = toFile(ref, from);
	if (f && !isFont(f) && /\.(m?js|css)$/.test(f)) initial.add(f);
};

// <link rel="modulepreload" | "stylesheet" href>
for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
	const rel = attr(tag, 'rel')?.toLowerCase() ?? '';
	if (rel.split(/\s+/).some((r) => r === 'modulepreload' || r === 'stylesheet'))
		add(attr(tag, 'href'), ENTRY);
}
// <script src>
for (const [tag] of html.matchAll(/<script\b[^>]*>/gi)) add(attr(tag, 'src'), ENTRY);
// SvelteKit's inline bootstrap imports start.js and app.js with import() at startup.
for (const [script] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
	for (const m of script.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)) add(m[1], ENTRY);
}

// Follow static imports (not dynamic import()) of every initial JS file, in case a chunk
// isn't listed as modulepreload.
const STATIC_IMPORT =
	/(?:^|[;}\s])(?:import|export)\s*(?:[\w$*{}\s,]+?\s*from\s*)?["']([^"']+\.m?js)["']/g;
const queue = [...initial];
while (queue.length) {
	const file = queue.pop()!;
	if (!file.endsWith('.js') || !existsSync(file)) continue;
	for (const m of readFileSync(file, 'utf8').matchAll(STATIC_IMPORT)) {
		const dep = toFile(m[1], file);
		if (dep && !initial.has(dep)) {
			initial.add(dep);
			queue.push(dep);
		}
	}
}

const rows = [...initial]
	.map((file) => {
		if (!existsSync(file)) throw new Error(`referenced file missing: ${relative(BUILD, file)}`);
		const buf = readFileSync(file);
		return { file: relative(BUILD, file), raw: buf.length, gz: gzipSync(buf, { level: 9 }).length };
	})
	.sort((a, b) => b.gz - a.gz);

const kb = (n: number) => (n / 1024).toFixed(1);
const total = rows.reduce((s, r) => ({ raw: s.raw + r.raw, gz: s.gz + r.gz }), { raw: 0, gz: 0 });
const width = Math.max(...rows.map((r) => r.file.length), 'TOTAL'.length);

console.log(`${'file'.padEnd(width)}  ${'raw KB'.padStart(8)}  ${'gzip KB'.padStart(8)}`);
for (const r of rows)
	console.log(`${r.file.padEnd(width)}  ${kb(r.raw).padStart(8)}  ${kb(r.gz).padStart(8)}`);
console.log(`${'TOTAL'.padEnd(width)}  ${kb(total.raw).padStart(8)}  ${kb(total.gz).padStart(8)}`);

const css = rows.filter((r) => r.file.endsWith('.css')).reduce((s, r) => s + r.gz, 0);
console.log(
	`\nInitial JS ${kb(total.gz - css)} KB + CSS ${kb(css)} KB gzip = ${kb(total.gz)} KB (budget ${BUDGET_KB} KB)`
);
if (total.gz > BUDGET_KB * 1024) {
	console.error(`Over budget by ${kb(total.gz - BUDGET_KB * 1024)} KB.`);
	process.exit(1);
}
console.log('OK');
