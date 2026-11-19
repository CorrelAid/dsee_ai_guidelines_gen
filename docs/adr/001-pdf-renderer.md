# ADR 001 – PDF renderer: typst.ts instead of pdfmake

- Status: accepted (2026-11-17)
- Deciders: project lead, after the spike; with two safeguards: a download/progress status on the first PDF export and a one-click Word fallback if the PDF can't be created

## Context

The guideline is exported as PDF fully in the browser (static site, no server), from the `DocModel`
and styled only by `theme/theme.yaml`. The renderer is lazy-loaded with `import()` when the user
clicks "Download", so it does not count against the initial bundle budget.

What matters for the output:

- **Accessibility**: a tagged PDF (structure tree with headings, lists, paragraphs, document
  language) so screen readers can use it. PDF/UA needs Typst ≥ 0.14.
- **German typesetting**: hyphenation (long compounds such as
  „Auftragsverarbeitungsverträge“), no orphans/widows, headings kept with the next block.
- **Cost**: download size of the lazy chunk, generation time.

## Options

1. **pdfmake 0.3.14** (pdfkit underneath): JS document definition → PDF.
2. **typst.ts 0.7.0** (`@myriaddreamin/typst.ts` + `@myriaddreamin/typst-ts-web-compiler`): the
   Typst compiler as wasm. A Typst template reads the DocModel as JSON, so user text is never parsed
   as markup.

## Spike

Both rendered `tests/fixtures/docmodel/sample.json` plus 30 filler sentences with long compounds,
Source Sans 3, A4, in node 22 (typst.ts wasm runs in node unchanged). Inspected with `pdfinfo`,
`qpdf --qdf`, `pdftotext` and by eye. Spike code was deleted after this ADR.

| Criterion                             | pdfmake 0.3.14                                                  | typst.ts 0.7.0                                                                                          |
| ------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Compiler version                      | –                                                               | Typst **0.14.2** (`Creator: Typst 0.14.2`, krilla 0.6)                                                  |
| Tagged PDF                            | **no** – `tagged: true` only writes `/MarkInfo`; 0 `StructElem` | **yes** – `StructTreeRoot`, `Document/Title/H1/H2/P/L/LI/Lbl/LBody/Strong`, `/Lang`; default on         |
| PDF/UA-1                              | no                                                              | Typst can, but typst.ts 0.7 exposes no PDF export options, so no formal PDF/UA flag (tagged only)       |
| German hyphenation                    | **none** (needs an extra lib + soft hyphens)                    | built in (`lang: "de"`), checked: „Auftragsverarbei-tungsverträge“                                      |
| Orphans / widows                      | none                                                            | widow/orphan costs; headings stick to the next block                                                    |
| Keep heading with next                | only via `pageBreakBefore` callback                             | default                                                                                                 |
| Lazy JS (gzip)                        | 293 KB (`pdfmake.min.js` 835 KB raw, includes pdfkit/fontkit)   | 11.6 KB (render chunk 5.1 KB + wasm shim 6.5 KB)                                                        |
| Wasm (gzip / brotli)                  | –                                                               | **28.3 MB raw → 10.9 MB gzip / 7.1 MB brotli**                                                          |
| Fonts (shared with the web UI)        | 4 × TTF 1.49 MB → 0.72 MB gzip                                  | same                                                                                                    |
| Generation time (node, sample + 30 ¶) | 187 ms                                                          | first 250–700 ms (wasm compile + font load), then ~7 ms                                                 |
| Output size                           | 23 KB                                                           | 39 KB (structure tree)                                                                                  |
| External requests                     | none if fonts are in the vfs                                    | none with `disableDefaultFontAssets()` + `loadFonts(…, { assets: false })` (default would hit jsDelivr) |

## Decision

**typst.ts.** It is the only option that gives a tagged PDF, German hyphenation and orphan/keep-with-next
control without extra code; pdfmake would need a hyphenation dependency and still produce an
untagged PDF. The cost is a one-time ~11 MB (gzip) wasm download on the first PDF export, served
from our own origin and cached by the browser; it never affects the initial page load. pdfmake and
`@types/pdfmake` were removed from `package.json`.

## Consequences

- `src/lib/pdf/render.ts` loads the wasm and the fonts via Vite `?url` + `fetch`; the template is
  `src/lib/pdf/template.typ` (`?raw`), data is passed as `/data.json`. Assets are injectable
  (`renderPdfWith(…, { fonts, wasm })`) so node tests pass bytes from disk.
- UI: show a "PDF wird vorbereitet …" state; the first export can take several seconds on
  slow connections. Word export stays light (docx, ~72 KB gzip).
- PWA: don't precache the 28 MB wasm by default (Workbox `maximumFileSizeToCacheInBytes`);
  use a runtime cache-first rule for `*.wasm` so PDF works offline after the first export.
- Hosting: serve `.wasm` as `application/wasm` (streaming compile; otherwise wasm-bindgen falls back
  to `arrayBuffer()` with a console warning). Single-file limits (e.g. GitHub Pages 100 MB) are fine.
- PDF/UA: revisit when typst.ts exposes `PdfStandard` (then set `pdf-ua-1`).
- If the download size becomes a blocker for users, the fallback is pdfmake with an untagged PDF;
  the `DocModel` → renderer boundary makes that a contained change.
