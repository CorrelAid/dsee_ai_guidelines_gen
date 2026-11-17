/**
 * pnpm check:content — validates every content/<locale>/ directory and theme/theme.yaml without Vite.
 * Same checks as the build (schema, cross-references, gender lint, tokenizer). Exit code 1 on error.
 */
import { readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT, loadContentDir, loadTheme } from '../vite-plugins/content.ts';

/** Locale directories only (de, en-GB). */
const LOCALE_DIR = /^[a-z]{2}(-[A-Z]{2})?$/;

let failed = false;
const run = (label: string, fn: () => void) => {
	try {
		fn();
		console.log(`ok    ${label}`);
	} catch (e) {
		failed = true;
		console.error(`FAIL  ${label}\n${(e as Error).message}\n`);
	}
};

const contentDir = resolve(ROOT, 'content');
const locales = readdirSync(contentDir).filter(
	(f) => LOCALE_DIR.test(f) && statSync(resolve(contentDir, f)).isDirectory()
);
if (!locales.length) {
	console.error('no content/<locale>/ directory found');
	process.exit(1);
}
for (const locale of locales)
	run(`content/${locale}/`, () => {
		const { compiled } = loadContentDir(resolve(contentDir, locale));
		if (compiled.config.meta.locale !== locale)
			throw new Error(
				`content/${locale}/_meta.yaml: meta.locale is "${compiled.config.meta.locale}", directory name says "${locale}"`
			);
	});
run('theme/theme.yaml', () => loadTheme());

process.exit(failed ? 1 : 0);
