# Implementation Plan – KI-Leitlinien-Generator

Based on the requirements spec (2026-11-17) and the source text
[docs/source/202611_Leitlinien_Generator.docx](docs/source/202611_Leitlinien_Generator.docx)
(Markdown copy: [docs/source/202611_Leitlinien_Generator.md](docs/source/202611_Leitlinien_Generator.md)).

Starting point: fresh `sv` scaffold — SvelteKit 3, Svelte 5 (runes forced), adapter-static,
TypeScript, Vitest (node + browser/Playwright projects), ESLint, Prettier, pnpm. No git repo yet.

---

## 0. Spec gaps found while reading the source text

These change the schema or engine design and should be settled before Phase 1 is done.

| # | Finding | Proposed resolution |
|---|---------|---------------------|
| G1 | **Resolution order conflict.** Spec step 3 substitutes inputs, step 5 parses Markdown afterwards — but the spec also says user input is never re-parsed as Markdown. | Parse each block text **once** (build time) into an AST that already contains token nodes (`var`, `input`, `gender`, `append`) inside Markdown nodes. Substitution then replaces token nodes with plain text / gap nodes. Markdown is never parsed at runtime on user input. |
| G2 | **Children on variants.** Transparenz: the optional „Wir geben über die rechtliche Verpflichtung hinaus …“ is a child of a *oneOf variant*, not of a block. | Allow `children` on variants as well as blocks. Active iff variant selected. |
| G3 | **Variant consisting only of user text.** Transparenz: „[Eigene Regelung zur Kennzeichnung einfügen]“. | Add input type `textarea` (multi-line plain text). Variant text = `{{input:regel}}`. |
| G4 | **List nested in a toggle.** Datenschutz: example list belongs to the AVV toggle, with a free-text „weitere Beispiele“ entry. | `list` block as `children` of the AVV toggle; `allowCustom: true`. Matches spec's `customItems` key. |
| G5 | **Fixed blocks with an append.** Vertraulichkeit is fixed but has „[Hier ggf. weitere Daten ergänzen.]“. | `{{append}}` allowed in any block type incl. fixed. |
| G6 | **Section not in spec issue list:** Grundregeln → „Grundeinstellungen bei KI-Tools“ (7 toggles, two use `[Rolle/Stelle]`, one has `Partner*innen`, `Spender*innen`). | Port as subsection `grundeinstellungen` of `grundregeln`. |
| G7 | **Defaults not given in source** for most oneOf groups (agentic AI, Urheberrecht variants, Kennzeichnung, DeepFakes). | Content team decides; until then: first variant = default, marked `# TODO default` in YAML. |
| G8 | **Intro text says „als PDF“** but Word export is decided. | Change to „als PDF oder Word-Dokument“ in `ui.intro`. |
| G9 | **Quellen:** the WP links *do* have URLs; the problem is the labels („Link zum WP: …“). „Link zum Tool“ duplicates the Bamberg URL. Trailing empty bullet; stray `)` after the Julia Junge link. Two entries link to Google Docs (may change/vanish). | Clean labels, drop duplicate, ask content team whether Google-Docs links stay. |
| G10 | **Ids unique per section, but sections have subsections.** Selection key is `section.block` with no subsection. | Enforce block-id uniqueness across all subsections of a section. Subsection id is layout only. |
| G11 | **Präambel „Grenzen“:** stray bold/underlined comma (docx artefact). | Clean on port. |
| G12 | Gender tokens needed: Klient\*innen, Partner\*innen, Nutzer\*innen, Bewerber\*innen-Auswahl (×2, needs rephrased binary form), Spender\*innen. | Port as `{{g:…|…}}`; CI lint catches misses. |
| G13 | `{{date}}` format not specified. | Store ISO (`YYYY-MM-DD`), display `DD.MM.YYYY` (de-DE) in preview/PDF/Word, ISO in file name. |

The content-wording fixes from the spec's „Content issues“ table are applied during the port
(Phase 1), each marked with a YAML comment `# fix: …` so the content team can review them in one PR.
Legal points (Urheberrecht „in der Regel“, Art. 50 Abs. 1 vs. Abs. 4) are flagged `# legal-review`.

---

## Target file layout

