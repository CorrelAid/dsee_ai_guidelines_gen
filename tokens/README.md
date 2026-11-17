# Design tokens

- `correlaid.json`: the CorrelAid brand tokens (W3C Design Tokens format). **Copied unchanged** from
  `CorrelAid/website/tokens.json`. Do not edit here; change it in the website repo and re-copy it.
- `app.json`: app layer (semantic tokens such as `color.surface`, `color.focus`, `color.gap`, `card.*`,
  `control.*`). Aliases brand tokens with `{color.primary}` references.

`vite-plugins/tokens.ts` compiles both with Terrazzo (`@terrazzo/parser` + `@terrazzo/plugin-css`) into one
CSS file of custom properties on `:root`. It is **not committed**: it is a virtual module
(`virtual:tokens.css`, imported in `src/routes/+layout.svelte`), regenerated on every build/dev start and
on edits to these JSON files, so a clean clone needs nothing but `pnpm install`.

The `/design/` page reads the same JSON files at build time.

Note: the PDF/preview theme (`theme/theme.yaml`, `themeToCss`) emits `--doc-*` custom properties, so it
cannot collide with these tokens.
