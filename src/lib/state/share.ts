/**
 * Share links: the settings packed into the URL fragment, `#s=v1.<data>` (#23).
 *
 * <data> = base64url(deflate-raw(JSON)). The fragment never reaches the server or the offline
 * cache, so every link serves the same prerendered page. The full state is encoded (not only the
 * changes from the defaults), so a link keeps its meaning when content defaults change later;
 * migrateState() handles links from older content versions like any saved state.
 * The logo is left out: as a data URL it is far too big for a link.
 *
 * Pure apart from the Compression Streams API (browsers and Node ≥ 18).
 */
import type { AppState } from '#lib/schema/state.ts';

/** Fragment prefix (without '#'); the version lets the encoding change later. */
export const SHARE_PREFIX = 's=v1.';

/** Longer fragments are refused before decompressing (a real link is ~1–2k characters). */
const MAX_LENGTH = 20_000;

async function transform(
	bytes: Uint8Array<ArrayBuffer>,
	stream: CompressionStream | DecompressionStream
): Promise<Uint8Array<ArrayBuffer>> {
	const out = new Blob([bytes]).stream().pipeThrough(stream);
	return new Uint8Array(await new Response(out).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array): string {
	let bin = '';
	for (const b of bytes) bin += String.fromCharCode(b);
	return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): Uint8Array<ArrayBuffer> {
	const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
	return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** The fragment for a state, without '#': `s=v1.<data>`. */
export async function encodeState(state: AppState): Promise<string> {
	const shared: AppState = { ...state, branding: { ...state.branding, logo: null } };
	const json = new TextEncoder().encode(JSON.stringify(shared));
	return SHARE_PREFIX + toBase64Url(await transform(json, new CompressionStream('deflate-raw')));
}

/** true if a URL fragment (with or without '#') is a share link. */
export function isShareHash(hash: string): boolean {
	return hash.replace(/^#/, '').startsWith(SHARE_PREFIX);
}

/**
 * The raw settings from a share fragment (with or without '#'), for migrateState().
 * Throws with a German message if the fragment is damaged.
 */
export async function decodeState(hash: string): Promise<unknown> {
	const frag = hash.replace(/^#/, '');
	if (!frag.startsWith(SHARE_PREFIX)) throw new Error('Das ist kein Link mit Einstellungen.');
	const data = frag.slice(SHARE_PREFIX.length);
	if (data.length > MAX_LENGTH) throw new Error('Der Link ist zu lang.');
	try {
		const bytes = await transform(fromBase64Url(data), new DecompressionStream('deflate-raw'));
		return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
	} catch {
		throw new Error('Der Link ist unvollständig oder beschädigt.');
	}
}
