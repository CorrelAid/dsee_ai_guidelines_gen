/**
 * content/changelog.yaml: one entry per content version, newest first.
 * Cross-checks (sorted, newest = meta.version, known section ids) are in engine/validate.ts.
 */
import { z } from 'zod';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const ChangelogEntrySchema = z.strictObject({
	version: z.string().regex(/^\d+\.\d+\.\d+$/, 'semver x.y.z'),
	date: z
		.string()
		.regex(ISO_DATE, 'date as YYYY-MM-DD')
		.refine((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d), {
			message: 'not a valid calendar date'
		}),
	changes: z.array(z.string().min(1)).min(1).describe('what changed, one sentence per item'),
	sections: z
		.array(z.string())
		.min(1)
		.optional()
		.describe('ids of the affected sections (or "setup"); the app links to these steps')
});

export const ChangelogSchema = z.array(ChangelogEntrySchema);

export type ChangelogEntry = z.infer<typeof ChangelogEntrySchema>;
export type Changelog = z.infer<typeof ChangelogSchema>;
