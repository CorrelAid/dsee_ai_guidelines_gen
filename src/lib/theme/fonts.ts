/**
 * Document fonts: Roboto (body) and Inter (headings), the same roles as the CorrelAid website's
 * --font-family-main / --font-family-accent. Static TTFs (OFL, see theme/fonts/OFL-*.txt) because
 * Typst handles variable fonts poorly. URLs come from Vite `?url` imports, so the files are served
 * from our own origin (never a CDN).
 */
import robotoRegular from '../../../theme/fonts/Roboto-Regular.ttf?url';
import robotoItalic from '../../../theme/fonts/Roboto-Italic.ttf?url';
import robotoBold from '../../../theme/fonts/Roboto-Bold.ttf?url';
import robotoBoldItalic from '../../../theme/fonts/Roboto-BoldItalic.ttf?url';
import interRegular from '../../../theme/fonts/Inter-Regular.ttf?url';
import interSemiBold from '../../../theme/fonts/Inter-SemiBold.ttf?url';
import interBold from '../../../theme/fonts/Inter-Bold.ttf?url';

export type FontFace =
	| 'regular'
	| 'italic'
	| 'bold'
	| 'boldItalic'
	| 'headingRegular'
	| 'headingSemiBold'
	| 'headingBold';
export type FontFiles = Record<FontFace, Uint8Array>;

export interface FontFaceInfo {
	family: string;
	weight: number;
	style: 'normal' | 'italic';
	url: string;
}

export const fontFaces: Record<FontFace, FontFaceInfo> = {
	regular: { family: 'Roboto', weight: 400, style: 'normal', url: robotoRegular },
	italic: { family: 'Roboto', weight: 400, style: 'italic', url: robotoItalic },
	bold: { family: 'Roboto', weight: 700, style: 'normal', url: robotoBold },
	boldItalic: { family: 'Roboto', weight: 700, style: 'italic', url: robotoBoldItalic },
	headingRegular: { family: 'Inter', weight: 400, style: 'normal', url: interRegular },
	headingSemiBold: { family: 'Inter', weight: 600, style: 'normal', url: interSemiBold },
	headingBold: { family: 'Inter', weight: 700, style: 'normal', url: interBold }
};

export const fontUrls = Object.fromEntries(
	Object.entries(fontFaces).map(([k, f]) => [k, f.url])
) as Record<FontFace, string>;

export async function fetchBytes(url: string, fetcher: typeof fetch = fetch): Promise<Uint8Array> {
	const res = await fetcher(url);
	if (!res.ok) throw new Error(`could not load ${url}: HTTP ${res.status}`);
	return new Uint8Array(await res.arrayBuffer());
}

/** Fetches all font files. Tests pass bytes read from disk instead (see renderers' `assets`). */
export async function loadFontFiles(fetcher: typeof fetch = fetch): Promise<FontFiles> {
	const faces = Object.keys(fontUrls) as FontFace[];
	const bytes = await Promise.all(faces.map((f) => fetchBytes(fontUrls[f], fetcher)));
	return Object.fromEntries(faces.map((f, i) => [f, bytes[i]])) as FontFiles;
}
