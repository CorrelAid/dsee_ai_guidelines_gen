/**
 * CONTRACT — content config schema (content/<locale>/*.yaml).
 *
 * File layout (see docs/content-editing.md):
 *   content/de/_meta.yaml        → MetaFileSchema    (meta, variables, links, ui)
 *   content/de/01-praeambel.yaml → SectionSchema     (one section per file, order = file name order)
 * The loader combines them into one ContentConfig. Test fixtures may use ContentConfigSchema
 * directly (everything in one file).
 *
 * Two block shapes:
 *   text block    id, label, text, required?, default?, …
 *   choice block  id, label, choose: one | many, options, default?, text? (lead), allowCustom?, …
 * Placeholders in texts: [Label] (variable placeholder or local input), [+Label] (optional addition),
 * {Partner*innen|Partnerinnen und Partnern} (gender). Conditions: onlyIf / hiddenIf / when (JSON Logic).
 */
import { z } from 'zod';

/** Reference: "section.block" or "section.block.option", or a variable id in `when`. */
export type Ref = string;

/** A JSON Logic rule (https://jsonlogic.com). `var` operands are refs. */
export type JsonLogic = boolean | { [op: string]: unknown };

export const JsonLogicSchema: z.ZodType<JsonLogic> = z
	.union([z.boolean(), z.record(z.string(), z.unknown())])
	.describe(
		'JSON Logic rule (jsonlogic.com). {"var": "section.block.option"} is true when that block/option is selected; {"var": "genderStyle"} is the variable value.'
	);

const RefList = z
	.union([z.string(), z.array(z.string()).min(1)])
	.describe('"section.block" or "section.block.option", or a list of them');

const Id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'ids are kebab-case [a-z0-9-]');

/** Text field. A plain YAML value starting with "[" would be read as a list, hence the hint. */
const Text = z.string({
	error: (i) =>
		i.input === undefined
			? 'text is required'
			: 'must be text (a text that starts with "[" must be in quotes or use ">-")'
});

// ---------- Local input fields ----------

/**
 * Settings for a local input `[Label]`. Only needed for non-text inputs or a default value:
 *   Label: long                      multi-line text field
 *   Label: list                      one entry per line; the document joins the lines with ", "
 *   Label: url                       link field
 *   Label: [Option A, Option B]      dropdown
 *   Label: { type?, options?, default?, example? }
 */
export const FieldSchema = z.union([
	z.enum(['text', 'long', 'list', 'url']),
	z.array(z.string()).min(1),
	z.strictObject({
		type: z.enum(['text', 'long', 'list', 'url', 'select']).optional(),
		options: z.array(z.string()).min(1).optional(),
		/** pre-filled value (counts as filled in the document) */
		default: z.string().optional(),
		/** grey example text in the empty field */
		example: z.string().optional()
	})
]);
export type Field = z.infer<typeof FieldSchema>;
export const FieldsSchema = z
	.record(z.string(), FieldSchema)
	.describe('Input settings by placeholder label, e.g. { Geltungsbereich: [Option A, Option B] }');

/** Normalised input, derived from a `[Label]` in a text plus its optional `fields` entry. */
export interface Input {
	/** list: multi-line field, one entry per line; rendered as „A, B, C“ (see joinLines). */
	type: 'text' | 'long' | 'list' | 'url' | 'select';
	/** Shown in the form and used as the gap label in the output, e.g. "Häufigkeit". */
	label: string;
	options?: string[];
	default?: string;
	example?: string;
}

// ---------- Blocks ----------

interface BlockBase {
	id: string;
	/** Short title for the form card and review lists. */
	label: string;
	/** Form-only explanation („Warum ist das wichtig?“). */
	help?: string;
	/** Shorthand: block is only relevant if all these refs are selected. */
	onlyIf?: Ref | Ref[];
	/** Shorthand: block is not relevant if any of these refs is selected. */
	hiddenIf?: Ref | Ref[];
	/** Full JSON Logic condition. */
	when?: JsonLogic;
	conflictsWith?: Ref[];
	/** Input settings for `[Label]` placeholders in this block's texts. */
	fields?: Record<string, Field>;
	/** Nested blocks, active only while this block is on. */
	children?: Block[];
}

export interface TextBlock extends BlockBase {
	text: string;
	/** Always included; `legal` = legal duty, `recommended` = strongly recommended. */
	required?: 'legal' | 'recommended';
	/** false = starts switched off. Default true. */
	default?: boolean;
	choose?: undefined;
}

export interface ChoiceOption {
	id: string;
	label?: string;
	text: string;
	help?: string;
	fields?: Record<string, Field>;
	/** Nested blocks, active only while this option is selected. */
	children?: Block[];
}

export interface ChoiceBlock extends BlockBase {
	choose: 'one' | 'many';
	options: ChoiceOption[];
	/** one: option id (default: first option); many: list of option ids (default: none). */
	default?: string | string[];
	/** Optional lead sentence; selected options then become nested bullets under it. */
	text?: string;
	/** many only: label of the field for own entries. */
	allowCustom?: string;
}

export type Block = TextBlock | ChoiceBlock;

export const isChoice = (b: Block): b is ChoiceBlock => b.choose !== undefined;

const baseShape = () => ({
	id: Id,
	label: z.string(),
	help: z.string().optional(),
	onlyIf: RefList.optional(),
	hiddenIf: RefList.optional(),
	when: JsonLogicSchema.optional(),
	conflictsWith: z.array(z.string()).optional(),
	fields: FieldsSchema.optional(),
	children: z.array(z.lazy(() => BlockSchema)).optional()
});

