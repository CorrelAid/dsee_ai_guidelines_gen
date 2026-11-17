/**
 * Owner: Stream A (schema/validation). Signature is CONTRACT.
 * Cross-reference checks Zod can't express. Used by the Vite plugin (fails build) and scripts/check-content.ts (CI).
 *
 * Runs on the schema-validated config BEFORE tokenizing, so the gender lint sees the raw strings.
 *
 * Path format:
 *   "<section>.<block>.<field>"            block (ids are unique per section, subsections are not part of the path)
 *   "<section>.<block>.<variant>.<field>"  variant / list item
 *   "<section>.<field>", "<section>/<subsection>.<field>"
 *   "variables.<id>.<field>", "meta.<field>", "links[<i>].<field>", "ui.<key>"
 */
import type { Block, Condition, ContentConfig, Input, Section } from '#lib/schema/content.ts';
import { walkBlocks } from '#lib/engine/compile.ts';
import { findConditionCycle } from '#lib/engine/resolve.ts';

export interface ContentError {
	/** e.g. "grundregeln.weitere-tools.when" */
	path: string;
	message: string;
}

// ---------- helpers ----------

/** Same token syntax as tokenize.ts. */
const TOKEN_RE = /\{\{([^{}]*)\}\}/g;
const VAR_RE = /^[a-zA-Z][a-zA-Z0-9]*$/;
/** Variables that are always available besides the declared ones. */
const BUILTIN_VARS = new Set(['version']);

/**
 * Raw gender forms that must be written as {{g:star|binary}} (G12).
 * A letter must precede the marker so Markdown emphasis like "**in**" is not flagged.
 */
const RAW_GENDER: { re: RegExp; what: string }[] = [
	{ re: /\p{L}\*innen/u, what: '"*innen"' },
	{ re: /\p{L}:innen/u, what: '":innen"' },
	{ re: /\p{L}\*in(?!\p{L})/u, what: '"*in"' },
	{ re: /\p{L}:in(?!\p{L})/u, what: '":in"' }
];

/** Variable whose option labels demonstrate the raw forms; exempt from the gender lint. */
const GENDER_STYLE_VAR = 'genderStyle';

/** Local ref walker (stream B owns conditionRefs; this avoids depending on its implementation). */
function refsOf(cond: Condition, out = { selection: [] as string[], values: [] as string[] }) {
	if ('selected' in cond) out.selection.push(cond.selected);
	else if ('notSelected' in cond) out.selection.push(cond.notSelected);
	else if ('equals' in cond) out.values.push(cond.equals.ref);
	else if ('all' in cond) cond.all.forEach((c) => refsOf(c, out));
	else if ('any' in cond) cond.any.forEach((c) => refsOf(c, out));
	else if ('not' in cond) refsOf(cond.not, out);
	return out;
}

/** Collects equals clauses with their values, for option checks. */
function equalsOf(cond: Condition, out: { ref: string; value: unknown }[] = []) {
	if ('equals' in cond) out.push(cond.equals);
	else if ('all' in cond) cond.all.forEach((c) => equalsOf(c, out));
	else if ('any' in cond) cond.any.forEach((c) => equalsOf(c, out));
	else if ('not' in cond) equalsOf(cond.not, out);
	return out;
}

function duplicates(ids: string[]): string[] {
	const seen = new Set<string>();
	const dup = new Set<string>();
	for (const id of ids) (seen.has(id) ? dup : seen).add(id);
	return [...dup];
}

interface TextSpec {
	path: string;
	text: string;
	/** tokenized texts can use tokens; other strings (labels, help) are only linted */
	tokens: boolean;
	/** inputs usable via {{input:x}} in this text; undefined = none allowed */
	inputs?: Record<string, Input>;
}

