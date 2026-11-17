/**
 * CONTRACT — content config schema (content/<locale>.yaml).
 * Owner: Stream A (schema/validation). Other streams: read-only.
 * Changes to this file must go through the supervisor (see PLAN.md).
 */
import { z } from 'zod';

// ---------- Conditions (data only, never eval) ----------

/** Reference: "section.block" or "section.block.variant" (or list item id in place of variant). */
export type Ref = string;

export type Condition =
	| { selected: Ref }
	| { notSelected: Ref }
	/** `ref` is a variable id ("genderStyle") or an input path ("section.block[.variant].input"). */
	| { equals: { ref: string; value: string | number | boolean } }
	| { all: Condition[] }
	| { any: Condition[] }
	| { not: Condition };

export const ConditionSchema: z.ZodType<Condition> = z.lazy(() =>
	z.union([
		z.strictObject({ selected: z.string() }),
		z.strictObject({ notSelected: z.string() }),
		z.strictObject({
			equals: z.strictObject({
				ref: z.string(),
				value: z.union([z.string(), z.number(), z.boolean()])
			})
		}),
		z.strictObject({ all: z.array(ConditionSchema).min(1) }),
		z.strictObject({ any: z.array(ConditionSchema).min(1) }),
		z.strictObject({ not: ConditionSchema })
	])
);

// ---------- Inputs (local fields used via {{input:<id>}}) ----------

export const InputSchema = z.strictObject({
	type: z.enum(['text', 'textarea', 'url', 'number', 'select']),
	/** Shown in the form and used as the gap label in output, e.g. "einmal pro Jahr". */
	label: z.string(),
	placeholder: z.string().optional(),
	/** select only */
	options: z.array(z.string()).optional(),
	default: z.union([z.string(), z.number()]).optional(),
	required: z.boolean().optional()
});
export type Input = z.infer<typeof InputSchema>;

const Id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'ids are kebab-case [a-z0-9-]');

// ---------- Variants / list items ----------

export interface Variant {
	id: string;
	label?: string;
	text: string;
	inputs?: Record<string, Input>;
	help?: string;
	/** Nested blocks, active only while this variant is selected (G2). */
	children?: Block[];
}

export interface ListItem {
	id: string;
	text: string;
	/** default selected state; true if omitted */
	default?: boolean;
}

// ---------- Blocks ----------

export type BlockType = 'fixed' | 'toggle' | 'oneOf' | 'anyOf' | 'list';

export interface Block {
	id: string;
	type: BlockType;
	label?: string;
	/** fixed, toggle, list (lead sentence). Not allowed on oneOf/anyOf (text lives in variants). */
	text?: string;
	/** fixed only */
	reason?: 'legal' | 'recommended';
	/** toggle: boolean; oneOf: variant id; anyOf: variant ids */
	default?: boolean | string | string[];
	variants?: Variant[];
	/** anyOf only */
	min?: number;
	max?: number;
	/**
	 * anyOf only. 'items' (default): each selected variant is its own list item / paragraph.
	 * 'inline': selected variants are joined with a space into one item.
	 */
	join?: 'items' | 'inline';
	/** list only */
	items?: ListItem[];
	allowCustom?: boolean;
	/** label for the custom-entry field, list only */
	customLabel?: string;
	inputs?: Record<string, Input>;
	/** label for the {{append}} field */
	appendLabel?: string;
	/** inserted before the user's addition; default ", " */
	appendSeparator?: string;
	children?: Block[];
	when?: Condition;
	/** form behaviour when `when` is false: hide (default) or show disabled with reason */
	whenFalse?: 'hide' | 'disable';
	/** shown when whenFalse = disable */
	whenReason?: string;
	conflictsWith?: Ref[];
	conflictMessage?: string;
	help?: string;
}

export const ListItemSchema = z.strictObject({
	id: Id,
	text: z.string(),
	default: z.boolean().optional()
});

export const VariantSchema: z.ZodType<Variant> = z.lazy(() =>
	z.strictObject({
		id: Id,
		label: z.string().optional(),
		text: z.string(),
		inputs: z.record(Id, InputSchema).optional(),
		help: z.string().optional(),
		children: z.array(BlockSchema).optional()
	})
);

