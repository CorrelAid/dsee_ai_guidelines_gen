/** Owner: Stream E (export/theme). Signature is CONTRACT; Stream D consumes the variable names. */
import type { Branding, Theme } from '#lib/schema/theme.ts';

/**
 * Theme → CSS custom properties on :root, e.g.
 *   --color-text --color-muted --color-primary --color-rule --color-gap
 *   --font-body --font-heading --font-size-base --line-height
 *   --h1-size --h2-size --h3-size --paragraph-space-after --list-indent --list-item-spacing
 * Branding overrides --color-primary.
 */
export function themeToCss(theme: Theme, branding?: Branding): string {
	void theme;
	void branding;
	return ':root{}'; // Stream E implements
}
