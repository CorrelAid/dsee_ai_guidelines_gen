/** Test-only helpers (node): sample DocModel, theme and font bytes from disk. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import type { DocModel } from '#lib/model.ts';
import { ThemeSchema, type Theme } from '#lib/schema/theme.ts';
import type { FontFiles } from '#lib/theme/fonts.ts';

const ROOT = resolve(import.meta.dirname, '../../..');

export const sampleDoc = (): DocModel =>
	JSON.parse(readFileSync(resolve(ROOT, 'tests/fixtures/docmodel/sample.json'), 'utf8'));

export const loadThemeFile = (): Theme =>
	ThemeSchema.parse(parse(readFileSync(resolve(ROOT, 'theme/theme.yaml'), 'utf8')));

const bytes = (rel: string) => new Uint8Array(readFileSync(resolve(ROOT, rel)));

export const fontFiles = async (): Promise<FontFiles> => ({
	regular: bytes('theme/fonts/SourceSans3-Regular.ttf'),
	italic: bytes('theme/fonts/SourceSans3-It.ttf'),
	bold: bytes('theme/fonts/SourceSans3-Bold.ttf'),
	boldItalic: bytes('theme/fonts/SourceSans3-BoldIt.ttf')
});

export const typstWasm = async () =>
	bytes('node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm');

/** 1×1 transparent PNG as data URL */
export const PNG_DATA_URL =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
