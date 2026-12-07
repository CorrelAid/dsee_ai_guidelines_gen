/**
 * Shared axe-core setup for the a11y e2e tests (a11y.e2e.ts: every prerendered route;
 * a11y-states.e2e.ts: interactive states the prerendered HTML doesn't show).
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/**
 * WCAG 2.0, 2.1 and 2.2 at levels A + AA, plus axe's best practices. axe-core tags its WCAG 2.2
 * level-A rules as 'wcag2a'/'wcag21a' (there is no 'wcag22a' tag), so 'wcag22aa' completes 2.2.
 */
export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

/**
 * Rules skipped per page (key: route relative to the base URL, as in prerenderedRoutes()).
 * `TODO(#37)` marks a real finding that is to be fixed in the a11y audit; remove the entry with
 * the fix. Anything else is a permanent exception, with the reason next to it.
 */
export const SKIP_RULES: Record<string, string[]> = {};

/** Run axe on the page (optionally skipping rules) and expect zero violations. */
export async function expectNoAxeViolations(
	page: Page,
	{ skip = [] }: { skip?: string[] } = {}
): Promise<void> {
	let axe = new AxeBuilder({ page }).withTags(AXE_TAGS);
	if (skip.length) axe = axe.disableRules(skip);
	const results = await axe.analyze();
	// Floating content (bits-ui tooltips/menus) is portalled to <body>, outside the landmarks, by
	// design; a tooltip that happens to be open must not fail `region`.
	const floating = '[data-bits-floating-content-wrapper]';
	results.violations = results.violations
		.map((v) =>
			v.id === 'region'
				? { ...v, nodes: v.nodes.filter((n) => !n.target.join(' ').includes(floating)) }
				: v
		)
		.filter((v) => v.nodes.length > 0);
	const summary = results.violations.map(
		(v) => `${v.id} (${v.impact}): ${v.help} — ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`
	);
	expect(summary).toEqual([]);
}
