/** Owner: Stream B (engine). Signatures are CONTRACT. Pure functions, no browser APIs. */
import type { Block, ContentConfig, Input } from '#lib/schema/content.ts';
import { GenderStyleSchema, type AppState } from '#lib/schema/state.ts';
import { walkBlocks } from '#lib/engine/compile.ts';

// ---------- config index (shared with resolve.ts) ----------

export interface BlockInfo {
	/** "section.block" */
	ref: string;
	sectionId: string;
	/** null = top level of section/subsection; otherwise the parent block ref ("section.block") */
	parentBlock: string | null;
	/** set when the block is a child of a variant: the variant id */
	parentVariant: string | null;
	block: Block;
}

export interface ConfigIndex {
	blocks: Map<string, BlockInfo>;
	/** "section.block.input" | "section.block.variant.input" → input declaration */
	inputs: Map<string, Input>;
}

const indexCache = new WeakMap<ContentConfig, ConfigIndex>();

/** Block and input lookup tables for a config (cached per config object). */
export function indexConfig(config: ContentConfig): ConfigIndex {
	const cached = indexCache.get(config);
	if (cached) return cached;
	const blocks = new Map<string, BlockInfo>();
	const inputs = new Map<string, Input>();
	for (const section of config.sections) {
		for (const { block, parent } of walkBlocks(section)) {
			const ref = `${section.id}.${block.id}`;
			const [pBlock, pVariant] = parent ? parent.split('.') : [null, null];
			blocks.set(ref, {
				ref,
				sectionId: section.id,
				parentBlock: pBlock ? `${section.id}.${pBlock}` : null,
				parentVariant: pVariant ?? null,
				block
			});
			for (const [id, input] of Object.entries(block.inputs ?? {}))
				inputs.set(`${ref}.${id}`, input);
			for (const v of block.variants ?? [])
				for (const [id, input] of Object.entries(v.inputs ?? {}))
					inputs.set(`${ref}.${v.id}.${id}`, input);
		}
	}
	const index = { blocks, inputs };
	indexCache.set(config, index);
	return index;
}

/** Config default selection of a block; undefined for fixed blocks (never stored). */
export function defaultSelection(block: Block): boolean | string | string[] | undefined {
	switch (block.type) {
		case 'toggle':
			return typeof block.default === 'boolean' ? block.default : false;
		case 'oneOf':
			return typeof block.default === 'string' ? block.default : block.variants?.[0]?.id;
		case 'anyOf':
			return Array.isArray(block.default) ? [...block.default] : [];
		case 'list':
			return (block.items ?? []).filter((it) => it.default !== false).map((it) => it.id);
		default:
			return undefined;
	}
}

