/**
 * Owner: Stream A (schema/validation). Signature is CONTRACT.
 * Cross-reference checks Zod can't express. Used by the Vite plugin (fails build) and scripts/check-content.ts (CI).
 */
import type { ContentConfig } from '#lib/schema/content.ts';

export interface ContentError {
	/** e.g. "grundregeln.weitere-tools.when" */
	path: string;
	message: string;
}

export function validateContent(config: ContentConfig): ContentError[] {
	void config;
	return []; // Stream A implements
}
