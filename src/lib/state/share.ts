/**
 * Share links (#23): the settings as readable query parameters, only where they differ from the
 * defaults of the content version they were made with. The address bar always shows the current
 * state (kept in sync by the root layout), so the URL itself can be bookmarked or passed on.
 *
 *   …/?v=0.12.1&orgName=Testverein+e.V.&praeambel.zweck=0&grundregeln.weitere-tools=nur-liste
 *
 * | key                                   | value                                              |
 * | ------------------------------------- | -------------------------------------------------- |
 * | `v`                                   | content version; marks the query as settings       |
 * | variable id (`orgName`, …)            | text; `date` only if it isn't the sender's today   |
 * | `section.block`                       | on/off block `1`/`0`; choose one: option id;       |
 * |                                       | choose many: option ids separated by `,`           |
 * | `section.block.input`,                | text of an input field                             |
 * | `section.block.option.input`          |                                                    |
 * | `section.block[]` (repeated)          | one own entry of a list                            |
 * | `section.block~`                      | text of the [+Label] addition                      |
 * | `footerNote`                          | `0` = without the „Erstellt mit …“ note            |
 * | `primary`                             | accent colour                                      |
 *
 * Values are percent-encoded with `+` for spaces (as in forms). The logo is never included (a
 * data URL is far too big). The offline cache ignores the query (vite.config.ts).
 *
 * Missing keys mean "default": decodeState() returns a partial state, and migrateState() fills
 * the rest from the current content and handles renamed or removed ids, unknown keys and links
 * from older content versions (notices, changelog) like any saved state.
 */
import { defaultState, indexConfig } from '#lib/engine/state.ts';
import { isChoice, type ContentConfig } from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';

const LIST = '[]';
const APPEND = '~';

/** Percent-encoding that keeps commas, colons and slashes readable; spaces become `+`. */
function enc(s: string): string {
	return encodeURIComponent(s)
		.replace(/%20/g, '+')
		.replace(/%2C/g, ',')
		.replace(/%3A/g, ':')
		.replace(/%2F/g, '/')
		.replace(/%40/g, '@');
}

function dec(s: string): string {
	try {
		return decodeURIComponent(s.replace(/\+/g, ' '));
	} catch {
		throw new Error('Der Link ist unvollständig oder beschädigt.');
	}
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The query for a state, without '?'. `today` is the sender's date (ISO), so `date` is left out when unchanged. */
export function encodeState(state: AppState, config: ContentConfig, today: string): string {
	const d = defaultState(config, today);
	const out: string[] = [`v=${enc(state.configVersion)}`];
	const put = (key: string, value: string) => out.push(`${key}=${enc(value)}`);

	for (const [id, value] of Object.entries(state.variables))
		if (value !== (d.variables as Record<string, string>)[id]) put(id, value);
	for (const [ref, value] of Object.entries(state.selections)) {
		if (same(value, d.selections[ref])) continue;
		put(
			ref,
			value === true ? '1' : value === false ? '0' : Array.isArray(value) ? value.join(',') : value
		);
	}
	for (const [path, value] of Object.entries(state.inputs))
		if (value !== (d.inputs[path] ?? '')) put(path, value);
	for (const [ref, items] of Object.entries(state.customItems))
		for (const item of items) put(ref + LIST, item);
	for (const [ref, text] of Object.entries(state.appends)) if (text) put(ref + APPEND, text);
	if (!state.options.footerNote) put('footerNote', '0');
	if (state.branding.primary) put('primary', state.branding.primary);
	return out.join('&');
}

/** Key/value pairs of a query (with or without '?'), in order. */
function pairs(search: string): [string, string][] {
	return search
		.replace(/^\?/, '')
		.split('&')
		.filter(Boolean)
		.map((p) => {
			const i = p.indexOf('=');
			return i < 0 ? [dec(p), ''] : [dec(p.slice(0, i)), dec(p.slice(i + 1))];
		});
}

/** true if a URL query (with or without '?') holds settings: it has a `v=` parameter. */
export function isShareQuery(search: string): boolean {
	return /^\??(?:[^&]*&)*v=/.test(search);
}

/** Current ref for a ref from an older content version (meta.migrations.renamed, longest match). */
function currentRef(config: ContentConfig, ref: string): string {
	const renamed = Object.entries(config.meta.migrations?.renamed ?? {}).sort(
		(a, b) => b[0].length - a[0].length
	);
	for (const [from, to] of renamed)
		if (ref === from || ref.startsWith(`${from}.`)) return to + ref.slice(from.length);
	return ref;
}

/**
 * The raw (partial) settings of a share query, for migrateState(). Keys are sorted by their
 * shape; the block's kind (looked up through renames) decides how a selection value is read.
 * Throws with a German message if the fragment is not a share link or is damaged.
 */
export function decodeState(search: string, config: ContentConfig): unknown {
	if (!isShareQuery(search)) throw new Error('Das ist kein Link mit Einstellungen.');
	const { blocks } = indexConfig(config);
	const variableIds = new Set([
		...config.variables.map((v) => v.id),
		'orgName',
		'responsibleRole',
		'genderStyle',
		'date'
	]);
	const variables: Record<string, string> = {};
	const selections: Record<string, unknown> = {};
	const inputs: Record<string, string> = {};
	const customItems: Record<string, string[]> = {};
	const appends: Record<string, string> = {};
	const raw: Record<string, unknown> = {
		configId: config.meta.id,
		variables,
		selections,
		inputs,
		customItems,
		appends
	};

	for (const [key, value] of pairs(search)) {
		if (key === 'v') raw.configVersion = value;
		else if (key === 'footerNote') raw.options = { footerNote: value !== '0' };
		else if (key === 'primary') raw.branding = { primary: value, logo: null };
		else if (key.endsWith(LIST)) (customItems[key.slice(0, -LIST.length)] ??= []).push(value);
		else if (key.endsWith(APPEND)) appends[key.slice(0, -APPEND.length)] = value;
		else if (!key.includes('.') || variableIds.has(key)) variables[key] = value;
		else if (key.split('.').length > 2) inputs[key] = value;
		else {
			const block = blocks.get(currentRef(config, key))?.block;
			if (block && isChoice(block) && block.choose === 'many')
				selections[key] = value ? value.split(',').map((s) => s.trim()) : [];
			else if (block && !isChoice(block))
				selections[key] = value === '1' ? true : value === '0' ? false : value;
			else selections[key] = value;
		}
	}
	return raw;
}
