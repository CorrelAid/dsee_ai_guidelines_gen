/** State defaults, migration and section reset. Pure functions, no browser APIs. */
import {
	isChoice,
	type Block,
	type ChoiceOption,
	type ContentConfig,
	type Field,
	type Input
} from '#lib/schema/content.ts';
import { GenderStyleSchema, type AppState } from '#lib/schema/state.ts';
import { compareSemver } from '#lib/engine/changelog.ts';
import { walkBlocks } from '#lib/engine/compile.ts';
import { scanPlaceholders, toInput, variablePlaceholders } from '#lib/engine/placeholders.ts';

// ---------- config index (shared with resolve.ts and the UI) ----------

export interface BlockInfo {
	/** "section.block" */
	ref: string;
	sectionId: string;
	subsectionId: string | null;
	/** null = top level of section/subsection; otherwise the parent block ref ("section.block") */
	parentBlock: string | null;
	/** set when the block is a child of an option: the option id */
	parentOption: string | null;
	block: Block;
}

export interface ConfigIndex {
	blocks: Map<string, BlockInfo>;
	/** "section.block.input" | "section.block.option.input" → input (derived from [Label] + fields) */
	inputs: Map<string, Input>;
	/** owner ref ("section.block" | "section.block.option") → its inputs by id, in text order */
	inputsByOwner: Map<string, Record<string, Input>>;
	/** owner ref → label of its [+Label] addition */
	appends: Map<string, string>;
	/** "section.block.option" → option */
	options: Map<string, { block: BlockInfo; option: ChoiceOption }>;
}

const indexCache = new WeakMap<ContentConfig, ConfigIndex>();

/** Block, option and input lookup tables for a config (cached per config object). */
export function indexConfig(config: ContentConfig): ConfigIndex {
	const cached = indexCache.get(config);
	if (cached) return cached;
	const vars = variablePlaceholders(config);
	const blocks = new Map<string, BlockInfo>();
	const inputs = new Map<string, Input>();
	const inputsByOwner = new Map<string, Record<string, Input>>();
	const appends = new Map<string, string>();
	const options = new Map<string, { block: BlockInfo; option: ChoiceOption }>();

	const scan = (
		owner: string,
		text: string | undefined,
		fields: (Record<string, Field> | undefined)[]
	) => {
		if (text === undefined) return;
		for (const p of scanPlaceholders(text, vars)) {
			if (p.kind === 'append') appends.set(owner, p.label);
			if (p.kind !== 'input') continue;
			const field = fields.find((f) => f?.[p.label] !== undefined)?.[p.label];
			const input = toInput(p.label, field);
			inputs.set(`${owner}.${p.id}`, input);
			const rec = inputsByOwner.get(owner) ?? {};
			rec[p.id] = input;
			inputsByOwner.set(owner, rec);
		}
	};

	for (const section of config.sections) {
		for (const { block, parent, subsection } of walkBlocks(section)) {
			const ref = `${section.id}.${block.id}`;
			const [pBlock, pOption] = parent ? parent.split('.') : [null, null];
			const info: BlockInfo = {
				ref,
				sectionId: section.id,
				subsectionId: subsection,
				parentBlock: pBlock ? `${section.id}.${pBlock}` : null,
				parentOption: pOption ?? null,
				block
			};
			blocks.set(ref, info);
			scan(ref, block.text, [block.fields]);
			if (isChoice(block))
				for (const o of block.options) {
					options.set(`${ref}.${o.id}`, { block: info, option: o });
					scan(`${ref}.${o.id}`, o.text, [o.fields, block.fields]);
				}
		}
	}
	const index = { blocks, inputs, inputsByOwner, appends, options };
	indexCache.set(config, index);
	return index;
}

/** Config default selection of a block; undefined for required blocks (never stored). */
export function defaultSelection(block: Block): boolean | string | string[] | undefined {
	if (!isChoice(block)) return block.required ? undefined : block.default !== false;
	if (block.choose === 'one')
		return typeof block.default === 'string' ? block.default : block.options[0]?.id;
	return Array.isArray(block.default) ? [...block.default] : [];
}

/** Readable name of a ref for messages: option label (or block label) / block label / variable label. */
export function refLabel(config: ContentConfig, ref: string): string {
	const index = indexConfig(config);
	const opt = index.options.get(ref);
	if (opt) return opt.option.label ?? opt.block.block.label;
	const block = index.blocks.get(ref);
	if (block) return block.block.label;
	return config.variables.find((v) => v.id === ref)?.label ?? ref;
}

