/**
 * Design tokens: tokens/correlaid.json (brand, synced from CorrelAid/website) + tokens/app.json (app layer)
 * → one CSS file via Terrazzo. Served as the virtual module `virtual:tokens.css` (nothing generated is
 * committed). Modelled on CorrelAid/website scripts/terrazo.mjs.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build, defineConfig as terrazzoConfig, parse } from '@terrazzo/parser';
import css from '@terrazzo/plugin-css';
import type { Plugin } from 'vite';

const ROOT = resolve(import.meta.dirname, '..');
export const TOKEN_FILES = ['tokens/correlaid.json', 'tokens/app.json'] as const;
const ID = 'virtual:tokens.css';
// Not '\0virtual:…': the content plugin claims every id with that prefix.
const RESOLVED = '\0ki-tokens.css';

export async function compileTokens(): Promise<string> {
	const config = terrazzoConfig(
		{ plugins: [css({ filename: 'tokens.css', baseSelector: ':root', legacyHex: true })] },
		{ cwd: new URL('file://' + ROOT + '/') }
	);
	const inputs = TOKEN_FILES.map((f) => ({
		filename: new URL('file://' + resolve(ROOT, f)),
		src: readFileSync(resolve(ROOT, f), 'utf8')
	}));
	const { tokens, sources } = await parse(inputs, { config });
	const result = await build(tokens, { sources, config });
	const file = result.outputFiles.find((f) => f.filename === 'tokens.css');
	if (!file) throw new Error('Terrazzo produced no tokens.css');
	return String(file.contents);
}

export function tokensPlugin(): Plugin {
	return {
		name: 'ki-leitlinien-tokens',
		resolveId(id) {
			if (id === ID) return RESOLVED;
		},
		async load(id) {
			if (id !== RESOLVED) return;
			for (const f of TOKEN_FILES) this.addWatchFile(resolve(ROOT, f));
			return compileTokens();
		}
	};
}
