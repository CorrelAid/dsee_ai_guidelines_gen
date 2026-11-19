/** Changelog helpers: semver compare and the entries a user has not seen yet. */
import type { Changelog, ChangelogEntry } from '#lib/schema/changelog.ts';

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

/** -1 / 0 / 1, or null if either side isn't x.y.z */
export function compareSemver(a: string, b: string): number | null {
	const ma = SEMVER.exec(a);
	const mb = SEMVER.exec(b);
	if (!ma || !mb) return null;
	for (let i = 1; i <= 3; i++) {
		const d = Number(ma[i]) - Number(mb[i]);
		if (d !== 0) return Math.sign(d);
	}
	return 0;
}

/**
 * Entries newer than `fromVersion`, in the order of `changelog` (newest first).
 * Same or newer `fromVersion` gives []. A missing or invalid `fromVersion` gives every entry
 * (we can't tell what the user has seen). Entries with an invalid version are skipped.
 */
export function changesSince(
	changelog: Changelog | undefined,
	fromVersion: unknown
): ChangelogEntry[] {
	if (!changelog) return [];
	const from = typeof fromVersion === 'string' ? fromVersion : '';
	const fromValid = SEMVER.test(from);
	return changelog.filter((e) => {
		if (!SEMVER.test(e.version)) return false;
		return fromValid ? (compareSemver(e.version, from) ?? 0) > 0 : true;
	});
}