```
content/
  de.yaml                    # all guideline text + logic
  changelog.yaml             # content version history (shown to returning users)
theme/
  theme.yaml
  fonts/SourceSans3-*.ttf    # OFL, self-hosted
  assets/logo.svg
ui/de.json                   # UI strings
src/lib/
  schema/content.ts          # Zod schema → TS types + JSON Schema
  schema/theme.ts
  schema/state.ts            # settings-file schema
  engine/tokenize.ts         # {{…}} + Markdown subset → AST (build time)
  engine/conditions.ts       # when / conflictsWith evaluation
  engine/gender.ts
  engine/resolve.ts          # (config, state) → DocModel
  engine/validate.ts         # cross-reference checks used by build + CI
  engine/migrate.ts          # settings file migration (renamed ids, dropped keys)
  model.ts                   # DocModel node types
  state/store.svelte.ts      # $state app store, autosave, import/export
  theme/css.ts               # theme → CSS custom properties
  pdf/render.ts              # lazy: DocModel + theme → PDF Blob
  docx/render.ts             # lazy: DocModel + theme → .docx Blob
  components/                # BlockCard, VariantGroup, ListBlock, InlineInput, Gap, Preview, Stepper …
src/routes/
  +layout.ts                 # prerender = true, ssr = true
  +layout.svelte             # stepper, preview pane, footer (version, Datenschutz, Impressum)
  +page.svelte               # Intro
  setup/+page.svelte
  abschnitt/[section]/+page.svelte   # entries() from config sections
  pruefen/+page.svelte       # Review
  download/+page.svelte
  links/+page.svelte
  datenschutz/ impressum/
vite-plugins/content.ts      # imports YAML, validates, pre-tokenizes, fails build on error
scripts/check-content.ts     # same checks for CI without full build
tests/e2e/                   # Playwright
tests/fixtures/settings/     # saved settings files for snapshot tests
```

---

## Phase 0 — Project setup (½ day)

- [ ] `git init`, first commit of scaffold; remove `src/lib/vitest-examples`.
- [ ] Replace scaffold README with project README (purpose, commands, how to edit content).
- [ ] Add deps: `yaml`, `zod` (v4, for `z.toJSONSchema`), `bits-ui`. Dev: `@playwright/test`.
- [ ] `+layout.ts`: `export const prerender = true`; `paths.base` from env for GitHub Pages.
- [ ] CI (GitHub Actions): `pnpm install` → `lint` → `check` → `check:content` → `test` → `build` → Playwright e2e. Preview deploy on PRs (Netlify or Pages preview — decide with hosting owner).
- [ ] Choose licences (open question) before first public push; placeholder `LICENSE` otherwise.

## Phase 1 — Schema, engine, content port (Milestone 1)

**Schema (`schema/content.ts`)**
- [ ] Zod schema for `meta`, `variables`, `sections` (+ `subsections`), blocks (`fixed | toggle | oneOf | anyOf | list`), `variants`, `items`, `inputs` (`text | textarea | url | number | select`), `children` (on blocks and variants, G2), `when`, `conflictsWith`, `help`, `label`, `reason`, `links`, `ui`, `migrations`.
- [ ] Discriminated union on `type` so wrong field combos fail (e.g. `reason` only on `fixed`).
- [ ] Generate `content.schema.json` → `.vscode/settings.json` `yaml.schemas` mapping for editor autocompletion.

**Tokenizer (`engine/tokenize.ts`, ~150 lines)**
- [ ] Inline: `{{orgName}}`, `{{responsibleRole}}`, `{{date}}`, `{{input:id}}`, `{{g:star|binary}}`, `{{append}}`, `**bold**`, `*italic*`, `[text](url)`.
- [ ] Block: paragraphs, `- ` bullet lists.
- [ ] Errors carry `sectionId.blockId[.variantId]` + char offset.

**Conditions (`engine/conditions.ts`)**
- [ ] Operators: `selected`, `notSelected`, `equals` (variable or input), `all`, `any`, `not`. Pure data; no `eval`.
- [ ] Reference resolution `section.block` / `section.block.variant`.
- [ ] Decide & document: a reference to an *inactive* block counts as not selected (cascading).

**Gender (`engine/gender.ts`)**
- [ ] `star` → star form; `colon` → star form with `*`→`:`; `binary` → second form.

