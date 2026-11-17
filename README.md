# KI-Leitlinien-Generator

Static SvelteKit app. No backend; the build output is plain files.

## Deploy

Requires Node 22+ and pnpm.

```sh
pnpm install
pnpm build          # output: build/
```

Upload `build/` to any static host (Netlify, GitHub Pages, nginx, …).

- **Subpath hosting** (e.g. GitHub Pages project site `https://<org>.github.io/<repo>/`):
  `BASE_PATH=/<repo> pnpm build`
- **Local check of the build:** `pnpm preview`
- Content (`content/de.yaml`) and theme (`theme/theme.yaml`) are validated at build time; the build fails on invalid content.

## Design showcase

[`/design/`](http://localhost:5173/design/): the tokens and components the app actually uses, with where they are used (scanned from the sources at build time), rendered with the real components. Not linked in the app and `noindex`. Open it at `http://localhost:5173/design/` during `pnpm dev`, or at `<your-host>/design/` once deployed.

Design tokens: [`tokens/`](tokens/) (CorrelAid brand tokens from the website + app layer, compiled with Terrazzo).
