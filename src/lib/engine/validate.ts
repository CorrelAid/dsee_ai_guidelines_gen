/**
 * Cross-reference checks Zod can't express. Used by the Vite plugin (fails build) and scripts/check-content.ts (CI).
 *
 * Runs on the schema-validated config BEFORE tokenizing, so the gender lint sees the raw strings.
 *
 * Path format:
 *   "<section>.<block>.<field>"            block (ids are unique per section, subsections are not part of the path)
 *   "<section>.<block>.<option>.<field>"   option
 *   "<section>.<field>", "<section>/<subsection>.<field>"
 *   "variables.<id>.<field>", "meta.<field>", "links[<i>].<field>", "ui.<key>"
 */
import {
	isChoice,
	type Block,
	type ContentConfig,
	type Field,
	type Section
} from '#lib/schema/content.ts';
import type { Changelog } from '#lib/schema/changelog.ts';
import { compareSemver } from '#lib/engine/changelog.ts';
import { compileCondition, walkBlocks } from '#lib/engine/compile.ts';
import { checkOperators, conditionRefs } from '#lib/engine/conditions.ts';
import { findConditionCycle } from '#lib/engine/resolve.ts';
import {
	BUILTIN_PLACEHOLDERS,
	GENDER_RE,
	scanPlaceholders,
	toInput,
	variablePlaceholders
} from '#lib/engine/placeholders.ts';

export interface ContentError {
	/** e.g. "grundregeln.weitere-tools.onlyIf" */
	path: string;
	message: string;
}

// ---------- helpers ----------

/**
 * Raw gender forms that must be written as {Partner*innen|Partnerinnen und Partner} (G12).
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

function duplicates(ids: string[]): string[] {
	const seen = new Set<string>();
	const dup = new Set<string>();
	for (const id of ids) (seen.has(id) ? dup : seen).add(id);
	return [...dup];
}

interface TextSpec {
	path: string;
	text: string;
	/** tokenized texts can use placeholders; other strings (labels, help) are only linted */
	tokens: boolean;
	/** block or option text: local inputs and [+Label] are allowed */
	local?: boolean;
}