// ---------- defaults ----------

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(s: string): boolean {
	if (!ISO_DATE.test(s)) return false;
	const d = new Date(`${s}T00:00:00Z`);
	return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/**
 * true for a date that follows the current day until it is set by hand (`default: today`, and the
 * built-in `date` without a definition). Its stored value is '' while it follows the day.
 */
export function followsToday(config: ContentConfig, id: string): boolean {
	const def = config.variables.find((v) => v.id === id);
	return def ? def.type === 'date' && def.default === 'today' : id === 'date';
}

/** The state with every date that follows the day (stored as '') set to `today` (ISO yyyy-mm-dd). */
export function withToday(state: AppState, config: ContentConfig, today: string): AppState {
	const vars = state.variables as Record<string, string>;
	const auto = Object.keys(vars).filter((id) => vars[id] === '' && followsToday(config, id));
	if (!auto.length) return state;
	const variables = { ...state.variables };
	for (const id of auto) (variables as Record<string, string>)[id] = today;
	return { ...state, variables };
}

function defaultVariables(config: ContentConfig): AppState['variables'] {
	const vars: Record<string, string> = {};
	for (const v of config.variables) vars[v.id] = v.default === 'today' ? '' : (v.default ?? '');
	return {
		...vars,
		orgName: vars.orgName ?? '',
		responsibleRole: vars.responsibleRole ?? '',
		genderStyle: GenderStyleSchema.safeParse(vars.genderStyle).success
			? (vars.genderStyle as AppState['variables']['genderStyle'])
			: 'star',
		date: vars.date ?? ''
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
		if (input.default !== undefined) inputVals[path] = input.default;
	}
	return { selections, inputs: inputVals };
}

/** Full state with every config default filled in. A date that follows the day is '' (see followsToday). */
export function defaultState(config: ContentConfig): AppState {
	return {
		configId: config.meta.id,
		configVersion: config.meta.version,
		variables: defaultVariables(config),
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
 * Accepts anything (decoded share link or localStorage blob). Applies meta.migrations.renamed,
 * drops unknown keys/ids/invalid values with a notice, fills missing keys from defaults.
 * Throws only if `raw` is not an object or configId differs.
 */
export function migrateState(raw: unknown, config: ContentConfig): MigrationResult {
	if (!isRecord(raw)) throw new Error('Die Einstellungen sind kein gültiges Objekt.');
	if (raw.configId !== config.meta.id)
		throw new Error(
			`Die Einstellungen gehören zu „${String(raw.configId)}“, nicht zu „${config.meta.id}“.`
		);

	const notices: string[] = [];
	const state = defaultState(config);
	const { blocks, inputs, appends } = indexConfig(config);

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
		// '' = no date yet (or, for a date that follows the day: today)
		else if (ok && (def?.type === 'date' || id === 'date'))
			ok = value === '' || isIsoDate(value as string);
		if (ok) (state.variables as Record<string, string>)[id] = value as string;
		else invalid(id);
	}

	// selections
	const rawSel = renameKeys(raw.selections, 'selections');
	for (const [ref, value] of Object.entries(rawSel)) {
		const info = blocks.get(ref);
		const b = info?.block;
		if (!b || (!isChoice(b) && b.required)) {
			dropped(ref);
			continue;
		}
		if (!isChoice(b)) {
			if (typeof value === 'boolean') state.selections[ref] = value;
			else invalid(ref);
			continue;
		}
		/** renamed option id within this block, or null if it no longer exists here */
		const optionId = (id: string): string | null => {
			const full = rename(`${ref}.${id}`);
			if (!full.startsWith(`${ref}.`)) return null;
			const rest = full.slice(ref.length + 1);
			return b.options.some((o) => o.id === rest) ? rest : null;
		};
		if (b.choose === 'one') {
			const id = typeof value === 'string' ? optionId(value) : null;
			if (id) state.selections[ref] = id;
			else invalid(ref);
		} else if (Array.isArray(value)) {
			const ids: string[] = [];
			for (const x of value) {
				const id = typeof x === 'string' ? optionId(x) : null;
				if (id === null) dropped(`${ref}.${String(x)}`);
				else if (!ids.includes(id)) ids.push(id);
			}
			state.selections[ref] = b.options.filter((o) => ids.includes(o.id)).map((o) => o.id);
		} else invalid(ref);
	}

	// inputs
	for (const [path, value] of Object.entries(renameKeys(raw.inputs, 'inputs'))) {
		const def = inputs.get(path);
		if (!def) {
			dropped(path);
			continue;
		}
		if (
			typeof value !== 'string' ||
			(def.type === 'select' && value !== '' && !def.options?.includes(value))
		)
			invalid(path);
		else state.inputs[path] = value;
	}

	// own entries of choice blocks
	for (const [ref, value] of Object.entries(renameKeys(raw.customItems, 'customItems'))) {
		const b = blocks.get(ref)?.block;
		if (!b) {
			dropped(ref);
			continue;
		}
		if (!isChoice(b) || b.allowCustom === undefined) {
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

	// appends ([+Label])
	for (const [ref, value] of Object.entries(renameKeys(raw.appends, 'appends'))) {
		if (!appends.has(ref)) dropped(ref);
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
