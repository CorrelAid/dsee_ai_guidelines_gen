import { theme } from '#lib/content.ts';
import { themeToCss } from '#lib/theme/css.ts';
import { contrastOnWhite, resolveValue, tokens } from './tokens.ts';
import { resolveUsedTokens, scanComponentUsage, scanVarUsage } from './usage.ts';

export const prerender = true;

// Sources are read here (server only, at prerender time) so they never end up in the client bundle.
const sources: Record<string, string> = {
	...import.meta.glob<string>('/src/**/*.svelte', {
		query: '?raw',
		import: 'default',
		eager: true
	}),
	...import.meta.glob<string>('/src/**/*.css', { query: '?raw', import: 'default', eager: true }),
	...import.meta.glob<string>('/src/lib/theme/css.ts', {
		query: '?raw',
		import: 'default',
		eager: true
	})
};

export function load() {
	const usage = scanVarUsage(sources);
	const used = resolveUsedTokens(tokens, usage).map(({ token, chain, usedBy, via }) => {
		const resolved = resolveValue(token);
		const ratio = token.type === 'color' ? contrastOnWhite(resolved) : null;
		return {
			name: token.name,
			path: token.path,
			type: token.type,
			layer: token.layer,
			value: token.value,
			resolved,
			chain,
			usedBy,
			via,
			contrast: ratio === null ? null : Number(ratio.toFixed(2))
		};
	});
	const brandTotal = tokens.filter((t) => t.layer === 'brand').length;
	const brandUsed = used.filter((t) => t.layer === 'brand').length;

	// --doc-* variables come from themeToCss, not from tokens/*.json
	const docValues = new Map(
		[...themeToCss(theme).matchAll(/(--doc-[\w-]+):([^;}]+)/g)].map((m) => [m[1], m[2]])
	);
	const docVars = [...usage]
		.filter(([name]) => name.startsWith('--doc-'))
		.map(([name, usedBy]) => ({ name, value: docValues.get(name) ?? '', usedBy }));

	return {
		used,
		docVars,
		total: tokens.length,
		brandUnused: brandTotal - brandUsed,
		components: [...scanComponentUsage(sources)]
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([name, usedBy]) => ({ name, usedBy }))
	};
}
