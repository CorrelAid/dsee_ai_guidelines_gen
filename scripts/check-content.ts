/**
 * pnpm check:content — validates every content/<locale>.yaml and theme/theme.yaml without Vite.
 * Same checks as the build (schema, cross-references, gender lint, tokenizer). Exit code 1 on error.
 */
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT, loadContentFile, loadTheme } from '../vite-plugins/content.ts';

/** Locale files only (de.yaml, en-GB.yaml); skips changelog.yaml etc. */
const LOCALE_FILE = /^[a-z]{2}(-[A-Z]{2})?\.yaml$/;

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

const files = readdirSync(resolve(ROOT, 'content')).filter((f) => LOCALE_FILE.test(f));
if (!files.length) {
	console.error('no content/<locale>.yaml found');
	process.exit(1);
}
for (const f of files)
	run(`content/${f}`, () => {
		const { compiled } = loadContentFile(resolve(ROOT, 'content', f));
		const locale = f.replace(/\.yaml$/, '');
		if (compiled.config.meta.locale !== locale)
			throw new Error(
				`content/${f}: meta.locale is "${compiled.config.meta.locale}", file name says "${locale}"`
			);
	});
run('theme/theme.yaml', () => loadTheme());

process.exit(failed ? 1 : 0);
