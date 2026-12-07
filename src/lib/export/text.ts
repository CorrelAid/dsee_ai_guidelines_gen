/**
 * Text exports for the clipboard: HTML (pastes formatted into Google Docs, Word, mail), Markdown and
 * plain text. Same content and order as the Word file: title, date line, disclaimer, body, footer note.
 * Only the HTML carries the design settings (logo, accent colour): Markdown and plain text can't hold an
 * embedded image, and the logo is never uploaded anywhere that a link could point to.
 */
import type { DocBlock, DocInline, DocModel } from '#lib/model.ts';
import type { Branding, Theme } from '#lib/schema/theme.ts';
import { fetchBytes } from '#lib/theme/fonts.ts';
import { canvasRasterize } from './raster.ts';
import {
	LABELS,
	imageSize,
	loadLogo,
	numberHeadings,
	palette,
	plainText,
	resolveColor,
	templateVars
} from './theme-values.ts';

export type TextFormat = 'html' | 'markdown' | 'plain';

/** "Stand: 17.11.2026 · Verantwortlich: Vorstand" */
function metaLine(doc: DocModel): string {
	const f = doc.frame;
	const role = f.responsibleRole?.trim();
	return `${LABELS.date}: ${f.dateDisplay}${role ? ` · ${LABELS.responsible}: ${role}` : ''}`;
}

const heading = (b: Extract<DocBlock, { t: 'heading' }>, text: string) =>
	b.number ? `${b.number} ${text}` : text;

// ---------- HTML ----------

const esc = (s: string) =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function htmlInlines(c: DocInline[], gap: string): string {
	return c
		.map((x) => {
			switch (x.t) {
				case 'text':
					return esc(x.v);
				case 'bold':
					return `<strong>${htmlInlines(x.c, gap)}</strong>`;
				case 'italic':
					return `<em>${htmlInlines(x.c, gap)}</em>`;
				case 'link':
					return `<a href="${esc(x.href)}">${htmlInlines(x.c, gap)}</a>`;
				case 'gap':
					// inline style: editors keep a background colour, not a <mark> element or a class
					return `<span style="background-color:${gap}">[${esc(x.label)}]</span>`;
			}
		})
		.join('');
}

function htmlBlocks(body: DocBlock[], gap: string): string {
	return body
		.map((b) => {
			if (b.t === 'heading') {
				const n = b.number ? `${esc(b.number)} ` : '';
				return `<h${b.level}>${n}${htmlInlines(b.c, gap)}</h${b.level}>`;
			}
			if (b.t === 'p') return `<p>${htmlInlines(b.c, gap)}</p>`;
			const items = b.items.map((item) => {
				// the leading paragraph goes straight into <li> so editors don't add blank lines
				const [first, ...rest] = item.c;
				if (first?.t !== 'p') return `<li>${htmlBlocks(item.c, gap)}</li>`;
				return `<li>${htmlInlines(first.c, gap)}${htmlBlocks(rest, gap)}</li>`;
			});
			return `<ul>${items.join('')}</ul>`;
		})
		.join('\n');
}

/** Logo for the HTML copy, embedded as a data URL so nothing has to be hosted. */
export interface HtmlLogo {
	src: string;
	width: number;
	height: number;
	alt: string;
}

const LOGO_HEIGHT = 64; // CSS px; about the size of the logo on the PDF cover

function base64(bytes: Uint8Array): string {
	let bin = '';
	for (let i = 0; i < bytes.length; i += 0x8000)
		bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(bin);
}

const MIME = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml' };

/**
 * The logo (`branding.logo`, else `theme.cover.logo`) as an <img>-ready data URL. SVG is turned into a PNG,
 * since Google Docs and Word don't take pasted SVG. Null when there is none or it can't be prepared.
 */
export async function htmlLogo(
	theme: Theme,
	branding: Branding | null | undefined,
	doc: DocModel,
	rasterize = canvasRasterize
): Promise<HtmlLogo | null> {
	const img = await loadLogo(theme, branding, fetchBytes);
	if (!img) return null;
	const size = imageSize(img) ?? { width: 3, height: 1 };
	const height = LOGO_HEIGHT;
	const width = Math.round((size.width / size.height) * height);
	const org = templateVars(doc.frame).orgName;
	const alt = org ? `${LABELS.logoAlt} ${org}` : LABELS.logoAlt;
	if (img.type !== 'svg')
		return { src: `data:${MIME[img.type]};base64,${base64(img.bytes)}`, width, height, alt };
	const png = await rasterize(img.bytes, width * 3, height * 3);
	return png ? { src: `data:image/png;base64,${base64(png)}`, width, height, alt } : null;
}

/** Body blocks only (e.g. one section from the preview), headings as given (numbered or not). */
export function bodyHtml(body: DocBlock[], theme: Theme, branding?: Branding | null): string {
	const colors = palette(theme, branding);
	// heading colours inline: pasted HTML keeps inline styles, not classes
	const colour = (level: 2 | 3) => resolveColor(theme.headings[`h${level}`].color, colors);
	return htmlBlocks(body, colors.gap).replace(
		/<h([23])>/g,
		(_, l: string) => `<h${l} style="color:${colour(Number(l) as 2 | 3)}">`
	);
}