export const BlockSchema: z.ZodType<Block> = z.lazy(() =>
	z
		.strictObject({
			id: Id,
			type: z.enum(['fixed', 'toggle', 'oneOf', 'anyOf', 'list']),
			label: z.string().optional(),
			text: z.string().optional(),
			reason: z.enum(['legal', 'recommended']).optional(),
			default: z.union([z.boolean(), z.string(), z.array(z.string())]).optional(),
			variants: z.array(VariantSchema).optional(),
			min: z.number().int().min(0).optional(),
			max: z.number().int().min(1).optional(),
			join: z.enum(['items', 'inline']).optional(),
			items: z.array(ListItemSchema).optional(),
			allowCustom: z.boolean().optional(),
			customLabel: z.string().optional(),
			inputs: z.record(Id, InputSchema).optional(),
			appendLabel: z.string().optional(),
			appendSeparator: z.string().optional(),
			children: z.array(BlockSchema).optional(),
			when: ConditionSchema.optional(),
			whenFalse: z.enum(['hide', 'disable']).optional(),
			whenReason: z.string().optional(),
			conflictsWith: z.array(z.string()).optional(),
			conflictMessage: z.string().optional(),
			help: z.string().optional()
		})
		.superRefine((b, ctx) => {
			const err = (message: string) =>
				ctx.addIssue({ code: 'custom', message: `${b.id}: ${message}` });
			const hasVariants = b.type === 'oneOf' || b.type === 'anyOf';
			if (hasVariants && !b.variants?.length) err(`${b.type} needs variants`);
			if (!hasVariants && b.variants) err(`variants only allowed on oneOf/anyOf`);
			if (hasVariants && b.text) err(`text not allowed on ${b.type}; put text in variants`);
			if ((b.type === 'fixed' || b.type === 'toggle') && !b.text) err(`${b.type} needs text`);
			if (b.type === 'fixed' && !b.reason) err('fixed needs reason');
			if (b.type !== 'fixed' && b.reason) err('reason only allowed on fixed');
			if (b.type === 'list' && !b.items?.length) err('list needs items');
			if (b.type !== 'list' && (b.items || b.allowCustom)) err('items/allowCustom only on list');
			if (b.type !== 'anyOf' && (b.min !== undefined || b.max !== undefined || b.join))
				err('min/max/join only on anyOf');
			if (b.type === 'oneOf' && typeof b.default !== 'string' && b.default !== undefined)
				err('oneOf default must be a variant id');
			if (b.type === 'anyOf' && b.default !== undefined && !Array.isArray(b.default))
				err('anyOf default must be a list of variant ids');
			if (b.type === 'toggle' && b.default !== undefined && typeof b.default !== 'boolean')
				err('toggle default must be boolean');
			if (b.type === 'fixed' && b.default !== undefined) err('fixed has no default');
		})
);

// ---------- Sections ----------

export interface Subsection {
	id: string;
	title: string;
	/** Output text rendered as paragraph(s) under the heading, before the blocks. */
	intro?: string;
	/** Form-only explanation for the subsection. */
	help?: string;
	/** 'list' (default): each active block is one bullet item. 'paragraphs': each block is a paragraph. */
	layout?: 'list' | 'paragraphs';
	/** Keep heading even if nothing under it is active. Default false. */
	keepHeadingWhenEmpty?: boolean;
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
	intro: z.string().optional(),
	help: z.string().optional(),
	layout: z.enum(['list', 'paragraphs']).optional(),
	keepHeadingWhenEmpty: z.boolean().optional(),
	blocks: z.array(BlockSchema)
});

export const SectionSchema = z
	.strictObject({
		id: Id,
		title: z.string(),
		navTitle: z.string().optional(),
		intro: z.string().optional(),
		help: z.string().optional(),
		layout: z.enum(['list', 'paragraphs']).optional(),
		keepHeadingWhenEmpty: z.boolean().optional(),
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
	/** 'today' allowed for type date */
	default: z.string().optional(),
	options: z.array(z.strictObject({ value: z.string(), label: z.string() })).optional(),
	/** Gap label when empty, e.g. "Rolle/Stelle". */
	gapLabel: z.string().optional(),
	placeholder: z.string().optional(),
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
	/** May contain {{orgName}} */
	documentTitle: z.string(),
	disclaimer: z.string(),
	/** May contain {{version}} */
	footerNote: z.string(),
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

export const ContentConfigSchema = z.strictObject({
	meta: MetaSchema,
	variables: z.array(VariableSchema),
	sections: z.array(SectionSchema).min(1),
	links: z.array(LinkSchema),
	ui: UiCopySchema
});

export type Subsection_ = z.infer<typeof SubsectionSchema>;
export type ContentConfig = {
	meta: z.infer<typeof MetaSchema>;
	variables: Variable[];
	sections: Section[];
	links: Link[];
	ui: z.infer<typeof UiCopySchema>;
};