**Resolver (`engine/resolve.ts`)** — pure `(config, state) → DocModel`
- [ ] Order: when → collect active (config order) → substitute tokens on AST (G1) → gender → omit empty headings → document frame (title, Stand, Verantwortlich, version, disclaimer, optional footer note).
- [ ] Gap node keeps label (`[Rolle/Stelle]`) and a back-reference (step + block id) for review links.
- [ ] Also returns `issues`: open gaps, active `conflictsWith` pairs, unmet `min/max` on anyOf.

**Validation (`engine/validate.ts` + Vite plugin + `scripts/check-content.ts`)**
- [ ] Schema valid; ids unique (per section across subsections, G10; variants per block; items per list).
- [ ] Every `when`, `conflictsWith`, `default` resolves; every `{{input:x}}` declared on that block/variant; every `{{var}}` declared in `variables`.
- [ ] Lint: no raw `*innen` / `:innen` outside `{{g:…}}`.
- [ ] Version guard: compare ids against previous release's `de.yaml` (git `main`); removed/renamed ids require semver major/minor bump and a `migrations.renamed` entry.

**Content port (`content/de.yaml`)**
- [ ] Port all sections from the source, applying G2–G12 and the spec's wording fixes (`# fix:` / `# legal-review` comments).
- [ ] `datenschutz.allgemein` `conflictsWith: [datenschutz.avv]` (spec issue) until content team rephrases.
- [ ] Help texts: leave empty except where trivially derivable; content team fills later.

**Tests**
- [ ] Unit: conditions (each operator, nesting, cascading), gender (3 styles, compounds), tokenizer (good + each error kind), user input containing `**`, `{{`, `[x](y)` stays literal.
- [ ] Snapshot: DocModel for fixtures `all-defaults`, `all-off`, `nur-liste` (hides `weitere-tools`), `everything-on`, `old-version` (migration).

**Done when:** `pnpm check:content` passes on full content; snapshots committed; build fails on a deliberately broken reference.

## Phase 2 — Form UX, preview, persistence (Milestone 2)

**State (`state/store.svelte.ts`)**
- [ ] `$state` object in the spec's settings-file shape; derived `doc = $derived(resolve(config, state))`.
- [ ] Missing keys → config defaults; unknown keys dropped with a notice; `migrations.renamed` applied.
- [ ] Autosave to `localStorage` (debounced, try/catch); „Neu beginnen“ via `<dialog>` confirm.
- [ ] Export / import settings JSON (File API; validated with `schema/state.ts`); changelog notice when imported `configVersion` < current.
- [ ] Could: compressed URL hash (`CompressionStream` + base64url) — skip unless time allows.

**Steps / routes**
- [ ] Intro (from `ui.intro`), Setup (orgName, responsibleRole required; genderStyle radio; date default today), one route per section via `entries()`, Review, Download, Links, Datenschutz, Impressum.
- [ ] Stepper component: `<ol>` of links, `aria-current="step"`, done/open state, open-gap count.

**Block components**
- [ ] `FixedCard` (badge Pflicht/Empfohlen, Bits UI Tooltip + visible text reason), `ToggleCard`, `VariantGroup` (radio or checkbox in `<fieldset>`/`<legend>`, min/max), `ListBlock` (+ „Eintrag hinzufügen“), nested children indented + disabled while parent off, conditional blocks hidden or disabled with reason.
- [ ] Inline inputs rendered inside card text at token position (text, textarea, url, number, select); global placeholders as chips linking to `/setup`.
- [ ] `{{append}}` as collapsed „Ergänzen“ `<details>`.
- [ ] „Warum ist das wichtig?“ `<details>`; „Abschnitt zurücksetzen“.
- [ ] Shared `DocView` renders DocModel → HTML (used in preview and Review).

**Layout**
- [ ] Desktop: form left, sticky preview right. Mobile: preview in Bits UI Dialog/drawer behind a toggle.
- [ ] Theme → CSS custom properties (`theme/css.ts`) injected at build so preview matches PDF.
- [ ] UI strings from `ui/de.json`.

**Tests**
- [ ] Component tests (vitest-browser-svelte): nested child disables, conditional hides, oneOf exclusivity, list custom item.
- [ ] e2e: full flow with defaults; reload restores state; export → „Neu beginnen“ → import restores.

**Done when:** a user can complete all steps on desktop and phone width; preview updates < 100 ms.

## Phase 3 — Export (Milestone 3)