/** Every human-readable string in the config, with its path. */
function collectTexts(config: ContentConfig): TextSpec[] {
	const out: TextSpec[] = [];
	const add = (
		path: string,
		text: string | undefined,
		tokens = false,
		inputs?: TextSpec['inputs']
	) => {
		if (text !== undefined) out.push({ path, text, tokens, inputs });
	};
	const addInputs = (base: string, inputs: Record<string, Input> | undefined) => {
		for (const [id, inp] of Object.entries(inputs ?? {})) {
			add(`${base}.inputs.${id}.label`, inp.label);
			add(`${base}.inputs.${id}.placeholder`, inp.placeholder);
			inp.options?.forEach((o, i) => add(`${base}.inputs.${id}.options[${i}]`, o));
		}
	};

	const m = config.meta;
	add('meta.documentTitle', m.documentTitle, true);
	add('meta.disclaimer', m.disclaimer, true);
	add('meta.footerNote', m.footerNote, true);

	for (const v of config.variables) {
		const p = `variables.${v.id}`;
		add(`${p}.label`, v.label);
		add(`${p}.gapLabel`, v.gapLabel);
		add(`${p}.placeholder`, v.placeholder);
		add(`${p}.help`, v.help);
		// the gender-style choice shows the raw forms on purpose ("Sternchen (Partner*innen)")
		if (v.id !== GENDER_STYLE_VAR)
			v.options?.forEach((o) => add(`${p}.options.${o.value}.label`, o.label));
	}

	for (const s of config.sections) {
		add(`${s.id}.title`, s.title);
		add(`${s.id}.navTitle`, s.navTitle);
		add(`${s.id}.intro`, s.intro, true);
		add(`${s.id}.help`, s.help);
		for (const sub of s.subsections ?? []) {
			const p = `${s.id}/${sub.id}`;
			add(`${p}.title`, sub.title);
			add(`${p}.intro`, sub.intro, true);
			add(`${p}.help`, sub.help);
		}
		for (const { block: b } of walkBlocks(s)) {
			const p = `${s.id}.${b.id}`;
			add(`${p}.label`, b.label);
			add(`${p}.text`, b.text, true, b.inputs ?? {});
			add(`${p}.help`, b.help);
			add(`${p}.customLabel`, b.customLabel);
			add(`${p}.appendLabel`, b.appendLabel);
			add(`${p}.whenReason`, b.whenReason);
			add(`${p}.conflictMessage`, b.conflictMessage);
			addInputs(p, b.inputs);
			for (const v of b.variants ?? []) {
				add(`${p}.${v.id}.label`, v.label);
				add(`${p}.${v.id}.text`, v.text, true, v.inputs ?? {});
				add(`${p}.${v.id}.help`, v.help);
				addInputs(`${p}.${v.id}`, v.inputs);
			}
			for (const it of b.items ?? []) add(`${p}.${it.id}.text`, it.text, true);
		}
	}

	config.links.forEach((l, i) => {
		add(`links[${i}].title`, l.title);
		add(`links[${i}].group`, l.group);
		add(`links[${i}].description`, l.description);
	});
	for (const [k, v] of Object.entries(config.ui)) add(`ui.${k}`, v, k === 'intro');
	return out;
}

// ---------- validation ----------

