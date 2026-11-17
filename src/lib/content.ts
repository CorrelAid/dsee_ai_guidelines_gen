/**
 * Entry point for app code: compiled content + theme, produced at build time by vite-plugins/content.ts.
 * Import from here, never from the YAML files directly.
 */
import compiled from 'virtual:content/de';
import themeData from 'virtual:theme';
import type { CompiledContent } from './engine/compile';
import type { Theme } from './schema/theme';

export const content: CompiledContent = compiled;
export const theme: Theme = themeData;
