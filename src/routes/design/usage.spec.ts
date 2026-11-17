import { describe, expect, it } from 'vitest';
import { resolveUsedTokens, scanComponentUsage, scanVarUsage, usageLabel } from './usage.ts';

const files = {
	'/src/lib/components/ToggleCard.svelte': 'a { color: var(--color-surface); gap: var( --a ) }',
	'/src/routes/download/+page.svelte': 'b { background: var(--color-surface) }',
	'/src/routes/design/+page.svelte': 'x { color: var(--only-design) }',
	'/src/app.css': ':root { --a: 1 } a { margin: var(--a) }'
};

describe('scanVarUsage', () => {
	const usage = scanVarUsage(files);
	it('collects readable usage labels per variable', () => {
		expect(usage.get('--color-surface')).toEqual(['/download/', 'ToggleCard']);
		expect(usage.get('--a')).toEqual(['Globale Styles', 'ToggleCard']);
	});
	it('excludes the design route itself', () => {
		expect(usage.has('--only-design')).toBe(false);
	});
});

describe('resolveUsedTokens', () => {
	const tokens = [
		{ name: '--color-surface', path: 'color.surface', alias: 'color.white' },
		{ name: '--color-white', path: 'color.white', alias: null },
		{ name: '--color-unused', path: 'color.unused', alias: null }
	];
	const res = resolveUsedTokens(tokens, scanVarUsage(files));
	it('lists the alias chain and counts the brand token as used', () => {
		const surface = res.find((r) => r.token.path === 'color.surface')!;
		expect(surface.chain).toEqual(['color.white']);
		const white = res.find((r) => r.token.path === 'color.white')!;
		expect(white.usedBy).toEqual(['/download/', 'ToggleCard']);
		expect(white.via).toEqual(['--color-surface']);
	});
	it('omits unused tokens', () => {
		expect(res.map((r) => r.token.path)).not.toContain('color.unused');
	});
});

describe('scanComponentUsage', () => {
	it('finds imports from routes and sibling components, ignoring design and self-imports', () => {
		const usage = scanComponentUsage({
			'/src/routes/+layout.svelte': "import Stepper from '#lib/components/Stepper.svelte';",
			'/src/lib/components/BlockCard.svelte':
				"import BlockCard from './BlockCard.svelte'; import FixedCard from './FixedCard.svelte';",
			'/src/routes/design/+page.svelte': "import Only from '#lib/components/Only.svelte';"
		});
		expect(usage.get('Stepper')).toEqual(['Layout']);
		expect(usage.get('FixedCard')).toEqual(['BlockCard']);
		expect(usage.has('BlockCard')).toBe(false);
		expect(usage.has('Only')).toBe(false);
	});
});

describe('usageLabel', () => {
	it('maps routes', () => {
		expect(usageLabel('/src/routes/+page.svelte')).toBe('/');
		expect(usageLabel('/src/routes/abschnitt/[section]/+page.svelte')).toBe(
			'/abschnitt/[section]/'
		);
	});
});
