# KI-Leitlinien-Generator

Live: <https://ki-leitlinien.correlaid.org/>

Static SvelteKit app. No backend; the build output is plain files.

## Deploy

Requires Node ≥ 22.17 (pinned to 22.23.5 in `.node-version` / `railpack.json`) and pnpm (version from `packageManager` in `package.json`).

```sh
pnpm install
pnpm build          # output: build/
```

Upload `build/` to any static host (Netlify, GitHub Pages, nginx, …).

- **Subpath hosting** (e.g. GitHub Pages project site `https://<org>.github.io/<repo>/`):
  `BASE_PATH=/<repo> pnpm build`
- **Local check of the build:** `pnpm preview`
- **Coolify (Railpack):** build pack **Railpack**, base directory `/`, site type **not** „Static“ (Railpack's own Caddy image serves the site, port 80), build variable `RAILPACK_SPA_OUTPUT_DIR=build`. Node and pnpm versions come from `railpack.json` and `package.json`. Server config lives in the repo's [`Caddyfile`](Caddyfile), which replaces Railpack's default: paths without a trailing slash redirect (`/design` → `/design/`), unknown paths return 404 with `build/404.html`. Traefik in front only routes and does TLS.
- Content (`content/de/`) and theme (`theme/theme.yaml`) are validated at build time; the build fails on invalid content.

## Share links

The address bar always shows the current settings as readable query parameters, only where they
differ from the defaults (a clean URL while everything is at its default). „Teilen“ copies that
link. Links can also be written by hand, e.g. a preset for member organisations:

```
https://<host>/?v=1.0.0&grundregeln.verbindlichkeit=nur-liste&praeambel.zweck=0
```

| Key                        | Value                                                                  |
| -------------------------- | ---------------------------------------------------------------------- |
| `v`                        | content version (required; marks the link)                             |
| variable id (`orgName`, …) | text                                                                   |
| `section.block`            | on/off block `1`/`0`; choose one: option id; choose many: ids with `,` |
| `section.block.input`      | input field (`section.block.option.input` inside an option)            |
| `section.block[]`          | own list entry (repeat the key for more)                               |
| `section.block~`           | text of the [+Label] addition                                          |
| `footerNote`, `primary`    | `0` = without footer note; accent colour                               |

Spaces as `+`, other special characters percent-encoded. Anything missing gets the current
default; renamed ids, removed ids and older versions are handled like saved settings (notices,
changelog). Details: [src/lib/state/share.ts](src/lib/state/share.ts).

## Editing the content

All guideline text and selection logic is YAML in `content/de/`: `_meta.yaml` (version, title,
setup questions, links, start page) plus one file per section, `01-praeambel.yaml` …
`07-ethik.yaml` (order = file name). The detailed German guide for content maintainers is
[content-editing.md](content-editing.md).

| Key                            | Meaning                                                    | Example                                 |
| ------------------------------ | ---------------------------------------------------------- | --------------------------------------- |
| `meta.version`                 | content version, shown in the footer note and share links  | `1.0.0`                                 |
| `variables`                    | setup questions; `placeholder` makes them usable in texts  | `placeholder: Stelle`                   |
| section `id`, `title`          | one step of the form, one heading in the document          | `id: grundregeln`                       |
| `subsections`                  | sub-headings with their own `blocks`                       | `- id: tools`                           |
| `id`                           | stable block / option id (kebab-case)                      | `id: kein-zwang`                        |
| `label`                        | short title on the form card                               | `label: Kein Zwang zur Nutzung`         |
| `text`                         | text in the document (Markdown subset, placeholders)       | `text: '**Kein Zwang zur Nutzung:** …'` |
| `required`                     | always included, can't be switched off                     | `required: legal` / `recommended`       |
| `default`                      | text block: `false` = starts off; choice: option id(s)     | `default: [empfohlen]`                  |
| `choose`, `options`            | choice block: pick `one` or `many` options                 | `choose: one`                           |
| `allowCustom`                  | users may add own entries (label of the field)             | `allowCustom: Weiteres Beispiel, …`     |
| `fields`                       | input for `[Label]`: `long`, `list`, `url`, dropdown       | `Geltungsbereich: [Option A, Option B]` |
| `children`                     | blocks that apply only while the parent block/option is on | `children: [ … ]`                       |
| `onlyIf` / `hiddenIf` / `when` | conditions (see below)                                     | `onlyIf: bildung.pflichtfortbildung`    |
| `conflictsWith`                | warn when both are selected                                | `conflictsWith: [datenschutz.avv]`      |
| `help`                         | form-only explanation                                      | `help: …`                               |

**Two block shapes.** A _text block_ has `text` and is an optional toggle (on by default) unless it
has `required`. A _choice block_ has `choose: one | many` and `options` (`id`, `label`, `text`,
optional `children`); with a lead `text` the selected options become nested bullets under it.

**Placeholders.** `[Name der Organisation]`, `[Stelle]`, `[Datum]` are filled from the setup
questions, `[Version]` is built in. Any other `[Label]` in a block text is an input field labelled
“Label” (and the gap label in the draft), e.g. `… für alle Mitarbeitenden [Häufigkeit] verpflichtend.`
`[+Weitere vertrauliche Daten (z. B. Spendenlisten)]` marks an optional addition, appended with
“, ”. `[text](url)` stays a link, `\[` is a literal bracket. Gender:
`{Partner*innen|Partnerinnen und Partnern}` (star form | binary form; the colon form is derived).

**Conditions.** Refs are `section.block` or `section.block.option` (true when selected and active;
anything inside an inactive block counts as not selected). `onlyIf: [a, b]` = all selected,
`hiddenIf: [a, b]` = none selected. Anything else is a [JSON Logic](https://jsonlogic.com) `when`:

```yaml
when: { and: [{ var: transparenz.kennzeichnung.immer }, { '==': [{ var: genderStyle }, binary] }] }
```

A block whose condition is false is shown disabled with an automatic reason and left out of the
document. Unknown refs and cycles fail the build.

**Ids must stay stable**: share links, saved states and conditions refer to them.

**Making a change**

1. Edit the file in the GitHub web editor (pencil icon) or locally (VS Code gets autocompletion from
   the JSON Schemas mapped in `.vscode/settings.json`).
2. Locally: `pnpm check:content` (and `pnpm dev` to look at it). Errors name file and path, e.g.
   `03-grundregeln.yaml: grundregeln.weitere-tools.hiddenIf: unknown ref "…"`.
3. Open a pull request. CI runs lint, type check, `check:content`, `check:version`, tests and build.
4. Bump `meta.version` for every content change and add an entry to `content/changelog.yaml` (`version`, `date`, `changes`, optional `sections`; newest first, newest = `meta.version`; shown to users who load settings from an older version). If an
   id was removed or renamed, `check:version` requires a version bump; for a rename also add
   `meta.migrations.renamed: { old.ref: new.ref }` so saved settings keep working.

## Tests

`pnpm test` runs the unit tests (Vitest); `pnpm test:e2e` builds the app and runs the Playwright
tests in `tests/e2e/` against `pnpm preview` (set `E2E_PORT` to run several checkouts side by
side).

**Accessibility checks**

- **axe-core** ([`tests/e2e/axe.ts`](tests/e2e/axe.ts)): tags `wcag2a`, `wcag2aa`, `wcag21a`,
  `wcag21aa`, `wcag22aa` and `best-practice`, zero violations allowed. `a11y.e2e.ts` scans every
  prerendered page, `a11y-states.e2e.ts` interactive states (filled-in steps, open dialogs, the
  gap list). Rules skipped for a page are listed in `SKIP_RULES` with the reason; `TODO(#37)`
  entries are open findings, remove them with the fix.
- **ARIA snapshots** (`aria.e2e.ts`): roles, accessible names and states (checked, current
  step, „erledigt“, open-point counts) of the stepper, choice and toggle cards, the gap list, the
  header actions and the confirm dialog, via `toMatchAriaSnapshot`. The templates are inline and
  match partially (only what is listed, regex for counts and dates), so there are no snapshot
  files and `--update-snapshots` does not touch them: when the UI changes on purpose, edit the
  template. To see the full tree, log `await locator.ariaSnapshot()`.

## Licence

- **Code**: [MIT](LICENSE), © CorrelAid e.V.
- **Guideline text** (`content/`) and the guidelines made with the generator: [CC0 1.0](content/LICENSE), dedicated to the public domain. No attribution is required, so the „Erstellt mit dem KI-Leitlinien-Generator“ note in exported documents stays optional. The blocks adapted from existing guidelines come from a source published as public domain, so CC0 fits.
- **Fonts** (`theme/fonts/`): SIL Open Font License, see the files there. **Creative Commons icons** (`static/cc/`): from the [CC press kit](https://creativecommons.org/mission/downloads/), used per its trademark policy.

## Design showcase

[`/design/`](http://localhost:5173/design/): the tokens and components the app actually uses, with where they are used (scanned from the sources at build time), rendered with the real components. Not linked in the app and `noindex`. Open it at `http://localhost:5173/design/` during `pnpm dev`, or at `<your-host>/design/` once deployed.

Design tokens: [`tokens/`](tokens/) (CorrelAid brand tokens from the website + app layer, compiled with Terrazzo).

## Funding

Funded by the Deutsche Stiftung für Engagement und Ehrenamt (DSEE).

<a href="https://www.deutsche-stiftung-engagement-und-ehrenamt.de/"><img src=".github/dsee-foerderlogo-white.png" alt="Gefördert durch die Deutsche Stiftung für Engagement und Ehrenamt" width="258"></a>
