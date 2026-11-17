/** Reads the token JSON files (the same ones the Vite plugin compiles to CSS), so the page cannot drift. */
import brand from '../../../tokens/correlaid.json';
import app from '../../../tokens/app.json';

export interface Token {
	/** CSS custom property, e.g. --color-gray-bg */
	name: string;
	path: string;
	type: string;
	/** value with aliases resolved */
	value: string;
	/** alias target, if the token is a reference */
	alias: string | null;
	description: string;
	layer: 'brand' | 'app';
}

type Node = Record<string, unknown>;

const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

function flatten(
	node: Node,
	layer: Token['layer'],
	path: string[] = [],
	out: Token[] = []
): Token[] {
	for (const [key, v] of Object.entries(node)) {
		if (key.startsWith('$') || typeof v !== 'object' || v === null) continue;
		const child = v as Node;
		if ('$value' in child) {
			const parts = [...path, key];
			const raw = child.$value;
			out.push({
				name: '--' + parts.map(kebab).join('-'),
				path: parts.join('.'),
				type: String(child.$type ?? ''),
				value:
					typeof raw === 'string' || typeof raw === 'number' ? String(raw) : JSON.stringify(raw),
				alias: typeof raw === 'string' && /^\{.+\}$/.test(raw) ? raw.slice(1, -1) : null,
				description: String(child.$description ?? ''),
				layer
			});
		} else flatten(child, layer, [...path, key], out);
	}
	return out;
}

export const tokens: Token[] = [...flatten(brand as Node, 'brand'), ...flatten(app as Node, 'app')];
const byPath = new Map(tokens.map((t) => [t.path, t]));

/** Follows alias references to the literal value. */
export function resolveValue(t: Token): string {
	let cur = t;
	for (let i = 0; i < 10 && cur.alias; i++) {
		const next = byPath.get(cur.alias);
		if (!next) break;
		cur = next;
	}
	return cur.value;
}

export const ofType = (type: string, layer?: Token['layer']) =>
	tokens.filter((t) => t.type === type && (!layer || t.layer === layer));
export const ofGroup = (prefix: string) => tokens.filter((t) => t.path.startsWith(prefix + '.'));

function luminance(hex: string): number {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const v = parseInt(hex.slice(i, i + 2), 16) / 255;
		return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of a 6-digit hex colour on white (null for 8-digit/alpha colours). */
export function contrastOnWhite(hex: string): number | null {
	if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
	return 1.05 / (luminance(hex) + 0.05);
}