**Spike (1 day each, time-boxed)**
- [ ] pdfmake vs. Typst WASM (`@myriaddreamin/typst.ts`; confirm it ships Typst ≥ 0.14 for tagged PDF). Same DocModel fixture, same theme. Compare: German hyphenation, tagged PDF, orphan control, gzipped lazy-chunk size, generation time on a mid-range phone (Chrome DevTools CPU 4× throttle as proxy). Write result to `docs/adr/001-pdf-renderer.md`.

**PDF (`pdf/render.ts`, lazy `import()`)**
- [ ] Theme mapping: page, margins, fonts (bundled OFL), colours, heading sizes/numbering, list, cover (logo, org, date, responsible), header/footer with page x of y, optional TOC.
- [ ] Gaps highlighted with `colors.gap`; warning dialog before export if gaps exist (never blocks).
- [ ] Metadata title/author/language; file name `KI-Leitlinie_<Org>_<YYYY-MM-DD>.pdf` (sanitise: umlauts → ae/oe/ue/ss, strip non `[A-Za-z0-9_-]`).
- [ ] No orphaned headings (keep-with-next), lists not split where avoidable.

**Word (`docx/render.ts`, lazy, `docx` package)**
- [ ] Built-in Heading 1–3 + Normal styles, real numbering, theme margins/fonts with `fallbackFont`, header/footer with PAGE/NUMPAGES fields, yellow highlight for gaps, core properties (title, author, de-DE).
- [ ] Could: help texts / Pflicht reasons as Word comments.

**Branding (Should)**
- [ ] Logo upload (File API → data URL in state, size cap ~500 KB) and primary colour picker, overriding theme for that user's exports and preview.

**Tests**
- [ ] e2e: download PDF → extract text with pdf.js → assert org name, a chosen variant, absence of a deselected block.
- [ ] e2e: download .docx → unzip → assert text in `word/document.xml`.
- [ ] Manual: open .docx in Word, LibreOffice, Google Docs without warnings.

**Done when:** both formats download on desktop + phone; content identical to preview.

## Phase 4 — Accessibility, QA, legal (Milestone 4)

- [ ] WCAG 2.1 AA audit: keyboard-only run, focus styles, axe in Playwright on every route, screen-reader pass (NVDA + VoiceOver) on block groups and live-region errors.
- [ ] Contrast check of UI and PDF theme tokens (incl. gap highlight).
- [ ] PDF a11y: language, title, reading order; tagged if Typst chosen.
- [ ] Network audit: Playwright asserts no requests to foreign origins.
- [ ] Bundle budget check in CI: initial JS+CSS < 200 KB gz (excl. fonts, renderers).
- [ ] Browser matrix: Chrome, Firefox, Safari, Edge, iOS Safari, Android Chrome.
- [ ] Offline: service worker (SvelteKit `service-worker.ts`) caching app shell + fonts + renderers.
- [ ] Legal review of `# legal-review` items; content team resolves `# fix:` and `# TODO default`.

## Phase 5 — Pilot & launch (Milestone 5)

- [ ] Deploy to staging; pilot with 2–3 nonprofits; collect findings (issue template).
- [ ] Fix findings, tag content `1.0.0`, write `changelog.yaml` entry, launch.
- [ ] Maintainer docs: `docs/content-editing.md` (block types, token syntax, conditions, how CI errors read).

---

## Decisions I'd take as defaults unless told otherwise

- **SvelteKit + adapter-static** (already scaffolded; prerendered route per step).
- **Zod v4** for schema + `z.toJSONSchema` (one source for types, runtime check, editor schema).
- **Plain CSS with custom properties**, no Tailwind.
- **Gender default:** configurable in `variables.genderStyle.default`; set to `star` pending decision.
- **Markdown export:** not in v1 (trivial to add later from DocModel).
- **Analytics:** none in v1.
- **Free editing of block wording:** not in v1 (spec).

## Open questions still blocking something

| Question | Blocks |
|---|---|
| PDF renderer (pdfmake vs Typst) | Phase 3 – resolved by spike |
| Defaults for oneOf groups (G7) | Content sign-off, not dev |
| Datenschutz sensitive-data / minors blocks fixed? | Content sign-off |
| Overlaps Präambel ↔ Governance | Content sign-off |
| Licences, attribution in PDF | Public repo / launch |
| Hosting domain, content release owner | CI preview deploy, launch |
