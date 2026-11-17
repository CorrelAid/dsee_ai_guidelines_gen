/**
 * CONTRACT — theme/theme.yaml. Used by preview CSS, PDF and DOCX renderers.
 * Owner: Stream E (export). Changes that affect theme/css.ts must be announced to Stream D.
 * Lengths are strings with units: "10.5pt", "22mm".
 */
import { z } from 'zod';

const Len = z.string().regex(/^\d+(\.\d+)?(pt|mm|cm|px)$/, 'length with unit pt|mm|cm|px');
const Color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
/** palette key (e.g. "primary") or hex */
const ColorRef = z.string();

const HeadingStyle = z.strictObject({
	size: Len,
	color: ColorRef,
	spaceBefore: z.union([Len, z.literal(0)]),
	spaceAfter: Len
});

export const ThemeSchema = z.strictObject({
	page: z.strictObject({
		size: z.enum(['A4', 'LETTER']),
		margins: z.strictObject({ top: Len, right: Len, bottom: Len, left: Len })
	}),
	fonts: z.strictObject({
		body: z.strictObject({ family: z.string(), files: z.string() }),
		heading: z.strictObject({ family: z.string(), weight: z.number() }),
		baseSize: Len,
		lineHeight: z.number(),
		hyphenate: z.boolean()
	}),
	colors: z.strictObject({ text: Color, muted: Color, primary: Color, rule: Color, gap: Color }),
	headings: z.strictObject({
		numbering: z.enum(['1.', '1.1', 'none']),
		h1: HeadingStyle,
		h2: HeadingStyle,
		h3: HeadingStyle
	}),
	paragraph: z.strictObject({ spaceAfter: Len }),
	list: z.strictObject({ bullet: z.string(), indent: Len, itemSpacing: Len }),
	cover: z.strictObject({
		enabled: z.boolean(),
		logo: z.string().nullable(),
		showOrgName: z.boolean(),
		showDate: z.boolean(),
		showResponsible: z.boolean()
	}),
	/** may contain {{orgName}} {{date}} {{page}} {{pages}} */
	header: z.strictObject({ left: z.string(), right: z.string() }),
	footer: z.strictObject({ left: z.string(), right: z.string() }),
	toc: z.strictObject({ enabled: z.boolean() }),
	metadata: z.strictObject({ title: z.string(), author: z.string(), language: z.string() }),
	docx: z.strictObject({
		fallbackFont: z.string(),
		useBuiltInHeadingStyles: z.boolean(),
		highlightGaps: z.string()
	})
});
export type Theme = z.infer<typeof ThemeSchema>;

/** Per-user overrides from the UI (logo upload, colour picker). */
export interface Branding {
	primary: string | null;
	logo: string | null;
}
