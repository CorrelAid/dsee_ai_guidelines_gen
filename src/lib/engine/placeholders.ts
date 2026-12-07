/**
 * Placeholder syntax shared by tokenizer, validation and the config index (no Markdown parser here,
 * so it can run in the browser too).
 *
 *   [Label]            variable placeholder (declared on the variable) or a local text input
 *   [+Label]           optional free-text addition („Ergänzen“), at most once per text
 *   [text](url)        Markdown link (a bracket directly followed by "(") — not a placeholder
 *   \[                 literal bracket
 *   {star|binary}      gender token, e.g. {Partner*innen|Partnerinnen und Partnern}
 */
import type { ContentConfig, Field, Input } from '#lib/schema/content.ts';

/** `[…]` not preceded by a backslash and not followed by "(" (a Markdown link). */
export const PLACEHOLDER_RE = /(?<!\\)\[([^[\]\n]+)\](?!\()/g;
/** `{star|binary}` not preceded by a backslash. */
export const GENDER_RE = /(?<!\\)\{([^{}|\n]*)\|([^{}\n]*)\}/g;

/** Built-in placeholder → pseudo variable id. */
export const BUILTIN_PLACEHOLDERS: Record<string, string> = { Version: 'version' };

export interface Placeholder {
	kind: 'var' | 'input' | 'append';
	/** label as written (trimmed, without "+") */
	label: string;
	/** var: variable id; input: slug of the label; append: 'append' */
	id: string;
	offset: number;
	/** full match incl. brackets */
	raw: string;
}

/** "Link zur Tool-Liste" → "link-zur-tool-liste", "Häufigkeit" → "haeufigkeit". */
export function slug(label: string): string {
	return label
		.toLowerCase()
		.replace(/ä/g, 'ae')
		.replace(/ö/g, 'oe')
		.replace(/ü/g, 'ue')
		.replace(/ß/g, 'ss')
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/** Variable placeholders of a config: label → variable id (incl. built-ins). */
export function variablePlaceholders(
	config: Pick<ContentConfig, 'variables'>
): Map<string, string> {
	const map = new Map(Object.entries(BUILTIN_PLACEHOLDERS));
	for (const v of config.variables) if (v.placeholder) map.set(v.placeholder.trim(), v.id);
	return map;
}

/** All placeholders in a text, in order. */
export function scanPlaceholders(text: string, vars: Map<string, string>): Placeholder[] {
	const out: Placeholder[] = [];
	for (const m of text.matchAll(PLACEHOLDER_RE)) {
		const body = m[1].trim();
		const offset = m.index!;
		if (body.startsWith('+')) {
			out.push({ kind: 'append', label: body.slice(1).trim(), id: 'append', offset, raw: m[0] });
			continue;
		}
		const varId = vars.get(body);
		if (varId) out.push({ kind: 'var', label: body, id: varId, offset, raw: m[0] });
		else out.push({ kind: 'input', label: body, id: slug(body), offset, raw: m[0] });
	}
	return out;
}

/** `fields` entry → normalised input. */
export function toInput(label: string, field: Field | undefined): Input {
	if (field === undefined) return { type: 'text', label };
	if (typeof field === 'string') return { type: field, label };
	if (Array.isArray(field)) return { type: 'select', label, options: field };
	const type = field.type ?? (field.options ? 'select' : 'text');
	return {
		type,
		label,
		...(field.options ? { options: field.options } : {}),
		...(field.default !== undefined ? { default: field.default } : {}),
		...(field.example !== undefined ? { example: field.example } : {})
	};
}

/**
 * Value of a `list` field: one entry per line → „A, B, C“. Lines are trimmed, empty lines dropped
 * and a separator the user typed at the end of a line („Tool A,“) is not doubled. Commas inside a
 * line stay as they are; a single line is only trimmed.
 */
export function joinLines(value: string): string {
	return value
		.split(/\r?\n/)
		.map((line) =>
			line
				.trim()
				.replace(/\s*[,;]$/, '')
				.trim()
		)
		.filter((line) => line !== '')
		.join(', ');
}
