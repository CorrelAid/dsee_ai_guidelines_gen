/**
 * CONTRACT — app state = settings-file format.
 *
 * Key formats:
 *  selections   "section.block" -> toggle: boolean | oneOf: variantId | anyOf: variantId[] | list: itemId[]
 *               (fixed blocks never appear)
 *  inputs       "section.block.input" or "section.block.variant.input" -> string
 *  customItems  "section.block" (list blocks) -> string[]
 *  appends      "section.block" -> string
 *  notes        "section" -> string  (private working notes per section; never part of the document)
 * Missing keys fall back to config defaults (see engine/state.ts defaultState / migrateState).
 */
import { z } from 'zod';

export const GenderStyleSchema = z.enum(['star', 'colon', 'binary']);
export type GenderStyle = z.infer<typeof GenderStyleSchema>;

export const AppStateSchema = z.object({
	configId: z.string(),
	configVersion: z.string(),
	variables: z
		.object({
			orgName: z.string(),
			responsibleRole: z.string(),
			genderStyle: GenderStyleSchema,
			/** ISO yyyy-mm-dd */
			date: z.string()
		})
		.catchall(z.string()),
	selections: z.record(z.string(), z.union([z.boolean(), z.string(), z.array(z.string())])),
	inputs: z.record(z.string(), z.string()),
	customItems: z.record(z.string(), z.array(z.string())),
	appends: z.record(z.string(), z.string()),
	/** Notes for later ("Notizen für die Weiterbearbeitung"), by section id. Form only: never rendered. */
	notes: z.record(z.string(), z.string()),
	options: z.object({
		/** "Erstellt mit dem KI-Leitlinien-Generator …" */
		footerNote: z.boolean()
	}),
	branding: z.object({
		primary: z.string().nullable(),
		/** data: URL, never uploaded */
		logo: z.string().nullable()
	})
});
export type AppState = z.infer<typeof AppStateSchema>;
