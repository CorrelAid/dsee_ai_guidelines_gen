/**
 * WCAG 2.1 contrast of the theme tokens (theme/theme.yaml), used by the preview CSS, PDF and DOCX.
 * Pure Node check: runs once in the Playwright "node" project, no browser.
 * Normal text needs ≥ 4.5:1, large text (headings) ≥ 3:1.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { parse } from 'yaml';
import { ROOT } from './helpers.ts';

type Colors = { text: string; muted: string; primary: string; rule: string; gap: string };
const theme = parse(readFileSync(join(ROOT, 'theme/theme.yaml'), 'utf8')) as {
	colors: Colors;
	headings: Record<'h1' | 'h2' | 'h3', { color: string; size: string }>;
};
const c = theme.colors;
// app semantic warning tokens (tokens/app.json): literals, so read them directly
const app = JSON.parse(readFileSync(join(ROOT, 'tokens/app.json'), 'utf8')).color as Record<
	string,
	{ $value: string }
>;
const warn = {
	text: app.warning.$value,
	bg: app['warning-bg'].$value,
	border: app['warning-border'].$value
};
const WHITE = '#ffffff';
// brand tokens (tokens/correlaid.json) for the surfaces a control sits on
const brand = JSON.parse(readFileSync(join(ROOT, 'tokens/correlaid.json'), 'utf8')).color as {
	'bg-blue': { $value: string };
	'bg-green': { $value: string };
	primary: { $value: string };
	gray: { bg: { $value: string } };
	correlaidx: { 'blue-dark': { $value: string } };
};
const control = {
	border: app['border-control'].$value,
	pageBg: brand.gray.bg.$value,
	surfaceMuted: brand['bg-blue'].$value
};

function luminance(hex: string): number {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const v = parseInt(hex.slice(i, i + 2), 16) / 255;
		return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

const resolveColor = (ref: string) => (ref.startsWith('#') ? ref : c[ref as keyof Colors]);

const pairs: [name: string, fg: string, bg: string, min: number][] = [
	['text on white', c.text, WHITE, 4.5],
	['muted on white', c.muted, WHITE, 4.5],
	['primary on white (links, body-size text)', c.primary, WHITE, 4.5],
	['text on gap highlight', c.text, c.gap, 4.5],
	['muted on gap highlight', c.muted, c.gap, 4.5],
	['warning text on warning background', warn.text, warn.bg, 4.5],
	['warning text on white', warn.text, WHITE, 4.5],
	['warning border on white (non-text 3:1)', warn.border, WHITE, 3],
	['warning border on warning background (non-text 3:1)', warn.border, warn.bg, 3],
	// Inputs/selects: muted fill + light border; the border must still identify the field (1.4.11)
	// on every surface a field sits on: card (white), page background, chosen option (surface-muted)
	['control border on white (non-text 3:1)', control.border, WHITE, 3],
	['control border on page background (non-text 3:1)', control.border, control.pageBg, 3],
	['control border on surface-muted (non-text 3:1)', control.border, control.surfaceMuted, 3],
	// Empty gap fields (#37): the amber fill is only ~1.2:1 against the card, so the warning border
	// identifies the field, on a card (white), the page background and a chosen option
	['gap field border on page background (non-text 3:1)', warn.border, control.pageBg, 3],
	['gap field border on surface-muted (non-text 3:1)', warn.border, control.surfaceMuted, 3],
	// Placeholder text (::placeholder in app.css): muted on the field fill, warning on the gap fill
	['placeholder (muted) on field fill', c.muted, control.pageBg, 4.5],
	['gap placeholder (warning) on gap fill', warn.text, c.gap, 4.5],
	// Focus ring (color.focus = primary) next to the tinted surfaces it can sit on
	['focus ring on white (non-text 3:1)', brand.primary.$value, WHITE, 3],
	[
		'focus ring on surface-muted / chosen option (non-text 3:1)',
		brand.primary.$value,
		control.surfaceMuted,
		3
	],
	['focus ring on gap highlight (non-text 3:1)', brand.primary.$value, c.gap, 3],
	// Stepper current pill (#70): tinted (surface-muted) with primary border and text, not filled;
	// the number circle inside stays filled primary with white digits. The header is white (surface).
	[
		'stepper current: primary text on surface-muted tint',
		brand.primary.$value,
		control.surfaceMuted,
		4.5
	],
	['stepper current: primary border on header (non-text 3:1)', brand.primary.$value, WHITE, 3],
	[
		'stepper current: number on filled circle (on-primary on primary)',
		WHITE,
		brand.primary.$value,
		4.5
	],
	// Filled buttons: the ring has the fill's colour, so a white inner line (color.focus-inner)
	// marks focus inside the control (app.css, .primary:focus-visible)
	['focus inner line on primary fill (non-text 3:1)', WHITE, brand.primary.$value, 3],
	['focus inner line on danger fill (non-text 3:1)', WHITE, app.danger.$value, 3],
	// Buttons (app.css): filled primary and destructive confirm, quiet destructive trigger
	['on-primary text on primary hover', WHITE, brand.correlaidx['blue-dark'].$value, 4.5],
	['on-primary text on danger fill (destructive confirm)', WHITE, app.danger.$value, 4.5],
	['on-primary text on danger hover', WHITE, app['danger-hover'].$value, 4.5],
	['danger text on white (destructive trigger)', app.danger.$value, WHITE, 4.5],
	[
		'danger text on danger-bg (destructive trigger, hover)',
		app.danger.$value,
		app['danger-bg'].$value,
		4.5
	],
	// Stepper: ✓ of a finished step (the count badge is warning text on warning background, above)
	[
		'success text (stepper ✓) on success background',
		app.success.$value,
		brand['bg-green'].$value,
		4.5
	]
];
// Headings are large text (≥ 14pt bold / 18pt): 3:1 is enough.
for (const level of ['h1', 'h2', 'h3'] as const) {
	const h = theme.headings[level];
	pairs.push([`${level} heading (${h.color}) on white`, resolveColor(h.color), WHITE, 3]);
}

test.describe('theme contrast (WCAG 2.1)', () => {
	for (const [name, fg, bg, min] of pairs) {
		test(`${name}: ${fg} on ${bg} ≥ ${min}`, () => {
			const ratio = contrast(fg, bg);
			test.info().annotations.push({ type: 'ratio', description: ratio.toFixed(2) });
			expect(ratio).toBeGreaterThanOrEqual(min);
		});
	}
});
