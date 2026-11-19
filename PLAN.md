# Implementation Plan – KI-Leitlinien-Generator

Spec: requirements spec of 2026-11-17 (not in the repo; the relevant parts are summarised here).
Source text: [docs/source/202611_Leitlinien_Generator.docx](docs/source/202611_Leitlinien_Generator.docx)
(Markdown copy: [docs/source/202611_Leitlinien_Generator.md](docs/source/202611_Leitlinien_Generator.md)).

Work is split into **parallel streams**. Each stream runs as its own agent in its own git worktree and
branch, owns a fixed set of files, and builds against the **contracts** below. The supervisor owns
the contracts, merges branches and resolves conflicts.

---

## Status (2026-11-19)

**Code: done.** All stream checklists (A–F) are implemented, merged to `main` and green in CI
(lint, types, content/version checks, 140 unit/component tests, build, bundle budget, e2e in
Chromium/WebKit/Firefox). Since this plan was written, these changed (see git history):
simplified content format with JSON Logic conditions (`content/de/*.yaml`, `docs/content-editing.md`),
CorrelAid design tokens + Roboto/Inter, `/design/` page, section preview with highlighted block,
Typst PDF with progress + Word fallback, Railpack deploy config.

**Still open**

- Code: changelog entries not shown on outdated settings import (one partial item below);
  GitHub issues [#1](https://github.com/CorrelAid/dsee_ai_guidelines_gen/issues/1)–[#6](https://github.com/CorrelAid/dsee_ai_guidelines_gen/issues/6).
- Content team: `docs/content-review.md` (`# fix`, `# legal-review`, 8× `# TODO default`), issue #5,
  Impressum and Datenschutz texts (placeholders in `ui/de.json`).
- Humans: legal review; DOCX in Word/LibreOffice/Google Docs; manual browser matrix and screen
  readers (NVDA, VoiceOver); pilot with 2–3 nonprofits; tag content `1.0.0`; launch.
- Open questions in §6 (licences, analytics, hosting/content ownership).

---

## 1. How the streams work together

### Rules for every stream agent

1. **Stay in your files.** Edit only files your stream owns (§4). If you need a change elsewhere,
   especially in a contract file, don't make it. Describe it under "Contract change requests" in your
   final report.
2. **Contracts are fixed.** The files marked `CONTRACT` (§3) define the types and function signatures
   between streams. Implement against them as they are.
3. **No new dependencies** unless your stream section allows it. All planned libraries are already
   installed (§2). If you add one anyway, say why in your report.
4. **Setup in a fresh worktree:** `pnpm install` (node_modules isn't in git).
5. **Before you finish:** `pnpm check`, `pnpm lint`, `pnpm test` and `pnpm build` must pass. If
   something fails because of another stream's unfinished stub, say so in the report instead of
   working around it.
6. **Commit** to your branch in small conventional commits (`feat(engine): …`). End each message with
   `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Don't push, merge or rebase.
7. **Svelte code:** use the Svelte MCP tools (`get-documentation`, `svelte-autofixer`) and run the
   autofixer on every component you write. Svelte 5 runes only.
8. **Imports:** `#lib/…` with an explicit `.ts` extension (SvelteKit 3 subpath imports), e.g.
   `import type { DocModel } from '#lib/model.ts'`.
9. **Final report** (≤ 40 lines): branch name, what's done, what's not, test status, contract change
   requests, open questions for the content team.

### Integration (supervisor)

Merge order: **B → A → C → E → D**, then wave 2 (stream F) on the merged `main`. After each merge:
`pnpm install && pnpm check && pnpm test && pnpm build`.

---

## 2. Libraries

| Library                                                     | Used for                                                                          | Where it runs                  | Repo                                       |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------ |
| zod 4                                                       | content/theme/state schemas, TS types, JSON Schema for YAML editor autocompletion | build + runtime (state import) | https://github.com/colinhacks/zod          |
| yaml                                                        | reading `content/*.yaml`, `theme/theme.yaml`                                      | build only                     | https://github.com/eemeli/yaml             |
| **marked** (lexer only)                                     | Markdown subset in config text; the `{{…}}` tokens are masked first               | **build only**                 | https://github.com/markedjs/marked         |
| **runed**                                                   | `PersistedState` (autosave to localStorage), `Debounced`                          | runtime                        | https://github.com/svecosystem/runed       |
| bits-ui                                                     | Tooltip, Popover, Dialog (mobile preview drawer)                                  | runtime                        | https://github.com/huntabyte/bits-ui       |
| docx                                                        | Word export                                                                       | runtime, lazy                  | https://github.com/dolanmiu/docx           |
| pdfmake                                                     | PDF export (spike candidate 1)                                                    | runtime, lazy                  | https://github.com/bpampuch/pdfmake        |
| typst.ts                                                    | PDF export (spike candidate 2; stream E installs it)                              | runtime, lazy                  | https://github.com/Myriad-Dreamin/typst.ts |
| **@vite-pwa/sveltekit**                                     | offline service worker                                                            | build                          | https://github.com/vite-pwa/sveltekit      |
| vitest, playwright, @axe-core/playwright, pdfjs-dist, jszip | tests                                                                             | dev                            | —                                          |

**json-logic-js** (content conditions, build + runtime) was added in content format 0.10.0.
Considered and not used: Paraglide (wait until there's a second locale), lz-string (only if the
URL-hash share link gets built), form libraries (spec rules them out).

---

## 3. Contracts (already in the repo)

| File                                                                       | What it defines                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [src/lib/schema/content.ts](src/lib/schema/content.ts)                     | Content schema: meta file + section files; two block shapes (text block with `required`/`default`, choice block with `choose: one\|many`, `options`, lead `text`, `allowCustom`), `fields` for `[Label]` inputs, conditions `onlyIf`/`hiddenIf`/`when` (JSON Logic), subsections, variables with `placeholder`, links, ui |
| [src/lib/schema/state.ts](src/lib/schema/state.ts)                         | `AppState` = settings-file format, key formats                                                                                                                                                                                                                                                                            |
| [src/lib/schema/theme.ts](src/lib/schema/theme.ts)                         | `theme.yaml` schema, `Branding`                                                                                                                                                                                                                                                                                           |
| [src/lib/model.ts](src/lib/model.ts)                                       | `RichText` (tokenizer output) and `DocModel` (resolver output)                                                                                                                                                                                                                                                            |
| [src/lib/engine/compile.ts](src/lib/engine/compile.ts)                     | `CompiledContent` (`config`, `rich`, `conditions` as JSON Logic), `richKey`, `walkBlocks`                                                                                                                                                                                                                                 |
| [src/lib/engine/tokenize.ts](src/lib/engine/tokenize.ts)                   | text → RichText: `[Label]` (variable or input), `[+Label]`, `{star\|binary}`, Markdown subset                                                                                                                                                                                                                             |
| `engine/{conditions,activity,gender,state,resolve,validate}.ts`            | json-logic-js wrapper + `conditionRefs`; activity (active / on / selected, condition reasons); state; resolver; build-time validation                                                                                                                                                                                     |
| [src/lib/content.ts](src/lib/content.ts)                                   | app entry: `content`, `theme` from virtual modules                                                                                                                                                                                                                                                                        |
| [vite-plugins/content.ts](vite-plugins/content.ts)                         | `virtual:content/de` from `content/de/`, `virtual:theme`; build fails on invalid content                                                                                                                                                                                                                                  |
| [tests/fixtures/docmodel/sample.json](tests/fixtures/docmodel/sample.json) | hand-written DocModel for UI/export work before the resolver exists                                                                                                                                                                                                                                                       |
| [content/de/](content/de/)                                                 | content: `_meta.yaml` + `01-praeambel.yaml` … `07-ethik.yaml`; editing guide: [docs/content-editing.md](docs/content-editing.md)                                                                                                                                                                                          |

### Rendering rules (resolver contract)

1. Evaluate conditions (`onlyIf`/`hiddenIf`/`when`, combined into one JSON Logic rule at build) in
   config order. A ref is true only if its block is active and on / its option selected (cascading).
   An inactive block drops out with all its children; the form shows it disabled with a reason.
2. Collect active blocks and options in **config order** (never click order).
3. Replace tokens on the RichText tree: `var` and `input` become a `text` node (user input as plain
   text, never re-parsed) or a `gap` node (label = input label / variable `placeholder`). `gender`
   becomes text per style. `append` (`[+Label]`) becomes `, <text>` if filled, otherwise nothing.
4. Layout is always a list: each active block is one `ul` item, children in a nested `ul`. A choice
   block without lead text gives one item per selected option (option children nested), then own
   entries, then the block's children; with a lead text, one item with all of those nested.
5. `intro` is rendered as paragraph(s) right after the heading.
6. A heading with nothing active under it is left out. Sections are heading level 2, subsections
   level 3. Numbering is the renderer's job.
7. Frame: title from `meta.documentTitle`, `dateDisplay` dd.mm.yyyy, disclaimer always shown, footer
   note only if `state.options.footerNote`. `[Version]` = `meta.version`.
8. Issues: one `gap` issue per gap (including frame gaps), `conflict` for each active
   `conflictsWith` pair (reported once; the UI builds the message from the labels). `minmax` is no
   longer produced.

### Decided spec gaps (approved)

G1 parse config text once at build, substitute on the tree · G2 `children` on variants ·
G3 input type `textarea` · G4 list as child of the AVV toggle with `allowCustom` · G5 `{{append}}` in
any block incl. fixed · G6 port subsection „Grundeinstellungen bei KI-Tools“ · G7 missing defaults →
first variant + `# TODO default` · G8 intro says „PDF oder Word-Dokument“ · G9 clean up Quellen labels,
drop duplicate „Link zum Tool“ · G10 block ids unique per section across subsections · G11 remove stray
bold comma · G12 gender tokens for all `*innen` · G13 dates ISO in state, dd.mm.yyyy in output.

---

## 4. Streams (wave 1, parallel)

### Stream A — Schema, validation, CI

**Owns:** `src/lib/engine/validate.ts` (+ spec), `vite-plugins/**`, `scripts/**`, `.github/**`,
`content.schema.json`, `theme.schema.json`, `.vscode/settings.json`, `package.json` _scripts_ section only.

- [x] `validateContent`: block ids unique per section (all subsections and children); variant and item ids unique per block; every `when` / `conflictsWith` ref and every `default` resolves (`conditionRefs` is stream B's, so write a local ref walker or use the stub signature; coordinate in the report); `equals.ref` names a variable or a declared input; each `{{input:x}}` is declared on its own block/variant; each `{{var}}` is a declared variable or `version`; `{{append}}` at most once per text; anyOf `min ≤ max ≤ variants`; `whenFalse: disable` needs `whenReason`.
- [x] Lint: no raw `*innen`, `:innen`, `*in ` outside `{{g:…}}` (check the raw YAML strings before tokenizing).
- [x] Error messages: `path` like `grundregeln.weitere-tools.when`, readable German or English, file + path.
- [x] `scripts/check-content.ts` (`pnpm check:content`): runs `loadContent` + `loadTheme` without Vite, non-zero exit on error.
- [x] Version guard `scripts/check-version.ts`: compare block/variant/item ids with `content/de.yaml` on `origin/main` (skip if missing); removed or renamed ids need a version bump and a `meta.migrations.renamed` entry for renames.
- [x] `pnpm schemas` emits JSON Schemas; add `.vscode/settings.json` `yaml.schemas` mapping.
- [x] CI `.github/workflows/ci.yml`: pnpm install → lint → check → check:content → check:version → test → build → (e2e job placeholder). Cache the pnpm store.
- [x] Tests: one failing fixture per rule under `tests/fixtures/content/invalid-*.yaml`.

**Done when:** each rule has a test; `pnpm build` fails with a clear message on a broken ref.

### Stream B — Engine

**Owns:** `src/lib/engine/{conditions,gender,state,resolve}.ts` and their `*.spec.ts`,
`tests/fixtures/settings/**`, `tests/fixtures/content/engine-*.yaml`.

- [x] `evaluate`, `conditionRefs` (all operators, nesting).
- [x] `genderForm` (star / colon / binary).
- [x] `defaultState` (variables incl. `today`, toggle/oneOf/anyOf/list defaults, children included, footerNote true, branding null), `migrateState` (renames, drop unknown with German notice, invalid types → default, `outdated` flag), `resetSection`.
- [x] `resolve` per the rendering rules (§3). Cascading `when` needs care: evaluate in config order with an `isSelected` that respects activity, and detect cycles (throw at build — tell stream A).
- [x] Unit tests: each operator, cascading, gender styles, user input with `**`, `{{x}}`, `[a](b)` stays literal text.
- [x] Snapshot tests of the DocModel on `tests/fixtures/content/engine-*.yaml` (write your own small fixture configs covering every block type, variant children, `join: inline`, paragraphs layout, appends) × settings fixtures `all-defaults`, `all-off`, `nur-liste`, `everything-on`, `old-version` (renamed id).
- [x] Load fixture YAML in tests via `loadContent`-style helper (parse + `ContentConfigSchema` + `compileContent`); don't depend on `content/de.yaml`.

**Done when:** all functions implemented, coverage of `engine/` ≥ 90 %, snapshots committed.

### Stream C — Content port

**Owns:** `content/de.yaml`, `content/changelog.yaml`, `docs/content-review.md`.

- [x] Port the **entire** source text into `content/de.yaml` per the schema: intro (`ui.intro`), 4 setup variables, sections Präambel, Governance, Grundregeln (tools, Grundeinstellungen), Urheberrecht/Datenschutz/Vertraulichkeit (subsections Datenschutz, Vertraulichkeit, Urheberrecht), Transparenz, Bildung, Ethik; links (Quellen) with groups. — _done; later moved to `content/de/*.yaml` in the simplified format (0.10.0)_
- [x] Block types per source annotations: „jeder Punkt einzeln anwählbar“ → toggle (default true unless the content suggests otherwise), „für eine Variante entscheiden“ → oneOf, „mehrere Optionen möglich“ → anyOf, „Default, kann man nicht abwählen“ → fixed. `reason: legal` where the block states a legal duty (Urheberrecht blocks), otherwise `recommended` (Vertraulichkeit). The Datenschutz AVV block stays a toggle, as in the source.
- [x] Apply G2–G12 and the wording fixes from the spec, each marked `# fix: <what>`:
      Präambel Umsicht „eingeschränkt wird“; Präambel Transparenz „sowohl intern als auch öffentlich … transparent um“; Governance 1 „für die Nutzung von Inhalten, die mithilfe eines KI-Tools generiert wurden“; Urheberrecht double „z.B.“; Urheberrecht „in der Regel nicht geschützt“ (`# legal-review`); Transparenz chatbots cite Art. 50 **Abs. 1**, fix broken sentence, „zur Verfügung“ (`# legal-review`); DeepFakes „Wir erstellen keine DeepFakes …“ without „gemäß“; Datenschutz Löschfristen clarified to own fine-tuning / uploaded knowledge bases; `allgemein` `conflictsWith: [datenschutz.avv]` with `conflictMessage`; Bildung remove „durch“.
- [x] Inputs: `[einmal pro Jahr]` (text, label „Häufigkeit“), `[für den dienstlichen Gebrauch / …]` (select), „einsehbar unter […]“ (url), „[Eigene Regelung …]“ (textarea), Vertraulichkeit `{{append}}`, Datenschutz examples list with `allowCustom`.
- [x] `[Rolle/Stelle]` → `{{responsibleRole}}`, `[Name einfügen]` → `{{orgName}}`. All `*innen` as `{{g:…|…}}`; compounds get a rephrased binary form („Auswahl von Bewerberinnen und Bewerbern“).
- [x] `label` for every block (short title for cards and review). `help` texts: only where the source gives a reason; otherwise leave out.
- [x] Ids: short German kebab-case, stable (`praeambel.kein-zwang`). `meta.version: 0.9.0` (1.0.0 after content-team sign-off).
- [x] `content/changelog.yaml`: `- version: 0.9.0, date, changes: [Erstfassung]`.
- [x] `docs/content-review.md`: table of every `# fix`, `# legal-review`, `# TODO default` for the content team.
- [x] Validate with `pnpm build` (uses the schema now) and, once stream A lands, `pnpm check:content`.

**Done when:** every sentence of the source maps to a block; `pnpm build` passes; review doc complete.

### Stream D — UI

**Owns:** `src/routes/**`, `src/lib/components/**`, `src/lib/state/**`, `src/lib/ui.ts`, `ui/de.json`,
`src/app.html`, `src/app.css`, `static/**` (except fonts), component tests `*.svelte.spec.ts`.

- [ ] `state/app.svelte.ts`: app store on runed `PersistedState` (key `ki-leitlinien:v1`), `doc = $derived(resolve(content, state))`, "Neu beginnen", settings export (download JSON) / import (File API → `migrateState`, show notices and changelog when outdated). Until stream B lands, `resolve` throws: render `tests/fixtures/docmodel/sample.json` as fallback in dev only behind `import.meta.env.DEV` and a try/catch, and **remove that fallback before you finish if B is merged**, otherwise leave a `TODO(integration)`. — _partial: outdated imports show a version notice, but not the changelog entries (needs `content/changelog.yaml` exposed to the app)_
- [x] Routes (prerendered, `trailingSlash: 'always'`): `/` intro, `/setup`, `/abschnitt/[section]` with `entries()` from `content.config.sections`, `/pruefen`, `/download`, `/links`, `/datenschutz`, `/impressum`. Base path from `paths.base`.
- [x] Stepper: `<ol>` of links, `aria-current="step"`, done/open state, open-gap count per step (from `doc.issues`).
- [x] Block components (spec table): FixedCard (badge Pflicht/Empfohlen + reason in visible text + Bits UI Tooltip), ToggleCard, VariantGroup (radio/checkbox cards in `fieldset`/`legend`, min/max hint), ListBlock (checkbox per item + „Eintrag hinzufügen“), nested children indented and `disabled` while the parent is off, `when` false → hidden or disabled with `whenReason`. Cards show the **full text** rendered from `content.rich` with inline inputs at the `input` token position, global vars as chips linking to `/setup`, `append` as a collapsed „Ergänzen“ `<details>`.
- [x] Gender in the form preview text follows the chosen style (`genderForm`).
- [x] Help `<details>` „Warum ist das wichtig?“, „Abschnitt zurücksetzen“ (`resetSection`).
- [x] `DocView.svelte`: renders a `DocModel` to semantic HTML (gaps as `<mark>` with a link to the step). Used by the live preview and `/pruefen`.
- [x] Review page: full DocView, list of gaps / conflicts / minmax linking to their step. — _minmax issues dropped with the format simplification_
- [x] Download page: format radio (PDF/Word), button → `await import('#lib/pdf/render.ts')` etc., gap warning `<dialog>` (never blocks), file name via `exportFileName`, footer-note checkbox, logo upload + colour picker (`branding`, data URL, max 500 KB), settings export, links.
- [x] Layout: desktop form left, sticky preview right; mobile preview in a Bits UI Dialog behind a toggle. Footer with content version, Datenschutz, Impressum. Plain CSS using the CSS variables from `themeToCss` (inject in `+layout.svelte` via `<svelte:head>`).
- [x] UI strings only from `ui/de.json` through a tiny typed `t(key)` in `src/lib/ui.ts`; content strings only from the config.
- [x] Accessibility: native controls, labels, visible focus, `aria-live` region for import notices and warnings.
- [x] Component tests (vitest-browser-svelte): nested child disabling, oneOf exclusivity, list custom item, DocView renders gaps.

**Done when:** the full flow works in `pnpm dev` at desktop and 375 px width with the starter content.

### Stream E — Export & theme

**Owns:** `src/lib/{pdf,docx,theme,export}/**` (+ specs), `theme/**` (incl. `theme/fonts/`),
`docs/adr/001-pdf-renderer.md`, `spikes/**` (delete before finishing or keep small). **May add**
typst.ts packages.

- [x] Fonts: Source Sans 3 (OFL) TTF regular/italic/bold/bold-italic into `theme/fonts/` plus `OFL.txt`. Download from the official adobe-fonts/source-sans GitHub release. No CDN at runtime. — _superseded: Roboto (body) + Inter (headings), static TTFs, same as the website_
- [x] `themeToCss` (variable names per the stub's doc comment, plus `@font-face` rules pointing at fonts imported with `?url`).
- [x] `exportFileName` + tests (umlauts, spaces, slashes, empty org → `KI-Leitlinie_<date>`).
- [x] **Spike (time-boxed):** render `tests/fixtures/docmodel/sample.json` with pdfmake and with typst.ts (check that its compiler is ≥ Typst 0.14 for tagged PDF). Compare German hyphenation, tagged PDF, orphan control, gzipped lazy-chunk size, generation time. Write `docs/adr/001-pdf-renderer.md` with a recommendation, then **implement the recommended one** in `renderPdf`.
- [x] `renderPdf`: page size and margins, fonts, colours (palette key or hex), headings h1 (title) / h2 / h3 with numbering per `headings.numbering`, lists, gaps highlighted `[label]` in `colors.gap`, cover (logo from branding or theme, org, date, responsible), header/footer with `{{orgName}} {{date}} {{page}} {{pages}}`, disclaimer, footer note, metadata (title, author, language), keep-with-next for headings.
- [x] `renderDocx`: built-in Heading 1–3 and Normal styles, real numbering for bullets, theme margins/fonts with `fallbackFont`, header/footer with PAGE / NUMPAGES fields, gap highlight `docx.highlightGaps`, core properties (title, author, language de-DE).
- [x] Tests (node): render the sample → PDF text via pdfjs-dist contains the org name and a gap label; DOCX → jszip → `word/document.xml` contains the same.

**Done when:** both renderers produce files from the sample DocModel and pass the tests; ADR written.

---

## 5. Wave 2 (after integration)

### Test layers (all streams)

| Layer           | Tool                                                        | Files                     | Runs in                                            |
| --------------- | ----------------------------------------------------------- | ------------------------- | -------------------------------------------------- |
| Unit / snapshot | Vitest, `server` project                                    | `src/**/*.spec.ts`        | Node                                               |
| Component       | Vitest browser mode, `client` project (Playwright provider) | `src/**/*.svelte.spec.ts` | headless Chromium                                  |
| End-to-end      | `@playwright/test` against `pnpm build && pnpm preview`     | `tests/e2e/**/*.e2e.ts`   | Chromium + WebKit locally and in CI, Firefox in CI |

`pnpm test` runs unit + component. `pnpm test:e2e` (stream F adds it) runs Playwright. CI runs both.

### Stream F — QA, accessibility, offline (started early, parallel to wave 1)

**Owns:** `playwright.config.ts`, `tests/e2e/**`, `scripts/check-bundle.ts`, `src/lib/pwa.ts`,
`vite.config.ts` (PWA plugin entry only), `package.json` scripts `test:e2e` and `check:bundle`.
**Doesn't touch:** `.github/**` (stream A) or `src/routes/**` (stream D). Put the CI job YAML and the
layout snippet that registers the service worker in the final report; the supervisor wires them in.

Tests that need stream D's UI are written now against the planned routes (`/setup/`,
`/abschnitt/<id>/`, `/pruefen/`, `/download/`) and accessible names (labels from `ui/de.json` and
the content config), and marked `test.fixme('needs stream D')`. The supervisor un-fixmes them after integration.

- [x] `playwright.config.ts` (webServer: build + preview, projects chromium/webkit/firefox), `pnpm test:e2e`, CI job with `playwright install --with-deps`.
- [x] Playwright e2e: full flow with defaults; reload restores state; export → Neu beginnen → import restores; download PDF and DOCX and check text; conditional block hides when „nur-liste“ is chosen.
- [x] axe on every route; keyboard-only flow; no requests to foreign origins (Playwright `page.on('request')`).
- [x] Bundle budget: initial JS + CSS < 200 KB gz (excluding fonts and lazy renderers), checked in CI.
- [x] `@vite-pwa/sveltekit`: precache app shell, fonts, renderer chunks; works offline after first load.
- [x] Contrast check of UI and PDF theme tokens.

### Later milestones (supervisor / humans)

- Content team resolves `docs/content-review.md`; legal review of `# legal-review`.
- Manual check: DOCX in Word, LibreOffice and Google Docs; browser matrix (Chrome, Firefox, Safari, Edge, iOS Safari, Android Chrome); screen readers (NVDA, VoiceOver).
- Pilot with 2–3 nonprofits, then tag content `1.0.0` and launch.

## 6. Open questions (don't block wave 1)

Gender-style default (starter: `star`) · Markdown export (not in v1) · free editing of block wording (not in v1) ·
Datenschutz sensitive-data / minors blocks fixed? · overlaps Präambel ↔ Governance · licences + attribution
in the PDF · analytics (none in v1) · hosting domain and who owns content releases.
