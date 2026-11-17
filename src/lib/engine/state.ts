/** Owner: Stream B (engine). Signatures are CONTRACT. Pure functions, no browser APIs. */
import type { ContentConfig } from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';

/** Full state with every config default filled in. `today` is ISO yyyy-mm-dd (injected for testability). */
export function defaultState(config: ContentConfig, today: string): AppState {
	void config;
	void today;
	throw new Error('not implemented (Stream B)');
}

export interface MigrationResult {
	state: AppState;
	/** Human-readable German notices, e.g. dropped unknown keys, applied renames, older version. */
	notices: string[];
	/** true if the input configVersion is older than config.meta.version */
	outdated: boolean;
}

/**
 * Accepts anything (parsed settings file or localStorage blob). Applies meta.migrations.renamed,
 * drops unknown keys/ids/invalid values with a notice, fills missing keys from defaults.
 * Throws only if `raw` is not an object or configId differs.
 */
export function migrateState(raw: unknown, config: ContentConfig, today: string): MigrationResult {
	void raw;
	void config;
	void today;
	throw new Error('not implemented (Stream B)');
}

/** State for one section reset to config defaults ("Abschnitt zurücksetzen"). */
export function resetSection(state: AppState, config: ContentConfig, sectionId: string): AppState {
	void state;
	void config;
	void sectionId;
	throw new Error('not implemented (Stream B)');
}
