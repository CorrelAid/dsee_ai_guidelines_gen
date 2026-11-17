/** Owner: Stream E (export/theme). Signature is CONTRACT; Stream D consumes the variable names. */
import type { Branding, Theme } from '#lib/schema/theme.ts';
import { palette, resolveColor } from '#lib/export/theme-values.ts';
import { fontFaces } from './fonts.ts';

const quote = (family: string) => `'${family.replace(/['\\]/g, '')}'`;

/**
 * Theme → CSS custom properties on :root, e.g.
 *   --doc-color-text --doc-color-muted --doc-color-primary --doc-color-rule --doc-color-gap
 *   --doc-font-body --doc-font-heading --doc-font-size-base --doc-line-height
 *   --doc-h1-size --doc-h2-size --doc-h3-size --doc-paragraph-space-after --doc-list-indent
 *   --doc-list-item-spacing
 * The --doc- prefix keeps them apart from the design tokens (tokens/*.json, --color-*).
 * Branding overrides --doc-color-primary.
 *
 * Also emitted: --doc-font-heading-weight, --doc-h1-color --doc-h2-color --doc-h3-color, and @font-face rules
 * for Roboto and Inter (served from our origin).
 */
export function themeToCss(theme: Theme, branding?: Branding): string {
	const colors = palette(theme, branding);
	const body = `${quote(theme.fonts.body.family)}, system-ui, sans-serif`;
	const heading = `${quote(theme.fonts.heading.family)}, system-ui, sans-serif`;
	const vars: Record<string, string | number> = {
		'--doc-color-text': colors.text,
		'--doc-color-muted': colors.muted,
		'--doc-color-primary': colors.primary,
		'--doc-color-rule': colors.rule,
		'--doc-color-gap': colors.gap,
		'--doc-font-body': body,
		'--doc-font-heading': heading,
		'--doc-font-heading-weight': theme.fonts.heading.weight,
		'--doc-font-size-base': theme.fonts.baseSize,
		'--doc-line-height': theme.fonts.lineHeight,
		'--doc-h1-size': theme.headings.h1.size,
		'--doc-h2-size': theme.headings.h2.size,
		'--doc-h3-size': theme.headings.h3.size,
		'--doc-h1-color': resolveColor(theme.headings.h1.color, colors),
		'--doc-h2-color': resolveColor(theme.headings.h2.color, colors),
		'--doc-h3-color': resolveColor(theme.headings.h3.color, colors),
		'--doc-paragraph-space-after': theme.paragraph.spaceAfter,
		'--doc-list-indent': theme.list.indent,
		'--doc-list-item-spacing': theme.list.itemSpacing
	};
	const faceRules = Object.values(fontFaces).map(
		({ family, weight, style, url }) =>
			`@font-face{font-family:${quote(family)};` +
			`src:url("${url}") format("truetype");` +
			`font-weight:${weight};font-style:${style};font-display:swap}`
	);
	const root = Object.entries(vars)
		.map(([k, v]) => `${k}:${v}`)
		.join(';');
	return `${faceRules.join('\n')}\n:root{${root}}`;
}
