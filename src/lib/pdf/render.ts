/**
 * PDF export. Loaded via dynamic import() only.
 *
 * PDF via typst.ts (Typst 0.14 compiled to wasm), decision record: https://github.com/CorrelAid/dsee_ai_guidelines_gen/blob/9bc49b4e4a624169efaf698e8a2f5df197d28bd7/docs/adr/001-pdf-renderer.md.
 * The wasm (~28 MB, ~11 MB gzip) and the fonts are fetched from our own origin on first use.
 */
import type { DocModel } from '#lib/model.ts';
import type { Branding, Theme } from '#lib/schema/theme.ts';
import {
	LABELS,
	loadLogo,
	numberHeadings,
	palette,
	plainText,
	resolveColor,
	splitLanguage,
	substitute,
	substituteText,
	templateVars,
	toPt
} from '#lib/export/theme-values.ts';
import { fetchBytes, loadFontFiles, type FontFiles } from '#lib/theme/fonts.ts';
import { createTypstCompiler, type TypstCompiler } from '@myriaddreamin/typst.ts/compiler';
import {
	disableDefaultFontAssets,
	loadFonts
} from '@myriaddreamin/typst.ts/dist/esm/options.init.mjs';
import wasmUrl from '@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm?url';
import template from './template.typ?raw';
import { fetchWithProgress, type PdfProgress } from './progress.ts';

export type { PdfProgress };

/** Set while a renderPdf call with onProgress runs; the default wasm loader reports to it. */
let progressListener: ((p: PdfProgress) => void) | null = null;

/** Injectable resources; defaults fetch from our origin. Tests pass bytes read from disk. */
export interface PdfAssets {
	fonts: () => Promise<FontFiles>;
	/** typst compiler wasm: bytes, a URL or a fetch Response */
	wasm: () => Promise<Uint8Array | ArrayBuffer | Response | string>;
	fetchBytes: (url: string) => Promise<Uint8Array>;
}

const defaultAssets: PdfAssets = {
	fonts: () => loadFontFiles(),
	wasm: () => fetchWithProgress(wasmUrl, (p) => progressListener?.(p)),
	fetchBytes: (url) => fetchBytes(url)
};

let compiler: Promise<TypstCompiler> | null = null;

function getCompiler(assets: PdfAssets): Promise<TypstCompiler> {
	compiler ??= (async () => {
		const fonts = await assets.fonts();
		const c = createTypstCompiler();
		await c.init({
			getModule: () => assets.wasm() as never,
			// never fetch Typst's default fonts from a CDN
			beforeBuild: [disableDefaultFontAssets(), loadFonts(Object.values(fonts), { assets: false })]
		});
		return c;
	})().catch((e) => {
		compiler = null;
		throw e;
	});
	return compiler;
}

/** The JSON handed to template.typ. Exported for tests. */
export function buildPdfData(
	doc: DocModel,
	theme: Theme,
	branding: Branding,
	logoPath: string | null
) {
	const colors = palette(theme, branding);
	const vars = templateVars(doc.frame);
	const { lang, region } = splitLanguage(theme.metadata.language || doc.frame.language);
	const heading = (h: Theme['headings']['h1']) => ({
		size: toPt(h.size),
		color: resolveColor(h.color, colors),
		before: toPt(h.spaceBefore),
		after: toPt(h.spaceAfter)
	});
	const m = theme.page.margins;
	const cover = theme.cover;
	const f = doc.frame;
	return {
		meta: {
			title: substituteText(theme.metadata.title, vars) || plainText(f.title),
			author: substituteText(theme.metadata.author, vars) || [],
			lang,
			region
		},
		theme: {
			page: {
				paper: theme.page.size === 'LETTER' ? 'us-letter' : 'a4',
				top: toPt(m.top),
				right: toPt(m.right),
				bottom: toPt(m.bottom),
				left: toPt(m.left)
			},
			font: {
				body: theme.fonts.body.family,
				heading: theme.fonts.heading.family,
				headingWeight: theme.fonts.heading.weight,
				size: toPt(theme.fonts.baseSize),
				lineHeight: theme.fonts.lineHeight,
				hyphenate: theme.fonts.hyphenate
			},
			colors,
			h1: heading(theme.headings.h1),
			h2: heading(theme.headings.h2),
			h3: heading(theme.headings.h3),
			paragraph: { after: toPt(theme.paragraph.spaceAfter) },
			list: {
				bullet: theme.list.bullet,
				indent: toPt(theme.list.indent),
				itemSpacing: toPt(theme.list.itemSpacing)
			}
		},
		header: {
			left: substitute(theme.header.left, vars),
			right: substitute(theme.header.right, vars)
		},
		footer: {
			left: substitute(theme.footer.left, vars),
			right: substitute(theme.footer.right, vars)
		},
		cover: cover.enabled
			? {
					logo: logoPath,
					logoAlt: vars.orgName ? `${LABELS.logoAlt} ${vars.orgName}` : LABELS.logoAlt,
					org: cover.showOrgName && vars.orgName ? vars.orgName : null,
					date: cover.showDate ? `${LABELS.date}: ${f.dateDisplay}` : null,
					responsible:
						cover.showResponsible && f.responsibleRole?.trim()
							? `${LABELS.responsible}: ${f.responsibleRole.trim()}`
							: null
				}
			: null,
		toc: theme.toc.enabled,
		tocTitle: LABELS.toc,
		title: f.title,
		disclaimer: f.disclaimer,
		footerNote: f.footerNote,
		body: numberHeadings(doc.body, theme.headings.numbering)
	};
}

/** renderPdf with injectable assets (fonts, wasm, fetch). */
export async function renderPdfWith(
	doc: DocModel,
	theme: Theme,
	branding: Branding,
	assets: Partial<PdfAssets> = {}
): Promise<Blob> {
	const a = { ...defaultAssets, ...assets };
	const c = await getCompiler(a);
	progressListener?.({ phase: 'compile' });
	const logo = theme.cover.enabled ? await loadLogo(theme, branding, a.fetchBytes) : null;
	const logoPath = logo ? `/logo.${logo.type}` : null;
	const data = buildPdfData(doc, theme, branding, logoPath);

	c.resetShadow();
	c.addSource('/main.typ', template);
	c.mapShadow('/data.json', new TextEncoder().encode(JSON.stringify(data)));
	if (logo && logoPath) c.mapShadow(logoPath, logo.bytes);

	const res = await c.compile({ mainFilePath: '/main.typ', format: 1, diagnostics: 'unix' });
	if (!res.result) {
		throw new Error(`PDF-Erstellung fehlgeschlagen:\n${(res.diagnostics ?? []).join('\n')}`);
	}
	return new Blob([res.result as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
}

export async function renderPdf(
	doc: DocModel,
	theme: Theme,
	branding: Branding,
	onProgress?: (p: PdfProgress) => void
): Promise<Blob> {
	progressListener = onProgress ?? null;
	try {
		return await renderPdfWith(doc, theme, branding);
	} finally {
		progressListener = null;
	}
}
