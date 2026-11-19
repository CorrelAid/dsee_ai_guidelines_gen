import { describe, expect, it } from 'vitest';
import { ChangelogSchema, type Changelog } from '#lib/schema/changelog.ts';
import type { ContentConfig } from '#lib/schema/content.ts';
import { changesSince, compareSemver } from './changelog.ts';
import { validateChangelog } from './validate.ts';

const entry = (version: string, sections?: string[]) => ({
	version,
	date: '2026-11-17',
	changes: ['x'],
	...(sections ? { sections } : {})
});
const log: Changelog = [entry('0.10.0'), entry('0.9.1'), entry('0.9.0')];
const versions = (c: Changelog) => c.map((e) => e.version);

describe('compareSemver', () => {
	it('compares numerically, not as strings', () => {
		expect(compareSemver('0.10.0', '0.9.0')).toBe(1);
		expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
		expect(compareSemver('1.2.3', '1.10.0')).toBe(-1);
	});
	it('returns null for non-semver', () => {
		expect(compareSemver('1.0', '1.0.0')).toBeNull();
		expect(compareSemver('1.0.0', 'abc')).toBeNull();
	});
});

describe('changesSince', () => {
	it('returns the entries newer than the old version, newest first', () => {
		expect(versions(changesSince(log, '0.9.0'))).toEqual(['0.10.0', '0.9.1']);
		expect(versions(changesSince(log, '0.9.1'))).toEqual(['0.10.0']);
	});
	it('returns nothing for the current or a newer version', () => {
		expect(changesSince(log, '0.10.0')).toEqual([]);
		expect(changesSince(log, '1.0.0')).toEqual([]);
	});
	it('returns every entry for an unknown version below the first entry', () => {
		expect(versions(changesSince(log, '0.1.0'))).toEqual(['0.10.0', '0.9.1', '0.9.0']);
	});
	it('returns every entry for a missing or invalid old version', () => {
		for (const v of [undefined, null, 42, '', 'abc', '1.0'])
			expect(changesSince(log, v)).toHaveLength(3);
	});
	it('handles a missing or empty changelog', () => {
		expect(changesSince(undefined, '0.9.0')).toEqual([]);
		expect(changesSince([], '0.9.0')).toEqual([]);
	});
	it('skips entries with an invalid version', () => {
		expect(versions(changesSince([entry('x'), entry('0.2.0')], '0.1.0'))).toEqual(['0.2.0']);
	});
});

describe('ChangelogSchema', () => {
	it('accepts the entry shape', () => {
		expect(ChangelogSchema.safeParse([entry('1.0.0', ['a'])]).success).toBe(true);
	});
	it.each([
		['bad version', { ...entry('1.0.0'), version: '1.0' }],
		['bad date', { ...entry('1.0.0'), date: '17.11.2026' }],
		['impossible date', { ...entry('1.0.0'), date: '2026-02-30' }],
		['no changes', { ...entry('1.0.0'), changes: [] }],
		['unknown key', { ...entry('1.0.0'), extra: 1 }]
	])('rejects %s', (_, e) => {
		expect(ChangelogSchema.safeParse([e]).success).toBe(false);
	});
});

describe('validateChangelog', () => {
	const config = {
		meta: { version: '0.10.0' },
		sections: [{ id: 'a' }]
	} as unknown as ContentConfig;
	const msgs = (c: Changelog) => validateChangelog(c, config).map((e) => e.message);
	it('accepts a sorted changelog whose newest entry is meta.version', () => {
		expect(msgs([entry('0.10.0', ['a', 'setup']), entry('0.9.0')])).toEqual([]);
	});
	it('rejects unknown section ids', () => {
		expect(msgs([entry('0.10.0', ['nope'])])).toEqual(['unknown section id "nope"']);
	});
	it('rejects unsorted or duplicate versions', () => {
		expect(msgs([entry('0.10.0'), entry('0.9.0'), entry('0.9.1')])[0]).toMatch(/sorted/);
		expect(msgs([entry('0.10.0'), entry('0.10.0')])[0]).toMatch(/sorted/);
	});
	it('rejects a newest entry that differs from meta.version', () => {
		expect(msgs([entry('0.9.0')])[0]).toMatch(/must match meta.version/);
	});
	it('rejects an empty changelog', () => {
		expect(msgs([])).toEqual(['changelog is empty']);
	});
});