export function toHtml(
	doc: DocModel,
	theme: Theme,
	branding?: Branding | null,
	logo?: HtmlLogo | null
): string {
	const f = doc.frame;
	const colors = palette(theme, branding);
	const { gap, muted } = colors;
	const small = (c: DocInline[]) => `<p style="color:${muted}"><em>${htmlInlines(c, gap)}</em></p>`;
	const colour = (level: 1 | 2 | 3) => resolveColor(theme.headings[`h${level}`].color, colors);
	const body = bodyHtml(numberHeadings(doc.body, theme.headings.numbering), theme, branding);
	return [
		...(logo
			? [
					`<p><img src="${logo.src}" width="${logo.width}" height="${logo.height}" alt="${esc(logo.alt)}"></p>`
				]
			: []),
		`<h1 style="color:${colour(1)}">${htmlInlines(f.title, gap)}</h1>`,
		`<p>${esc(metaLine(doc))}</p>`,
		small(f.disclaimer),
		body,
		...(f.footerNote ? ['<hr>', small(f.footerNote)] : [])
	].join('\n');
}

// ---------- Markdown ----------

/** Escapes characters Markdown would read as syntax. */
const mdEsc = (s: string) =>
	s
		.replace(/[\\`*_[\]<>|]/g, '\\$&')
		.replace(/^(\s*)([#>+-]|\d+\.)(?=\s)/gm, (_, sp, m) => `${sp}\\${m}`);

/** Puts emphasis markers inside surrounding spaces ("** a **" is not bold in Markdown). */
function wrap(marker: string, inner: string): string {
	const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner)!;
	return m[2] ? `${m[1]}${marker}${m[2]}${marker}${m[3]}` : inner;
}

function mdInlines(c: DocInline[]): string {
	return c
		.map((x) => {
			switch (x.t) {
				case 'text':
					return mdEsc(x.v);
				case 'bold':
					return wrap('**', mdInlines(x.c));
				case 'italic':
					return wrap('_', mdInlines(x.c));
				case 'link':
					return `[${mdInlines(x.c)}](<${x.href.replace(/[<>]/g, encodeURIComponent)}>)`;
				case 'gap':
					return `\\[${mdEsc(x.label)}\\]`;
			}
		})
		.join('');
}

function mdBlocks(body: DocBlock[], indent = ''): string[] {
	return body.map((b) => {
		if (b.t === 'heading') return `${'#'.repeat(b.level)} ${heading(b, mdInlines(b.c))}`;
		if (b.t === 'p') return indent + mdInlines(b.c);
		return b.items
			.map((item) => {
				const [first, ...rest] = item.c;
				const lead = first?.t === 'p' ? mdInlines(first.c) : '';
				const tail = (first?.t === 'p' ? rest : item.c).flatMap((child) =>
					mdBlocks([child], `${indent}  `)
				);
				return [`${indent}- ${lead}`, ...tail].join('\n');
			})
			.join('\n');
	});
}

export function toMarkdown(doc: DocModel, theme: Theme): string {
	const f = doc.frame;
	return [
		`# ${mdInlines(f.title)}`,
		mdEsc(metaLine(doc)),
		wrap('_', mdInlines(f.disclaimer)),
		...mdBlocks(numberHeadings(doc.body, theme.headings.numbering)),
		...(f.footerNote ? ['---', wrap('_', mdInlines(f.footerNote))] : [])
	]
		.filter(Boolean)
		.join('\n\n')
		.concat('\n');
}

// ---------- plain text ----------

/** Plain text of inline nodes; a link whose text isn't its address gets the address in brackets. */
function plainInlines(c: DocInline[]): string {
	return c
		.map((x) => {
			if (x.t === 'link') {
				const text = plainInlines(x.c);
				const bare = x.href.replace(/^mailto:/, '');
				return text === x.href || text === bare ? text : `${text} (${bare})`;
			}
			if (x.t === 'bold' || x.t === 'italic') return plainInlines(x.c);
			return plainText([x]);
		})
		.join('');
}

function plainBlocks(body: DocBlock[], indent = ''): string[] {
	return body.map((b) => {
		if (b.t === 'heading') return heading(b, plainInlines(b.c));
		if (b.t === 'p') return indent + plainInlines(b.c);
		return b.items
			.map((item) => {
				const [first, ...rest] = item.c;
				const lead = first?.t === 'p' ? plainInlines(first.c) : '';
				const tail = (first?.t === 'p' ? rest : item.c).flatMap((child) =>
					plainBlocks([child], `${indent}  `)
				);
				return [`${indent}• ${lead}`, ...tail].join('\n');
			})
			.join('\n');
	});
}

/** Body blocks only, as plain text. */
export function bodyPlainText(body: DocBlock[]): string {
	return plainBlocks(body).filter(Boolean).join('\n\n').concat('\n');
}

export function toPlainText(doc: DocModel, theme: Theme): string {
	const f = doc.frame;
	return [
		plainInlines(f.title),
		metaLine(doc),
		plainInlines(f.disclaimer),
		...plainBlocks(numberHeadings(doc.body, theme.headings.numbering)),
		...(f.footerNote ? [plainInlines(f.footerNote)] : [])
	]
		.filter(Boolean)
		.join('\n\n')
		.concat('\n');
}
