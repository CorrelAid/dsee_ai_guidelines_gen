/** Word export. Loaded via dynamic import() only. */
import {
	AlignmentType,
	Document,
	ExternalHyperlink,
	Footer,
	Header,
	HeadingLevel,
	HighlightColor,
	ImageRun,
	LevelFormat,
	Packer,
	PageNumber,
	Paragraph,
	ShadingType,
	TabStopType,
	TableOfContents,
	TextRun,
	type IImageOptions,
	type IParagraphOptions,
	type IRunOptions,
	type ISectionOptions,
	type ParagraphChild
} from 'docx';
import type { DocBlock, DocInline, DocModel } from '#lib/model.ts';
import type { Branding, Theme } from '#lib/schema/theme.ts';
import {
	LABELS,
	imageSize,
	loadLogo,
	numberHeadings,
	palette,
	plainText,
	resolveColor,
	substitute,
	substituteText,
	templateVars,
	toPt,
	type ImageData,
	type Segment
} from '#lib/export/theme-values.ts';
import { fetchBytes } from '#lib/theme/fonts.ts';

export interface DocxAssets {
	fetchBytes: (url: string) => Promise<Uint8Array>;
	/** SVG → PNG for Word's required raster fallback; default uses a canvas (browser only). */
	rasterizeSvg: (svg: Uint8Array, width: number, height: number) => Promise<Uint8Array | null>;
}

const BULLETS = 'bullets';
const HIGHLIGHTS = new Set<string>(Object.values(HighlightColor));

/** Every paragraph gets widow/orphan control (it is a paragraph property in OOXML, not a docDefault in docx). */
const para = (opts: string | IParagraphOptions) =>
	new Paragraph(
		typeof opts === 'string' ? { text: opts, widowControl: true } : { widowControl: true, ...opts }
	);
const twip = (pt: number) => Math.round(pt * 20);
const halfPt = (pt: number) => Math.round(pt * 2);
const hex = (c: string) => c.replace('#', '').toUpperCase();
const PAGE = { A4: { width: 11906, height: 16838 }, LETTER: { width: 12240, height: 15840 } };

type RunStyle = Pick<IRunOptions, 'bold' | 'italics' | 'color' | 'underline' | 'size'>;
type Colors = ReturnType<typeof palette>;

function inlines(
	c: DocInline[],
	theme: Theme,
	colors: Colors,
	style: RunStyle = {}
): ParagraphChild[] {
	return c.flatMap((x): ParagraphChild[] => {
		switch (x.t) {
			case 'text':
				return [new TextRun({ text: x.v, ...style })];
			case 'bold':
				return inlines(x.c, theme, colors, { ...style, bold: true });
			case 'italic':
				return inlines(x.c, theme, colors, { ...style, italics: true });
			case 'link':
				return [
					new ExternalHyperlink({
						link: x.href,
						children: inlines(x.c, theme, colors, {
							...style,
							color: hex(colors.primary),
							underline: {}
						})
					})
				];
			case 'gap':
				return [new TextRun({ text: `[${x.label}]`, ...style, ...gapMark(theme, colors) })];
		}
	});
}

/**
 * `docx.highlightGaps`: `gap` (default) shades the run with `colors.gap` (exact hex, same as PDF and preview);
 * otherwise a Word highlight colour name (Word only knows a fixed palette); anything else falls back to yellow.
 */
function gapMark(theme: Theme, colors: Colors): Partial<IRunOptions> {
	const c = theme.docx.highlightGaps;
	if (c === 'gap')
		return { shading: { type: ShadingType.CLEAR, fill: hex(colors.gap), color: 'auto' } };
	return { highlight: (HIGHLIGHTS.has(c) ? c : 'yellow') as IRunOptions['highlight'] };
}

function segmentRuns(segs: Segment[], style: RunStyle) {
	return segs.map((s) =>
		s.t === 'text'
			? new TextRun({ text: s.v, ...style })
			: new TextRun({
					...style,
					// physical page numbers (cover counts, as in the PDF); SECTIONPAGES isn't supported by LibreOffice
					children: [s.t === 'page' ? PageNumber.CURRENT : PageNumber.TOTAL_PAGES]
				})
	);
}

