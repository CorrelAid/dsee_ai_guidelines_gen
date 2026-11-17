import { describe, expect, it } from 'vitest';
import { themeToCss } from './css.ts';
import { loadThemeFile } from '#lib/export/spec-helpers.ts';

describe('themeToCss', () => {
	const theme = loadThemeFile();

	it('emits every documented variable', () => {
		const css = themeToCss(theme);
		for (const v of [
			'--color-text',
			'--color-muted',
			'--color-primary',
			'--color-rule',
			'--color-gap',
			'--font-body',
			'--font-heading',
			'--font-size-base',
			'--line-height',
			'--h1-size',
			'--h2-size',
			'--h3-size',
			'--paragraph-space-after',
			'--list-indent',
			'--list-item-spacing'
		])
			expect(css).toMatch(new RegExp(`${v}:[^;}]+`));
		expect(css).toContain('--color-primary:#3e7a99');
		expect(css).toContain("--font-body:'Source Sans 3', system-ui, sans-serif");
		expect(css).toContain('--h1-size:20pt');
		expect(css).toContain('--h2-color:#3e7a99');
	});

	it('emits @font-face rules for four faces', () => {
		const faces = themeToCss(theme).match(/@font-face\{[^}]*\}/g) ?? [];
		expect(faces).toHaveLength(4);
		expect(faces.join('')).toMatch(/SourceSans3-BoldIt[^"]*\.ttf/);
		expect(faces.join('')).toContain('font-weight:700;font-style:italic');
	});

	it('applies a valid branding colour and ignores an invalid one', () => {
		expect(themeToCss(theme, { primary: '#ff0000', logo: null })).toContain(
			'--color-primary:#ff0000'
		);
		expect(themeToCss(theme, { primary: 'red;}body{x:y', logo: null })).toContain(
			'--color-primary:#3e7a99'
		);
	});
});