/** Every human-readable string in the config, with its path. */
function collectTexts(config: ContentConfig): TextSpec[] {
	const out: TextSpec[] = [];
	const add = (path: string, text: string | undefined, tokens = false, local = false) => {
		if (text !== undefined) out.push({ path, text, tokens, local });
	};
	const addFields = (base: string, fields: Record<string, Field> | undefined) => {
		for (const [label, f] of Object.entries(fields ?? {})) {
			const input = toInput(label, f);
			input.options?.forEach((o, i) => add(`${base}.fields.${label}[${i}]`, o));
			add(`${base}.fields.${label}.default`, input.default);
			add(`${base}.fields.${label}.example`, input.example);
		}
	};

	const m = config.meta;
	add('meta.documentTitle', m.documentTitle, true);
	add('meta.disclaimer', m.disclaimer, true);
	add('meta.footerNote', m.footerNote, true);

	for (const v of config.variables) {
		const p = `variables.${v.id}`;
		add(`${p}.label`, v.label);
		add(`${p}.placeholder`, v.placeholder);
		add(`${p}.example`, v.example);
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
			add(`${p}.text`, b.text, true, true);
			add(`${p}.help`, b.help);
			addFields(p, b.fields);
			if (isChoice(b)) {
				add(`${p}.allowCustom`, b.allowCustom);
				for (const o of b.options) {
					add(`${p}.${o.id}.label`, o.label);
					add(`${p}.${o.id}.text`, o.text, true, true);
					add(`${p}.${o.id}.help`, o.help);
					addFields(`${p}.${o.id}`, o.fields);
				}
			}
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

const refList = (r: string | string[] | undefined): string[] =>
	r === undefined ? [] : Array.isArray(r) ? r : [r];

// ---------- validation ----------

export function validateContent(config: ContentConfig): ContentError[] {
	const errors: ContentError[] = [];
	const err = (path: string, message: string) => errors.push({ path, message });
	const vars = variablePlaceholders(config);

	// --- id uniqueness ---
	for (const id of duplicates(config.sections.map((s) => s.id)))
		err(id, `section id "${id}" is used more than once`);
	for (const id of duplicates(config.variables.map((v) => v.id)))
		err(`variables.${id}`, `variable id "${id}" is used more than once`);
	for (const s of config.sections)
		if (config.variables.some((v) => v.id === s.id))
			err(s.id, `section id "${s.id}" is also a variable id`);

	/** selectable refs: "s.b" → block, "s.b.o" → option */
	const selectable = new Set<string>();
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
			if (!isChoice(b)) continue;
			const optionIds = b.options.map((x) => x.id);
			for (const id of duplicates(optionIds))
				err(`${p}.${id}`, `option id "${id}" is used more than once in block "${p}"`);
			for (const id of optionIds) selectable.add(`${p}.${id}`);
		}
	}

	const variables = new Map(config.variables.map((v) => [v.id, v]));

	// --- per block ---
	for (const { block: b, path: p } of blocks) {
		const own = (ref: string) => ref === p || ref.startsWith(`${p}.`);

		// conditions: shorthand refs must be selectable; `when` refs selectable or a variable
		for (const key of ['onlyIf', 'hiddenIf'] as const)
			for (const ref of refList(b[key]))
				if (!selectable.has(ref))
					err(
						`${p}.${key}`,
						`unknown ref "${ref}" (expected "section.block" or "section.block.option")`
					);
				else if (own(ref)) err(`${p}.${key}`, `block refers to itself ("${ref}")`);
		if (b.when !== undefined) {
			for (const ref of conditionRefs(b.when))
				if (!selectable.has(ref) && !variables.has(ref))
					err(
						`${p}.when`,
						`unknown ref "${ref}" in {"var": …} (expected "section.block", "section.block.option" or a variable id)`
					);
				else if (own(ref)) err(`${p}.when`, `block refers to itself ("${ref}")`);
			try {
				checkOperators(b.when);
			} catch (e) {
				err(`${p}.when`, `invalid JSON Logic: ${(e as Error).message}`);
			}
		}

		for (const ref of b.conflictsWith ?? []) {
			if (!selectable.has(ref)) err(`${p}.conflictsWith`, `unknown ref "${ref}"`);
			else if (ref === p) err(`${p}.conflictsWith`, 'block conflicts with itself');
		}

		// defaults
		if (isChoice(b) && b.default !== undefined) {
			const ids = new Set(b.options.map((o) => o.id));
			const defaults = Array.isArray(b.default) ? b.default : [b.default];
			for (const d of defaults)
				if (!ids.has(d)) err(`${p}.default`, `default "${d}" is not an option of this block`);
			for (const d of duplicates(defaults))
				err(`${p}.default`, `default "${d}" is listed more than once`);
		}

		// fields: each entry must belong to a [Label] in its texts
		const scopes: {
			base: string;
			fields?: Record<string, Field>;
			texts: (string | undefined)[];
		}[] = [
			{
				base: p,
				fields: b.fields,
				texts: [b.text, ...(isChoice(b) ? b.options.map((o) => o.text) : [])]
			},
			...(isChoice(b)
				? b.options.map((o) => ({ base: `${p}.${o.id}`, fields: o.fields, texts: [o.text] }))
				: [])
		];
		for (const { base, fields, texts } of scopes)
			for (const [label, f] of Object.entries(fields ?? {})) {
				const path = `${base}.fields.${label}`;
				if (vars.has(label)) {
					err(path, `"${label}" is a variable placeholder; it can't have fields`);
					continue;
				}
				const used = texts.some((t) =>
					scanPlaceholders(t ?? '', vars).some((x) => x.kind === 'input' && x.label === label)
				);
				if (!used) err(path, `no "[${label}]" in the text, so this field is never used`);
				const input = toInput(label, f);
				if (input.type === 'select' && !input.options?.length)
					err(path, 'a dropdown (type select) needs options');
				if (input.type !== 'select' && input.options)
					err(path, 'options are only allowed for dropdowns (type select)');
				if (input.options && input.default !== undefined && !input.options.includes(input.default))
					err(`${path}.default`, `default "${input.default}" is not one of the options`);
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
		if (v.placeholder !== undefined) {
			const ph = v.placeholder.trim();
			if (/[[\]]/.test(ph) || ph.startsWith('+'))
				err(`${p}.placeholder`, 'write the placeholder without brackets, e.g. "Rolle/Stelle"');
			else if (ph in BUILTIN_PLACEHOLDERS) err(`${p}.placeholder`, `"[${ph}]" is built in`);
			else if (
				config.variables
					.slice(0, config.variables.indexOf(v))
					.some((o) => o.placeholder?.trim() === ph)
			)
				err(`${p}.placeholder`, `placeholder "[${ph}]" is used by more than one variable`);
		}
	}

	// --- migrations ---
	for (const [from, to] of Object.entries(config.meta.migrations?.renamed ?? {})) {
		if (!selectable.has(to))
			err(`meta.migrations.renamed.${from}`, `rename target "${to}" does not exist`);
		if (selectable.has(from))
			err(`meta.migrations.renamed.${from}`, `renamed id "${from}" still exists in the config`);
	}

	// --- texts: placeholders + gender lint ---
	for (const t of collectTexts(config)) {
		// lint the raw string with all gender tokens blanked out
		const bare = t.text.replace(GENDER_RE, ' ');
		for (const { re, what } of RAW_GENDER) {
			const m = re.exec(bare);
			if (m)
				err(
					t.path,
					`raw gender form ${what} in "…${bare.slice(Math.max(0, m.index - 15), m.index + 15).trim()}…"; use {Partner*innen|Partnerinnen und Partner}`
				);
		}
		if (!t.tokens) continue;

		let appends = 0;
		const labelsBySlug = new Map<string, string>();
		for (const ph of scanPlaceholders(bare, vars)) {
			if (ph.kind === 'append') {
				appends++;
				if (!t.local) err(t.path, `"${ph.raw}" is only allowed in block or option texts`);
				else if (!ph.label) err(t.path, `"${ph.raw}" needs a label, e.g. [+Weitere Beispiele]`);
			} else if (ph.kind === 'input') {
				if (!t.local)
					err(
						t.path,
						`"${ph.raw}" is not a variable placeholder (${[...vars.keys()].map((k) => `[${k}]`).join(', ')}); inputs are only allowed in block or option texts`
					);
				else if (!ph.id) err(t.path, `"${ph.raw}" needs letters or digits in its label`);
				else {
					const other = labelsBySlug.get(ph.id);
					if (other !== undefined && other !== ph.label)
						err(t.path, `"[${other}]" and "${ph.raw}" are too similar; use one spelling`);
					labelsBySlug.set(ph.id, ph.label);
				}
			}
		}
		if (appends > 1) err(t.path, `[+…] may appear at most once per text (found ${appends})`);
	}

	// Cycle check needs resolvable refs, so only run it on otherwise valid content.
	if (errors.length === 0) {
		const cycle = findConditionCycle(config);
		if (cycle) {
			const first = blocks.find((x) => x.path === cycle[0])?.block;
			const key = first?.when !== undefined ? 'when' : first?.onlyIf ? 'onlyIf' : 'hiddenIf';
			err(
				`${cycle[0]}.${first && compileCondition(first) ? key : 'children'}`,
				`cyclic condition: ${cycle.join(' → ')}`
			);
		}
	}

	return errors;
}

/** Cross-checks of content/changelog.yaml against the config (the schema is checked separately). */
export function validateChangelog(changelog: Changelog, config: ContentConfig): ContentError[] {
	const errors: ContentError[] = [];
	const err = (path: string, message: string) => errors.push({ path, message });
	const steps = new Set(['setup', ...config.sections.map((s) => s.id)]);
	changelog.forEach((e, i) => {
		const at = `[${e.version}]`;
		for (const id of e.sections ?? [])
			if (!steps.has(id)) err(`${at}.sections`, `unknown section id "${id}"`);
		const next = changelog[i + 1];
		if (next && (compareSemver(e.version, next.version) ?? 0) <= 0)
			err(
				at,
				`versions must be sorted newest first without duplicates ("${e.version}" is followed by "${next.version}")`
			);
	});
	if (!changelog.length) err('(root)', 'changelog is empty');
	else if (changelog[0].version !== config.meta.version)
		err(
			`[${changelog[0].version}]`,
			`newest entry (${changelog[0].version}) must match meta.version (${config.meta.version})`
		);
	return errors;
}
