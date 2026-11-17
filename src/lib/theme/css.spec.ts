import { describe, expect, it } from 'vitest';
import { themeToCss } from './css.ts';
import { loadThemeFile } from '#lib/export/spec-helpers.ts';

describe('themeToCss', () => {
	const theme = loadThemeFile();

	it('emits every documented variable', () => {
		const css = themeToCss(theme);
		for (const v of [
			'--doc-color-text',
			'--doc-color-muted',
			'--doc-color-primary',
			'--doc-color-rule',
			'--doc-color-gap',
			'--doc-font-body',
			'--doc-font-heading',
			'--doc-font-size-base',
			'--doc-line-height',
			'--doc-h1-size',
			'--doc-h2-size',
			'--doc-h3-size',
			'--doc-paragraph-space-after',
			'--doc-list-indent',
			'--doc-list-item-spacing'
		])
			expect(css).toMatch(new RegExp(`${v}:[^;}]+`));
		expect(css).toContain('--doc-color-primary:#00468a');
		expect(css).toContain("--doc-font-body:'Roboto', system-ui, sans-serif");
		expect(css).toContain('--doc-h1-size:20pt');
		expect(css).toContain('--doc-h2-color:#00468a');
	});

	it('emits @font-face rules for Roboto and Inter', () => {
		const faces = themeToCss(theme).match(/@font-face\{[^}]*\}/g) ?? [];
		expect(faces).toHaveLength(7);
		expect(faces.join('')).toMatch(/Roboto-BoldItalic[^"]*\.ttf/);
		expect(faces.join('')).toContain('font-weight:700;font-style:italic');
		expect(faces.join('')).toMatch(/'Inter'[^}]*Inter-SemiBold/);
	});

	it('applies a valid branding colour and ignores an invalid one', () => {
		expect(themeToCss(theme, { primary: '#ff0000', logo: null })).toContain(
			'--doc-color-primary:#ff0000'
		);
		expect(themeToCss(theme, { primary: 'red;}body{x:y', logo: null })).toContain(
			'--doc-color-primary:#00468a'
		);
	});
});