function blocks(body: DocBlock[], theme: Theme, colors: Colors, level = -1): Paragraph[] {
	const itemSpacing = twip(toPt(theme.list.itemSpacing));
	const indent = twip(toPt(theme.list.indent));
	return body.flatMap((b): Paragraph[] => {
		if (b.t === 'heading') {
			const text = inlines(b.c, theme, colors);
			return [
				para({
					heading: b.level === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3,
					children: b.number ? [new TextRun(`${b.number}\t`), ...text] : text,
					tabStops: b.number ? [{ type: TabStopType.LEFT, position: 567 }] : undefined
				})
			];
		}
		if (b.t === 'p') {
			return [
				para({
					children: inlines(b.c, theme, colors),
					...(level >= 0
						? { indent: { left: indent * (level + 1) }, spacing: { after: itemSpacing } }
						: {})
				})
			];
		}
		return b.items.flatMap((item) =>
			item.c.flatMap((child, i) => {
				if (child.t === 'p' && i === 0)
					return [
						para({
							children: inlines(child.c, theme, colors),
							numbering: { reference: BULLETS, level: level + 1 },
							spacing: { after: itemSpacing }
						})
					];
				return blocks([child], theme, colors, level + 1);
			})
		);
	});
}

async function canvasRasterize(svg: Uint8Array, width: number, height: number) {
	if (typeof document === 'undefined' || typeof Image === 'undefined') return null;
	const url = URL.createObjectURL(
		new Blob([svg as Uint8Array<ArrayBuffer>], { type: 'image/svg+xml' })
	);
	try {
		const img = new Image();
		img.src = url;
		await img.decode();
		const canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = height;
		canvas.getContext('2d')?.drawImage(img, 0, 0, width, height);
		const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
		return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
	} catch {
		return null;
	} finally {
		URL.revokeObjectURL(url);
	}
}

async function logoRun(logo: ImageData, alt: string, assets: DocxAssets): Promise<ImageRun | null> {
	const size = imageSize(logo) ?? { width: 300, height: 100 };
	const height = 83; // ≈ 22 mm at 96 dpi, as in the PDF
	const transformation = { height, width: Math.round((size.width / size.height) * height) };
	const altText = { name: alt, description: alt, title: alt };
	let opts: IImageOptions;
	if (logo.type === 'svg') {
		const scale = 3;
		const png = await assets.rasterizeSvg(
			logo.bytes,
			transformation.width * scale,
			transformation.height * scale
		);
		if (!png) {
			console.warn('docx: SVG logo skipped (no raster fallback available)');
			return null;
		}
		opts = {
			type: 'svg',
			data: logo.bytes,
			fallback: { type: 'png', data: png },
			transformation,
			altText
		};
	} else opts = { type: logo.type, data: logo.bytes, transformation, altText };
	return new ImageRun(opts);
}

