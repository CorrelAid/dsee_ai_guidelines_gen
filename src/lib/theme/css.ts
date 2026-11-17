/** Owner: Stream E (export/theme). Signature is CONTRACT; Stream D consumes the variable names. */
import type { Branding, Theme } from '#lib/schema/theme.ts';
import { palette, resolveColor } from '#lib/export/theme-values.ts';
import { fontUrls, type FontFace } from './fonts.ts';

const FACES: Record<FontFace, { weight: number; style: 'normal' | 'italic' }> = {
	regular: { weight: 400, style: 'normal' },
	italic: { weight: 400, style: 'italic' },
	bold: { weight: 700, style: 'normal' },
	boldItalic: { weight: 700, style: 'italic' }
};

const quote = (family: string) => `'${family.replace(/['\\]/g, '')}'`;

/**
 * Theme → CSS custom properties on :root, e.g.
 *   --color-text --color-muted --color-primary --color-rule --color-gap
 *   --font-body --font-heading --font-size-base --line-height
 *   --h1-size --h2-size --h3-size --paragraph-space-after --list-indent --list-item-spacing
 * Branding overrides --color-primary.
 *
 * Also emitted: --font-heading-weight, --h1-color --h2-color --h3-color, and @font-face rules
 * for the body font (served from our origin).
 */
export function themeToCss(theme: Theme, branding?: Branding): string {
	const colors = palette(theme, branding);
	const body = `${quote(theme.fonts.body.family)}, system-ui, sans-serif`;
	const heading = `${quote(theme.fonts.heading.family)}, system-ui, sans-serif`;
	const vars: Record<string, string | number> = {
		'--color-text': colors.text,
		'--color-muted': colors.muted,
		'--color-primary': colors.primary,
		'--color-rule': colors.rule,
		'--color-gap': colors.gap,
		'--font-body': body,
		'--font-heading': heading,
		'--font-heading-weight': theme.fonts.heading.weight,
		'--font-size-base': theme.fonts.baseSize,
		'--line-height': theme.fonts.lineHeight,
		'--h1-size': theme.headings.h1.size,
		'--h2-size': theme.headings.h2.size,
		'--h3-size': theme.headings.h3.size,
		'--h1-color': resolveColor(theme.headings.h1.color, colors),
		'--h2-color': resolveColor(theme.headings.h2.color, colors),
		'--h3-color': resolveColor(theme.headings.h3.color, colors),
		'--paragraph-space-after': theme.paragraph.spaceAfter,
		'--list-indent': theme.list.indent,
		'--list-item-spacing': theme.list.itemSpacing
	};
	const fontFaces = (Object.keys(FACES) as FontFace[]).map((face) => {
		const { weight, style } = FACES[face];
		return (
			`@font-face{font-family:${quote(theme.fonts.body.family)};` +
			`src:url("${fontUrls[face]}") format("truetype");` +
			`font-weight:${weight};font-style:${style};font-display:swap}`
		);
	});
	const root = Object.entries(vars)
		.map(([k, v]) => `${k}:${v}`)
		.join(';');
	return `${fontFaces.join('\n')}\n:root{${root}}`;
}
