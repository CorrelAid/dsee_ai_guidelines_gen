/**
 * Owner: Stream E. Body font files (Source Sans 3, OFL, see theme/fonts/OFL.txt).
 * URLs come from Vite `?url` imports, so the files are served from our own origin (never a CDN).
 */
import regular from '../../../theme/fonts/SourceSans3-Regular.ttf?url';
import italic from '../../../theme/fonts/SourceSans3-It.ttf?url';
import bold from '../../../theme/fonts/SourceSans3-Bold.ttf?url';
import boldItalic from '../../../theme/fonts/SourceSans3-BoldIt.ttf?url';

export type FontFace = 'regular' | 'italic' | 'bold' | 'boldItalic';
export type FontFiles = Record<FontFace, Uint8Array>;

export const fontUrls: Record<FontFace, string> = { regular, italic, bold, boldItalic };

export async function fetchBytes(url: string, fetcher: typeof fetch = fetch): Promise<Uint8Array> {
	const res = await fetcher(url);
	if (!res.ok) throw new Error(`could not load ${url}: HTTP ${res.status}`);
	return new Uint8Array(await res.arrayBuffer());
}

/** Fetches the four font files. Tests pass bytes read from disk instead (see renderers' `assets`). */
export async function loadFontFiles(fetcher: typeof fetch = fetch): Promise<FontFiles> {
	const faces = Object.keys(fontUrls) as FontFace[];
	const bytes = await Promise.all(faces.map((f) => fetchBytes(fontUrls[f], fetcher)));
	return Object.fromEntries(faces.map((f, i) => [f, bytes[i]])) as FontFiles;
}