/** renderDocx with injectable assets (logo fetch, SVG rasterizer). */
export async function renderDocxWith(
	doc: DocModel,
	theme: Theme,
	branding: Branding,
	assets: Partial<DocxAssets> = {}
): Promise<Blob> {
	const a: DocxAssets = {
		fetchBytes: (url) => fetchBytes(url),
		rasterizeSvg: canvasRasterize,
		...assets
	};
	const colors = palette(theme, branding);
	const vars = templateVars(doc.frame);
	const f = doc.frame;
	// Fonts are referenced by name, not embedded (Roboto/Inter are ~2.9 MB of TTF). OOXML has no font
	// fallback list: where they are not installed Word substitutes its own default. Symbols that must
	// render everywhere (list bullets) use the theme's `docx.fallbackFont` (a system font).
	const font = theme.fonts.body.family;
	const headingFont = theme.fonts.heading.family;
	const lineHeight = Math.round(theme.fonts.lineHeight * 240);
	const m = theme.page.margins;
	const margin = {
		top: twip(toPt(m.top)),
		right: twip(toPt(m.right)),
		bottom: twip(toPt(m.bottom)),
		left: twip(toPt(m.left)),
		header: twip(toPt(m.top) * 0.45),
		footer: twip(toPt(m.bottom) * 0.45)
	};
	const size = PAGE[theme.page.size];
	const contentWidth = size.width - margin.left - margin.right;
	const headingStyle = (h: Theme['headings']['h1']) => ({
		run: {
			font: headingFont,
			size: halfPt(toPt(h.size)),
			bold: theme.fonts.heading.weight >= 600,
			color: hex(resolveColor(h.color, colors))
		},
		paragraph: {
			spacing: {
				before: twip(toPt(h.spaceBefore)),
				after: twip(toPt(h.spaceAfter)),
				line: 276
			},
			keepNext: true,
			keepLines: true
		}
	});
	const muted = { color: hex(colors.muted), size: halfPt(toPt(theme.fonts.baseSize) * 0.9) };

	const barStyle = { color: hex(colors.muted), size: halfPt(toPt(theme.fonts.baseSize) * 0.8) };
	const bar = (left: Segment[], right: Segment[], border: 'top' | 'bottom') =>
		para({
			tabStops: [{ type: TabStopType.RIGHT, position: contentWidth }],
			border: { [border]: { style: 'single', size: 4, color: hex(colors.rule), space: 4 } },
			children: [...segmentRuns(left, barStyle), new TextRun('\t'), ...segmentRuns(right, barStyle)]
		});
	const header = new Header({
		children: [
			bar(substitute(theme.header.left, vars), substitute(theme.header.right, vars), 'bottom')
		]
	});
	const footer = new Footer({
		children: [
			bar(substitute(theme.footer.left, vars), substitute(theme.footer.right, vars), 'top')
		]
	});

	const title = para({
		heading: HeadingLevel.HEADING_1,
		children: inlines(f.title, theme, colors)
	});
	const disclaimer = para({
		children: inlines(f.disclaimer, theme, colors),
		style: 'Muted'
	});

	const sections: ISectionOptions[] = [];
	const pageProps = { size, margin };
	if (theme.cover.enabled) {
		const logo = await loadLogo(theme, branding, a.fetchBytes);
		const logoAlt = vars.orgName ? `${LABELS.logoAlt} ${vars.orgName}` : LABELS.logoAlt;
		const image = logo ? await logoRun(logo, logoAlt, a) : null;
		const c = theme.cover;
		const meta: Paragraph[] = [];
		if (c.showOrgName && vars.orgName)
			meta.push(para({ children: [new TextRun({ text: vars.orgName, bold: true })] }));
		if (c.showDate) meta.push(para(`${LABELS.date}: ${f.dateDisplay}`));
		if (c.showResponsible && f.responsibleRole?.trim())
			meta.push(para(`${LABELS.responsible}: ${f.responsibleRole.trim()}`));
		sections.push({
			properties: { page: pageProps },
			children: [
				...(image ? [para({ children: [image], spacing: { after: 2400 } })] : []),
				para({ children: [], spacing: { before: image ? 0 : 4000 } }),
				title,
				...meta,
				para({ children: [], spacing: { before: 4000 } }),
				disclaimer
			]
		});
	}

	const body = blocks(numberHeadings(doc.body, theme.headings.numbering), theme, colors);
	const footerNote = f.footerNote
		? [
				para({
					style: 'Muted',
					spacing: { before: 480 },
					border: { top: { style: 'single', size: 4, color: hex(colors.rule), space: 6 } },
					children: inlines(f.footerNote, theme, colors)
				})
			]
		: [];
	sections.push({
		properties: { page: pageProps },
		headers: { default: header },
		footers: { default: footer },
		children: [
			...(theme.cover.enabled ? [] : [title, disclaimer]),
			...(theme.toc.enabled
				? [
						para({ children: [new TextRun({ text: LABELS.toc, bold: true })] }),
						new TableOfContents(LABELS.toc, { hyperlink: true, headingStyleRange: '2-3' })
					]
				: []),
			...body,
			...footerNote
		]
	});

	const indent = twip(toPt(theme.list.indent));
	const document = new Document({
		title: substituteText(theme.metadata.title, vars) || plainText(f.title),
		creator: substituteText(theme.metadata.author, vars) || undefined,
		lastModifiedBy: substituteText(theme.metadata.author, vars) || undefined,
		description: plainText(f.disclaimer),
		features: theme.toc.enabled ? { updateFields: true } : undefined,
		hyphenation: { autoHyphenation: theme.fonts.hyphenate },
		styles: {
			default: {
				document: {
					run: {
						font,
						size: halfPt(toPt(theme.fonts.baseSize)),
						color: hex(colors.text),
						language: { value: theme.metadata.language || f.language }
					},
					paragraph: {
						spacing: { after: twip(toPt(theme.paragraph.spaceAfter)), line: lineHeight }
					}
				},
				heading1: headingStyle(theme.headings.h1),
				heading2: headingStyle(theme.headings.h2),
				heading3: headingStyle(theme.headings.h3)
			},
			paragraphStyles: [
				{
					id: 'Muted',
					name: 'Muted',
					basedOn: 'Normal',
					quickFormat: true,
					run: muted
				}
			]
		},
		numbering: {
			config: [
				{
					reference: BULLETS,
					levels: Array.from({ length: 6 }, (_, level) => ({
						level,
						format: LevelFormat.BULLET,
						text: theme.list.bullet,
						alignment: AlignmentType.LEFT,
						style: {
							paragraph: { indent: { left: indent * (level + 1), hanging: indent } },
							run: { font: theme.docx.fallbackFont }
						}
					}))
				}
			]
		},
		sections
	});
	const blob = await Packer.toBlob(document);
	return blob.type
		? blob
		: new Blob([blob], {
				type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
			});
}

export async function renderDocx(doc: DocModel, theme: Theme, branding: Branding): Promise<Blob> {
	return renderDocxWith(doc, theme, branding);
}