// ---------- defaults ----------

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(s: string): boolean {
	if (!ISO_DATE.test(s)) return false;
	const d = new Date(`${s}T00:00:00Z`);
	return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function defaultVariables(config: ContentConfig, today: string): AppState['variables'] {
	const vars: Record<string, string> = {};
	for (const v of config.variables) {
		if (v.default === 'today' && v.type === 'date') vars[v.id] = today;
		else vars[v.id] = v.default ?? '';
	}
	return {
		...vars,
		orgName: vars.orgName ?? '',
		responsibleRole: vars.responsibleRole ?? '',
		genderStyle: GenderStyleSchema.safeParse(vars.genderStyle).success
			? (vars.genderStyle as AppState['variables']['genderStyle'])
			: 'star',
		date: vars.date || today
	};
}

/** Selections and input defaults of the blocks whose ref starts with `prefix` (all if omitted). */
function blockDefaults(
	config: ContentConfig,
	prefix?: string
): Pick<AppState, 'selections' | 'inputs'> {
	const { blocks, inputs } = indexConfig(config);
	const selections: AppState['selections'] = {};
	const inputVals: AppState['inputs'] = {};
	for (const [ref, info] of blocks) {
		if (prefix && !ref.startsWith(prefix)) continue;
		const sel = defaultSelection(info.block);
		if (sel !== undefined) selections[ref] = sel;
	}
	for (const [path, input] of inputs) {
		if (prefix && !path.startsWith(prefix)) continue;
		if (input.default !== undefined) inputVals[path] = String(input.default);
	}
	return { selections, inputs: inputVals };
}

/** Full state with every config default filled in. `today` is ISO yyyy-mm-dd (injected for testability). */
export function defaultState(config: ContentConfig, today: string): AppState {
	return {
		configId: config.meta.id,
		configVersion: config.meta.version,
		variables: defaultVariables(config, today),
		...blockDefaults(config),
		customItems: {},
		appends: {},
		options: { footerNote: true },
		branding: { primary: null, logo: null }
	};
}

// ---------- migration ----------

export interface MigrationResult {
	state: AppState;
	/** Human-readable German notices, e.g. dropped unknown keys, applied renames, older version. */
	notices: string[];
	/** true if the input configVersion is older than config.meta.version */
	outdated: boolean;
}

/** -1 / 0 / 1, or null if either side isn't x.y.z */
function compareSemver(a: string, b: string): number | null {
	const re = /^(\d+)\.(\d+)\.(\d+)$/;
	const ma = re.exec(a);
	const mb = re.exec(b);
	if (!ma || !mb) return null;
	for (let i = 1; i <= 3; i++) {
		const d = Number(ma[i]) - Number(mb[i]);
		if (d !== 0) return Math.sign(d);
	}
	return 0;
}

const isRecord = (x: unknown): x is Record<string, unknown> =>
	typeof x === 'object' && x !== null && !Array.isArray(x);

const KNOWN_TOP = new Set([
	'configId',
	'configVersion',
	'variables',
	'selections',
	'inputs',
	'customItems',
	'appends',
	'options',
	'branding'
]);

/**
 * Accepts anything (parsed settings file or localStorage blob). Applies meta.migrations.renamed,
 * drops unknown keys/ids/invalid values with a notice, fills missing keys from defaults.
 * Throws only if `raw` is not an object or configId differs.
 */
export function migrateState(raw: unknown, config: ContentConfig, today: string): MigrationResult {
	if (!isRecord(raw)) throw new Error('Die Einstellungen sind kein gültiges Objekt.');
	if (raw.configId !== config.meta.id)
		throw new Error(
			`Die Einstellungen gehören zu „${String(raw.configId)}“, nicht zu „${config.meta.id}“.`
		);

	const notices: string[] = [];
	const state = defaultState(config, today);
	const { blocks, inputs } = indexConfig(config);

	// version
	let outdated = false;
	const version = typeof raw.configVersion === 'string' ? raw.configVersion : '';
	const cmp = compareSemver(version, config.meta.version);
	if (cmp === null) {
		outdated = true;
		notices.push(
			`Die Versionsangabe „${version}“ ist ungültig; die Einstellungen wurden für Version ${config.meta.version} übernommen.`
		);
	} else if (cmp < 0) {
		outdated = true;
		notices.push(
			`Die Einstellungen stammen aus Version ${version}. Aktuell ist Version ${config.meta.version}; bitte prüft die Änderungen.`
		);
	} else if (cmp > 0) {
		notices.push(
			`Die Einstellungen stammen aus einer neueren Version (${version}) als dieser Generator (${config.meta.version}).`
		);
	}

	for (const key of Object.keys(raw))
		if (!KNOWN_TOP.has(key)) notices.push(`Unbekannter Eintrag „${key}“ wurde ignoriert.`);

	// renames: longest matching old ref wins, prefix match on ref segments
	const renamed = Object.entries(config.meta.migrations?.renamed ?? {}).sort(
		(a, b) => b[0].length - a[0].length
	);
	const usedRenames = new Set<string>();
	const rename = (ref: string): string => {
		for (const [from, to] of renamed) {
			if (ref === from || ref.startsWith(`${from}.`)) {
				usedRenames.add(from);
				return to + ref.slice(from.length);
			}
		}
		return ref;
	};
	const renameKeys = (rec: unknown, what: string): Record<string, unknown> => {
		if (rec === undefined) return {};
		if (!isRecord(rec)) {
			notices.push(`„${what}“ hatte ein ungültiges Format und wurde zurückgesetzt.`);
			return {};
		}
		const out: Record<string, unknown> = {};
		for (const [k, v] of Object.entries(rec)) out[rename(k)] = v;
		return out;
	};
	const dropped = (key: string) =>
		notices.push(`Die Einstellung „${key}“ gibt es nicht mehr und wurde entfernt.`);
	const invalid = (key: string) =>
		notices.push(`Ungültiger Wert für „${key}“ wurde auf den Standard zurückgesetzt.`);

	// variables
	if (raw.variables !== undefined && !isRecord(raw.variables)) invalid('variables');
	const rawVars = isRecord(raw.variables) ? raw.variables : {};
	const varDefs = new Map(config.variables.map((v) => [v.id, v]));
	for (const [id, value] of Object.entries(rawVars)) {
		const def = varDefs.get(id);
		const builtin =
			id === 'orgName' || id === 'responsibleRole' || id === 'genderStyle' || id === 'date';
		if (!def && !builtin) {
			dropped(id);
			continue;
		}
		let ok = typeof value === 'string';
		if (ok && id === 'genderStyle') ok = GenderStyleSchema.safeParse(value).success;
		else if (ok && def?.type === 'radio' && def.options)
			ok = def.options.some((o) => o.value === value);
		else if (ok && (def?.type === 'date' || id === 'date')) ok = isIsoDate(value as string);
		if (ok) (state.variables as Record<string, string>)[id] = value as string;
		else invalid(id);
	}

	// selections
	const rawSel = renameKeys(raw.selections, 'selections');
	for (const [ref, value] of Object.entries(rawSel)) {
		const info = blocks.get(ref);
		if (!info || info.block.type === 'fixed') {
			dropped(ref);
			continue;
		}
		const b = info.block;
		/** renamed variant/item id within this block, or null if it no longer exists here */
		const childId = (id: string): string | null => {
			const full = rename(`${ref}.${id}`);
			if (!full.startsWith(`${ref}.`)) return null;
			const rest = full.slice(ref.length + 1);
			const ids = b.type === 'list' ? b.items?.map((i) => i.id) : b.variants?.map((v) => v.id);
			return ids?.includes(rest) ? rest : null;
		};
		if (b.type === 'toggle') {
			if (typeof value === 'boolean') state.selections[ref] = value;
			else invalid(ref);
		} else if (b.type === 'oneOf') {
			const id = typeof value === 'string' ? childId(value) : null;
			if (id) state.selections[ref] = id;
			else invalid(ref);
		} else if (Array.isArray(value)) {
			const ids: string[] = [];
			for (const x of value) {
				const id = typeof x === 'string' ? childId(x) : null;
				if (id === null) dropped(`${ref}.${String(x)}`);
				else if (!ids.includes(id)) ids.push(id);
			}
			state.selections[ref] = ids;
		} else invalid(ref);
	}

	// inputs
	for (const [path, value] of Object.entries(renameKeys(raw.inputs, 'inputs'))) {
		const def = inputs.get(path);
		if (!def) {
			dropped(path);
			continue;
		}
		const str = typeof value === 'number' ? String(value) : value;
		if (
			typeof str !== 'string' ||
			(def.type === 'select' && str !== '' && !def.options?.includes(str))
		)
			invalid(path);
		else state.inputs[path] = str;
	}

	// custom list entries
	for (const [ref, value] of Object.entries(renameKeys(raw.customItems, 'customItems'))) {
		const b = blocks.get(ref)?.block;
		if (!b) {
			dropped(ref);
			continue;
		}
		if (b.type !== 'list' || !b.allowCustom) {
			notices.push(`Eigene Einträge sind bei „${ref}“ nicht mehr möglich und wurden entfernt.`);
			continue;
		}
		if (!Array.isArray(value)) {
			invalid(ref);
			continue;
		}
		const entries = value.filter((x): x is string => typeof x === 'string');
		if (entries.length !== value.length) invalid(ref);
		state.customItems[ref] = entries;
	}

	// appends
	for (const [ref, value] of Object.entries(renameKeys(raw.appends, 'appends'))) {
		if (!blocks.has(ref)) dropped(ref);
		else if (typeof value !== 'string') invalid(ref);
		else state.appends[ref] = value;
	}

	// options
	if (raw.options !== undefined) {
		if (isRecord(raw.options) && typeof raw.options.footerNote === 'boolean')
			state.options.footerNote = raw.options.footerNote;
		else invalid('options');
	}

	// branding
	if (raw.branding !== undefined) {
		if (!isRecord(raw.branding)) invalid('branding');
		else {
			const { primary, logo } = raw.branding;
			if (typeof primary === 'string') state.branding.primary = primary;
			else if (primary !== null && primary !== undefined) invalid('branding.primary');
			if (typeof logo === 'string' && logo.startsWith('data:image/')) state.branding.logo = logo;
			else if (logo !== null && logo !== undefined) invalid('branding.logo');
		}
	}

	for (const from of renamed.map(([f]) => f))
		if (usedRenames.has(from))
			notices.push(
				`„${from}“ heißt jetzt „${config.meta.migrations!.renamed![from]}“; die Auswahl wurde übernommen.`
			);

	return { state, notices, outdated };
}

/** State for one section reset to config defaults ("Abschnitt zurücksetzen"). */
export function resetSection(state: AppState, config: ContentConfig, sectionId: string): AppState {
	const prefix = `${sectionId}.`;
	const keep = <T>(rec: Record<string, T>): Record<string, T> =>
		Object.fromEntries(Object.entries(rec).filter(([k]) => !k.startsWith(prefix)));
	const defaults = blockDefaults(config, prefix);
	return {
		...state,
		selections: { ...keep(state.selections), ...defaults.selections },
		inputs: { ...keep(state.inputs), ...defaults.inputs },
		customItems: keep(state.customItems),
		appends: keep(state.appends)
	};
}