export const OptionSchema: z.ZodType<ChoiceOption> = z.lazy(() =>
	z.strictObject({
		id: Id,
		label: z.string().optional(),
		text: Text,
		help: z.string().optional(),
		fields: FieldsSchema.optional(),
		children: z.array(BlockSchema).optional()
	})
);

export const TextBlockSchema: z.ZodType<TextBlock> = z.lazy(() =>
	z
		.strictObject({
			...baseShape(),
			text: Text,
			required: z.enum(['legal', 'recommended']).optional(),
			default: z.boolean().optional()
		})
		.superRefine((b, ctx) => {
			if (b.required && b.default !== undefined)
				ctx.addIssue({
					code: 'custom',
					path: ['default'],
					message: 'a required block is always on; remove "default"'
				});
		})
) as z.ZodType<TextBlock>;

export const ChoiceBlockSchema: z.ZodType<ChoiceBlock> = z.lazy(() =>
	z
		.strictObject({
			...baseShape(),
			choose: z.enum(['one', 'many']),
			options: z.array(OptionSchema).min(1),
			default: z.union([z.string(), z.array(z.string())]).optional(),
			text: Text.optional(),
			allowCustom: z.string().optional()
		})
		.superRefine((b, ctx) => {
			const add = (path: string, message: string) =>
				ctx.addIssue({ code: 'custom', path: [path], message });
			if (b.choose === 'one' && Array.isArray(b.default))
				add('default', 'choose: one takes a single option id as default');
			if (b.choose === 'many' && typeof b.default === 'string')
				add('default', 'choose: many takes a list of option ids as default, e.g. [a, b]');
			if (b.choose === 'one' && b.allowCustom !== undefined)
				add('allowCustom', 'allowCustom only works with choose: many');
		})
);

/** A block is a choice block if it has `choose`, otherwise a text block. */
export const BlockSchema: z.ZodType<Block> = z.lazy(() =>
	z.union([ChoiceBlockSchema, TextBlockSchema])
);

// ---------- Sections ----------

export interface Subsection {
	id: string;
	title: string;
	/** Output text rendered as paragraph(s) under the heading, before the blocks. */
	intro?: string;
	/** Form-only explanation for the subsection. */
	help?: string;
	blocks: Block[];
}

export interface Section extends Omit<Subsection, 'blocks'> {
	/** Short title for the stepper. */
	navTitle?: string;
	blocks?: Block[];
	subsections?: Subsection[];
}

export const SubsectionSchema = z.strictObject({
	id: Id,
	title: z.string(),
	intro: Text.optional(),
	help: z.string().optional(),
	blocks: z.array(BlockSchema)
});

export const SectionSchema = z
	.strictObject({
		id: Id,
		title: z.string(),
		navTitle: z.string().optional(),
		intro: Text.optional(),
		help: z.string().optional(),
		blocks: z.array(BlockSchema).optional(),
		subsections: z.array(SubsectionSchema).optional()
	})
	.refine((s) => s.blocks?.length || s.subsections?.length, 'section needs blocks or subsections');

// ---------- Variables (setup questions) ----------

export const VariableSchema = z.strictObject({
	id: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/, 'variable ids are camelCase'),
	label: z.string(),
	type: z.enum(['text', 'date', 'radio']),
	required: z.boolean().optional(),
	/** 'today' allowed for type date: the date follows the current day until it is set by hand */
	default: z.string().optional(),
	options: z.array(z.strictObject({ value: z.string(), label: z.string() })).optional(),
	/**
	 * Placeholder label without brackets, e.g. "Rolle/Stelle": texts write „[Rolle/Stelle]“, and an
	 * empty value shows as the gap [Rolle/Stelle]. Without it the variable can't be used in texts.
	 */
	placeholder: z.string().optional(),
	/** Grey example text in the empty setup field. */
	example: z.string().optional(),
	help: z.string().optional()
});
export type Variable = z.infer<typeof VariableSchema>;

// ---------- Links, meta, ui ----------

export const LinkSchema = z.strictObject({
	title: z.string(),
	url: z.url(),
	group: z.string().optional(),
	description: z.string().optional()
});
export type Link = z.infer<typeof LinkSchema>;

export const MetaSchema = z.strictObject({
	id: z.string(),
	version: z.string().regex(/^\d+\.\d+\.\d+$/, 'semver x.y.z'),
	locale: z.string(),
	/** May contain variable placeholders, e.g. [Name der Organisation] */
	documentTitle: Text,
	disclaimer: Text,
	/** May contain [Version] */
	footerNote: Text,
	migrations: z
		.strictObject({
			/** old ref -> new ref, e.g. "praeambel.zwang": "praeambel.kein-zwang" */
			renamed: z.record(z.string(), z.string()).optional()
		})
		.optional()
});

export const UiCopySchema = z
	.object({
		/** Markdown subset; intro page body */
		intro: z.string()
	})
	.catchall(z.string());

/** content/<locale>/_meta.yaml */
export const MetaFileSchema = z.strictObject({
	meta: MetaSchema,
	variables: z.array(VariableSchema),
	links: z.array(LinkSchema),
	ui: UiCopySchema
});

/** The combined config (all files of a locale). */
export const ContentConfigSchema = z.strictObject({
	meta: MetaSchema,
	variables: z.array(VariableSchema),
	sections: z.array(SectionSchema).min(1),
	links: z.array(LinkSchema),
	ui: UiCopySchema
});

export type ContentConfig = {
	meta: z.infer<typeof MetaSchema>;
	variables: Variable[];
	sections: Section[];
	links: Link[];
	ui: z.infer<typeof UiCopySchema>;
};