export function validateContent(config: ContentConfig): ContentError[] {
	const errors: ContentError[] = [];
	const err = (path: string, message: string) => errors.push({ path, message });

	// --- id uniqueness ---
	for (const id of duplicates(config.sections.map((s) => s.id)))
		err(id, `section id "${id}" is used more than once`);
	for (const id of duplicates(config.variables.map((v) => v.id)))
		err(`variables.${id}`, `variable id "${id}" is used more than once`);

	/** selectable refs: "s.b" → block, "s.b.v" → variant/item */
	const selectable = new Set<string>();
	/** input paths for equals: "s.b.input", "s.b.v.input" */
	const inputPaths = new Map<string, Input>();
	const blocks: { section: Section; block: Block; path: string }[] = [];

	for (const s of config.sections) {
		for (const id of duplicates((s.subsections ?? []).map((x) => x.id)))
			err(`${s.id}/${id}`, `subsection id "${id}" is used more than once in section "${s.id}"`);

		const blockIds = [...walkBlocks(s)].map((x) => x.block.id);
		for (const id of duplicates(blockIds))
			err(
				`${s.id}.${id}`,
				`block id "${id}" is used more than once in section "${s.id}" (ids must be unique across subsections and children)`
			);

		for (const { block: b } of walkBlocks(s)) {
			const p = `${s.id}.${b.id}`;
			blocks.push({ section: s, block: b, path: p });
			selectable.add(p);
			const subIds = [...(b.variants ?? []), ...(b.items ?? [])].map((x) => x.id);
			for (const id of duplicates(subIds))
				err(`${p}.${id}`, `variant/item id "${id}" is used more than once in block "${p}"`);
			for (const id of subIds) selectable.add(`${p}.${id}`);
			for (const [id, inp] of Object.entries(b.inputs ?? {})) inputPaths.set(`${p}.${id}`, inp);
			for (const v of b.variants ?? [])
				for (const [id, inp] of Object.entries(v.inputs ?? {}))
					inputPaths.set(`${p}.${v.id}.${id}`, inp);
		}
	}

	const variables = new Map(config.variables.map((v) => [v.id, v]));

	// --- per block ---
	for (const { block: b, path: p } of blocks) {
		const variantIds = new Set((b.variants ?? []).map((v) => v.id));

		if (b.when) {
			const { selection, values } = refsOf(b.when);
			for (const ref of selection)
				if (!selectable.has(ref))
					err(
						`${p}.when`,
						`unknown ref "${ref}" (expected "section.block" or "section.block.variant")`
					);
				else if (ref === p || ref.startsWith(`${p}.`))
					err(`${p}.when`, `block refers to itself ("${ref}")`);
			for (const ref of values)
				if (!variables.has(ref) && !inputPaths.has(ref))
					err(
						`${p}.when`,
						`equals.ref "${ref}" is neither a variable nor a declared input ("section.block[.variant].input")`
					);
			for (const eq of equalsOf(b.when)) {
				const opts =
					variables.get(eq.ref)?.options?.map((o) => o.value) ?? inputPaths.get(eq.ref)?.options;
				if (opts && !opts.includes(String(eq.value)))
					err(
						`${p}.when`,
						`equals value "${eq.value}" is not an option of "${eq.ref}" (${opts.join(', ')})`
					);
			}
		}

		for (const ref of b.conflictsWith ?? []) {
			if (!selectable.has(ref)) err(`${p}.conflictsWith`, `unknown ref "${ref}"`);
			else if (ref === p) err(`${p}.conflictsWith`, 'block conflicts with itself');
		}

		if (b.type === 'oneOf' && typeof b.default === 'string' && !variantIds.has(b.default))
			err(`${p}.default`, `default "${b.default}" is not a variant of this block`);
		if (b.type === 'anyOf' && Array.isArray(b.default)) {
			for (const d of b.default)
				if (!variantIds.has(d))
					err(`${p}.default`, `default "${d}" is not a variant of this block`);
			for (const d of duplicates(b.default))
				err(`${p}.default`, `default "${d}" is listed more than once`);
		}

		if (b.type === 'anyOf') {
			const n = b.variants?.length ?? 0;
			if (b.min !== undefined && b.max !== undefined && b.min > b.max)
				err(`${p}.min`, `min (${b.min}) is greater than max (${b.max})`);
			if (b.max !== undefined && b.max > n)
				err(`${p}.max`, `max (${b.max}) is greater than the number of variants (${n})`);
			if (b.min !== undefined && b.min > n)
				err(`${p}.min`, `min (${b.min}) is greater than the number of variants (${n})`);
		}

		if (b.whenFalse === 'disable' && !b.whenReason?.trim())
			err(`${p}.whenReason`, 'whenFalse: disable needs a whenReason');
		if (b.whenFalse && !b.when) err(`${p}.whenFalse`, 'whenFalse without when has no effect');

		for (const [base, inputs] of [
			[p, b.inputs] as const,
			...(b.variants ?? []).map((v) => [`${p}.${v.id}`, v.inputs] as const)
		])
			for (const [id, inp] of Object.entries(inputs ?? {})) {
				if (inp.type === 'select' && !inp.options?.length)
					err(`${base}.inputs.${id}.options`, 'select input needs options');
				if (inp.type !== 'select' && inp.options)
					err(`${base}.inputs.${id}.options`, 'options are only allowed on select inputs');
				if (
					inp.type === 'select' &&
					inp.default !== undefined &&
					!inp.options?.includes(String(inp.default))
				)
					err(`${base}.inputs.${id}.default`, `default "${inp.default}" is not one of the options`);
			}
	}

	// --- variables ---
	for (const v of config.variables) {
		const p = `variables.${v.id}`;
		if (v.type === 'radio' && !v.options?.length)
			err(`${p}.options`, 'radio variable needs options');
		if (
			v.type === 'radio' &&
			v.default !== undefined &&
			!v.options?.some((o) => o.value === v.default)
		)
			err(`${p}.default`, `default "${v.default}" is not one of the options`);
		if (
			v.type === 'date' &&
			v.default !== undefined &&
			v.default !== 'today' &&
			!/^\d{4}-\d{2}-\d{2}$/.test(v.default)
		)
			err(`${p}.default`, `date default must be "today" or yyyy-mm-dd, got "${v.default}"`);
	}

	// --- migrations ---
	for (const [from, to] of Object.entries(config.meta.migrations?.renamed ?? {})) {
		if (!selectable.has(to))
			err(`meta.migrations.renamed.${from}`, `rename target "${to}" does not exist`);
		if (selectable.has(from))
			err(`meta.migrations.renamed.${from}`, `renamed id "${from}" still exists in the config`);
	}

	// --- texts: tokens + gender lint ---
	for (const t of collectTexts(config)) {
		// lint the raw string with all {{…}} tokens blanked out
		const bare = t.text.replace(TOKEN_RE, ' ');
		for (const { re, what } of RAW_GENDER) {
			const m = re.exec(bare);
			if (m)
				err(
					t.path,
					`raw gender form ${what} in "…${bare.slice(Math.max(0, m.index - 15), m.index + 15).trim()}…"; use {{g:Partner*innen|Partnerinnen und Partner}}`
				);
		}
		if (!t.tokens) continue;

		let appends = 0;
		for (const [, body] of t.text.matchAll(TOKEN_RE)) {
			const s = body.trim();
			if (s === 'append') appends++;
			else if (s.startsWith('input:')) {
				const id = s.slice('input:'.length);
				if (!t.inputs)
					err(t.path, `{{input:${id}}} is not allowed here (inputs only in block or variant text)`);
				else if (!(id in t.inputs))
					err(t.path, `{{input:${id}}} is not declared in this block's/variant's inputs`);
			} else if (VAR_RE.test(s) && !variables.has(s) && !BUILTIN_VARS.has(s))
				err(t.path, `{{${s}}} is not a declared variable`);
		}
		if (appends > 1) err(t.path, `{{append}} may appear at most once per text (found ${appends})`);
	}

	// Cycle check needs resolvable refs, so only run it on otherwise valid content.
	if (errors.length === 0) {
		const cycle = findConditionCycle(config);
		if (cycle) err(`${cycle[0]}.when`, `cyclic condition: ${cycle.join(' → ')}`);
	}

	return errors;
}
