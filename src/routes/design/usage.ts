/**
 * Build-time scanner: which design tokens and components does the app actually use, and where?
 * Pure functions over a `{ path: source }` map, so they are unit-testable. The real sources are
 * collected in +page.server.ts. Nothing here is hand-maintained.
 */

/** The showcase itself must not count as a use. */
const EXCLUDED = /^src\/routes\/design\//;

const norm = (path: string) => path.replace(/^\/+/, '');
const included = (files: Record<string, string>) =>
	Object.entries(files)
		.map(([p, src]) => [norm(p), src] as const)
		.filter(([p]) => !EXCLUDED.test(p));

function add(map: Map<string, Set<string>>, key: string, value: string) {
	const set = map.get(key) ?? new Set<string>();
	set.add(value);
	map.set(key, set);
}

const sorted = (m: Map<string, Set<string>>) => new Map([...m].map(([k, v]) => [k, [...v].sort()]));

/** Readable name for a source file: component name, route, or a fixed label. */
export function usageLabel(path: string): string {
	const p = norm(path);
	const comp = p.match(/^src\/lib\/components\/([^/]+)\.svelte$/);
	if (comp) return comp[1];
	if (p === 'src/app.css') return 'Globale Styles';
	if (p === 'src/lib/theme/css.ts') return 'Theme (PDF/Vorschau)';
	if (p === 'src/routes/+layout.svelte') return 'Layout';
	if (p === 'src/routes/+error.svelte') return 'Fehlerseite';
	const route = p.match(/^src\/routes\/(.*?)\/?\+page\.svelte$/);
	if (route) return route[1] ? `/${route[1]}/` : '/';
	return p;
}

/** Custom property name -> readable labels of the files that read it via `var(--name)`. */
export function scanVarUsage(files: Record<string, string>): Map<string, string[]> {
	const out = new Map<string, Set<string>>();
	for (const [path, src] of included(files)) {
		for (const m of src.matchAll(/var\(\s*(--[\w-]+)/g)) add(out, m[1], usageLabel(path));
	}
	return sorted(out);
}

/** Component name -> labels of the routes/components that import it (self-imports ignored). */
export function scanComponentUsage(files: Record<string, string>): Map<string, string[]> {
	const out = new Map<string, Set<string>>();
	for (const [path, src] of included(files)) {
		if (!path.endsWith('.svelte')) continue;
		const inComponents = path.startsWith('src/lib/components/');
		const re = /from\s+'(#lib\/components\/|\.\/)([A-Za-z0-9]+)\.svelte'/g;
		for (const m of src.matchAll(re)) {
			if (m[1] === './' && !inComponents) continue;
			const label = usageLabel(path);
			if (label !== m[2]) add(out, m[2], label);
		}
	}
	return sorted(out);
}

export interface TokenLike {
	name: string;
	path: string;
	alias: string | null;
}

export interface UsedToken<T extends TokenLike> {
	token: T;
	/** token paths this token resolves through, e.g. ['color.white'] for color.surface */
	chain: string[];
	/** where the token is used, directly or through an app token aliasing it */
	usedBy: string[];
	/** used tokens that reach this token via alias */
	via: string[];
}

/** Tokens that are used directly or through an alias chain, with their usage lists. */
export function resolveUsedTokens<T extends TokenLike>(
	tokens: T[],
	usage: Map<string, string[]>
): UsedToken<T>[] {
	const byPath = new Map(tokens.map((t) => [t.path, t]));
	const chainOf = (t: T) => {
		const chain: string[] = [];
		let cur: T | undefined = t;
		for (let i = 0; i < 10 && cur?.alias; i++) {
			chain.push(cur.alias);
			cur = byPath.get(cur.alias);
		}
		return chain;
	};
	const by = new Map<string, Set<string>>();
	const via = new Map<string, Set<string>>();
	for (const t of tokens) {
		const direct = usage.get(t.name);
		if (!direct) continue;
		direct.forEach((u) => add(by, t.path, u));
		for (const p of chainOf(t)) {
			direct.forEach((u) => add(by, p, u));
			add(via, p, t.name);
		}
	}
	return tokens
		.filter((t) => by.has(t.path))
		.map((t) => ({
			token: t,
			chain: chainOf(t),
			usedBy: [...by.get(t.path)!].sort(),
			via: [...(via.get(t.path) ?? [])].sort()
		}));
}
