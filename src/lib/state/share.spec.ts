import { describe, expect, it } from 'vitest';
import { content } from '#lib/content.ts';
import { defaultState, migrateState } from '#lib/engine/state.ts';
import { decodeState, encodeState, isShareHash, SHARE_PREFIX } from './share.ts';

const TODAY = '2026-12-07';
const fresh = () => defaultState(content.config, TODAY);

describe('share links', () => {
	it('round-trips a state, without the logo', async () => {
		const state = fresh();
		state.variables.orgName = 'Verein für Datenkompetenz e. V. – „Musterstadt“';
		state.branding = { primary: '#123456', logo: 'data:image/png;base64,AAAA' };
		const hash = await encodeState(state);
		expect(hash.startsWith(SHARE_PREFIX)).toBe(true);
		expect(hash).toMatch(/^[\w.=-]+$/); // URL-safe, no escaping needed
		expect(await decodeState(`#${hash}`)).toEqual({
			...state,
			branding: { primary: '#123456', logo: null }
		});
	});

	it('stays short enough for email and messengers', async () => {
		expect((await encodeState(fresh())).length).toBeLessThan(2000);
	});

	it('decodes a link from an older content version for migration', async () => {
		const old = { ...fresh(), configVersion: '0.9.0' };
		const raw = await decodeState(await encodeState(old));
		const r = migrateState(raw, content.config, TODAY);
		expect(r.outdated).toBe(true);
	});

	it('recognises share fragments only', () => {
		expect(isShareHash('#s=v1.abc')).toBe(true);
		expect(isShareHash('s=v1.abc')).toBe(true);
		expect(isShareHash('#f-grundregeln.tools.liste')).toBe(false);
		expect(isShareHash('')).toBe(false);
	});

	it('refuses damaged or foreign fragments with a readable message', async () => {
		const hash = await encodeState(fresh());
		await expect(decodeState(hash.slice(0, -20))).rejects.toThrow(/beschädigt/);
		await expect(decodeState(`${SHARE_PREFIX}!!!`)).rejects.toThrow(/beschädigt/);
		await expect(decodeState('#main')).rejects.toThrow(/kein Link/);
		await expect(decodeState(SHARE_PREFIX + 'a'.repeat(30_000))).rejects.toThrow(/zu lang/);
	});
});
