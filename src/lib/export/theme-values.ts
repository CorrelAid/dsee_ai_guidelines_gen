/** Owner: Stream E. Helpers shared by themeToCss, renderPdf and renderDocx. */
import type { DocBlock, DocFrame, DocInline } from '#lib/model.ts';
import type { Branding, Theme } from '#lib/schema/theme.ts';

export type Palette = Theme['colors'];

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Theme colours with `branding.primary` applied (ignored unless it is a #rrggbb hex). */
export function palette(theme: Theme, branding?: Branding | null): Palette {
	const primary = branding?.primary && HEX.test(branding.primary) ? branding.primary : null;
	return { ...theme.colors, primary: primary ?? theme.colors.primary };
}

/** A colour value is a palette key (`primary`, `text`, …) or a #rrggbb hex. */
export function resolveColor(ref: string, colors: Palette): string {
	if (ref in colors) return colors[ref as keyof Palette];
	if (HEX.test(ref)) return ref;
	throw new Error(`theme: unknown colour "${ref}" (use a palette key or #rrggbb)`);
}

const PT_PER: Record<string, number> = { pt: 1, mm: 72 / 25.4, cm: 72 / 2.54, px: 0.75 };

/** Theme length ("10.5pt", "22mm", 0) → points. */
export function toPt(len: string | number): number {
	if (typeof len === 'number') return len;
	const m = /^(\d+(?:\.\d+)?)(pt|mm|cm|px)$/.exec(len);
	if (!m) throw new Error(`theme: invalid length "${len}"`);
	return Number(m[1]) * PT_PER[m[2]];
}

/** Piece of a header/footer template: literal text or a page-number field. */
export type Segment = { t: 'text'; v: string } | { t: 'page' } | { t: 'pages' };

export interface TemplateVars {
	orgName: string;
	date: string;
}

export function templateVars(frame: DocFrame): TemplateVars {
	return { orgName: frame.orgName?.trim() ?? '', date: frame.dateDisplay };
}

/** Splits a theme string with {{orgName}} {{date}} {{page}} {{pages}} into segments. Unknown tokens stay literal. */
export function substitute(template: string, vars: TemplateVars): Segment[] {
	const out: Segment[] = [];
	const push = (v: string) => {
		if (!v) return;
		const last = out.at(-1);
		if (last?.t === 'text') last.v += v;
		else out.push({ t: 'text', v });
	};
	let pos = 0;
	for (const m of template.matchAll(/\{\{\s*(\w+)\s*\}\}/g)) {
		push(template.slice(pos, m.index));
		pos = m.index + m[0].length;
		const name = m[1];
		if (name === 'page' || name === 'pages') out.push({ t: name });
		else if (name === 'orgName' || name === 'date') push(vars[name]);
		else push(m[0]);
	}
	push(template.slice(pos));
	return out;
}

/** Substitution for plain strings (metadata): page fields are dropped, whitespace collapsed. */
export function substituteText(template: string, vars: TemplateVars): string {
	return substitute(template, vars)
		.map((s) => (s.t === 'text' ? s.v : ''))
		.join('')
		.replace(/\s+/g, ' ')
		.trim();
}

/**
 * Heading numbers per `headings.numbering`:
 *   "1."  → sections "1.", "2." …; subsections unnumbered
 *   "1.1" → sections "1", "2" …; subsections "1.1", "1.2" …
 *   "none"
 * Returns the body with `number` set (or removed) on every heading.
 */
export function numberHeadings(body: DocBlock[], mode: Theme['headings']['numbering']): DocBlock[] {
	let section = 0;
	let sub = 0;
	return body.map((b) => {
		if (b.t !== 'heading') return b;
		const { number: _ignored, ...rest } = b;
		void _ignored;
		if (b.level === 2) {
			section++;
			sub = 0;
		} else sub++;
		if (mode === 'none') return rest;
		if (b.level === 2) return { ...rest, number: mode === '1.' ? `${section}.` : `${section}` };
		if (mode === '1.1' && section > 0) return { ...rest, number: `${section}.${sub}` };
		return rest;
	});
}

/** Plain text of inline nodes (gaps as `[label]`). */
export function plainText(c: DocInline[]): string {
	return c
		.map((x) => (x.t === 'text' ? x.v : x.t === 'gap' ? `[${x.label}]` : plainText(x.c)))
		.join('');
}

/** "de-DE" → { lang: "de", region: "DE" } */
export function splitLanguage(tag: string): { lang: string; region: string | null } {
	const [lang, region] = tag.split(/[-_]/);
	return { lang: lang.toLowerCase(), region: region ? region.toUpperCase() : null };
}

export type ImageType = 'png' | 'jpg' | 'gif' | 'svg';

export interface ImageData {
	type: ImageType;
	bytes: Uint8Array;
}

const MIME: Record<string, ImageType> = {
	'image/png': 'png',
	'image/jpeg': 'jpg',
	'image/jpg': 'jpg',
	'image/gif': 'gif',
	'image/svg+xml': 'svg'
};

/** Decodes a `data:` URL (base64 or percent-encoded) of a png/jpeg/gif/svg image. Returns null otherwise. */
export function decodeDataUrl(url: string): ImageData | null {
	const m = /^data:([^;,]+)((?:;[^;,]*)*?)(;base64)?,(.*)$/s.exec(url);
	if (!m) return null;
	const type = MIME[m[1].toLowerCase()];
	if (!type) return null;
	const bytes = m[3]
		? Uint8Array.from(atob(m[4]), (ch) => ch.charCodeAt(0))
		: new TextEncoder().encode(decodeURIComponent(m[4]));
	return { type, bytes };
}

/** Image type from a file name / URL extension. */
export function imageTypeFromPath(path: string): ImageType | null {
	const ext = /\.(\w+)(?:[?#].*)?$/.exec(path)?.[1].toLowerCase();
	if (ext === 'jpeg') return 'jpg';
	return ext === 'png' || ext === 'jpg' || ext === 'gif' || ext === 'svg' ? ext : null;
}

/** Theme asset files (theme/assets/**), served via `?url`. Keys are paths relative to theme/. */
const themeAssets = Object.fromEntries(
	Object.entries(
		import.meta.glob<string>('../../../theme/assets/**', {
			query: '?url',
			import: 'default',
			eager: true
		})
	).map(([k, v]) => [k.replace(/^.*\/theme\//, ''), v])
);

/**
 * Logo for the cover: `branding.logo` (data URL) overrides `theme.cover.logo` (path relative to theme/).
 * Returns null if there is none or it can't be loaded.
 */
export async function loadLogo(
	theme: Theme,
	branding: Branding | null | undefined,
	fetchBytes: (url: string) => Promise<Uint8Array>
): Promise<ImageData | null> {
	if (branding?.logo) {
		const img = decodeDataUrl(branding.logo);
		if (img) return img;
	}
	const path = theme.cover.logo;
	if (!path) return null;
	const url = themeAssets[path.replace(/^\.?\//, '')];
	const type = imageTypeFromPath(path);
	if (!url || !type) {
		console.warn(`theme: cover.logo "${path}" not found under theme/`);
		return null;
	}
	try {
		return { type, bytes: await fetchBytes(url) };
	} catch (e) {
		console.warn(`theme: could not load cover.logo "${path}"`, e);
		return null;
	}
}

/** Pixel size of a png/jpg/gif/svg image, or null if it can't be determined. */
export function imageSize(img: ImageData): { width: number; height: number } | null {
	const b = img.bytes;
	const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
	try {
		if (img.type === 'png') return { width: dv.getUint32(16), height: dv.getUint32(20) };
		if (img.type === 'gif') return { width: dv.getUint16(6, true), height: dv.getUint16(8, true) };
		if (img.type === 'jpg') {
			let i = 2;
			while (i < b.length) {
				if (b[i] !== 0xff) return null;
				const marker = b[i + 1];
				const len = dv.getUint16(i + 2);
				if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
					return { height: dv.getUint16(i + 5), width: dv.getUint16(i + 7) };
				i += 2 + len;
			}
			return null;
		}
		const svg = new TextDecoder().decode(b);
		const root = /<svg\b[^>]*>/i.exec(svg)?.[0] ?? '';
		const attr = (n: string) => new RegExp(`\\s${n}\\s*=\\s*["']([^"']*)["']`, 'i').exec(root)?.[1];
		const num = (v?: string) => (v && /^[\d.]+(px)?$/.test(v) ? parseFloat(v) : NaN);
		const [w, h] = [num(attr('width')), num(attr('height'))];
		if (w > 0 && h > 0) return { width: w, height: h };
		const vb = attr('viewBox')
			?.trim()
			.split(/[\s,]+/)
			.map(Number);
		if (vb?.length === 4 && vb[2] > 0 && vb[3] > 0) return { width: vb[2], height: vb[3] };
		return null;
	} catch {
		return null;
	}
}

/** Fixed German labels used in exported documents. */
export const LABELS = {
	date: 'Stand',
	responsible: 'Verantwortlich',
	toc: 'Inhalt',
	logoAlt: 'Logo'
} as const;
