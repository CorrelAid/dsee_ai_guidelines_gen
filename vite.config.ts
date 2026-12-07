import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import adapter from '@sveltejs/adapter-static';
import { withPwa } from '@vite-pwa/sveltekit';
import { contentPlugin } from './vite-plugins/content.ts';
import { tokensPlugin } from './vite-plugins/tokens.ts';

export default defineConfig({
	plugins: [
		contentPlugin(),
		tokensPlugin(),
		// @vite-pwa/sveltekit v2 (SvelteKit 3): `withPwa` wraps and calls `sveltekit()` itself.
		// First argument = SvelteKit options (as previously passed to `sveltekit()`), second = PWA options.
		withPwa(
			{
				compilerOptions: {
					// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				adapter: adapter({ fallback: '404.html' }),
				// Set BASE_PATH=/repo-name when serving from a subpath (e.g. GitHub Pages project sites).
				paths: { base: (process.env.BASE_PATH ?? '') as '' | `/${string}` }
			},
			// Stream F: offline service worker (Workbox generateSW). Registered from src/lib/pwa.ts.
			{
				strategies: 'generateSW',
				registerType: 'autoUpdate',
				// The app registers the worker itself (src/lib/pwa.ts via virtual:pwa-register);
				// SvelteKit has no index.html for the plugin to inject a register script into.
				injectRegister: false,
				manifest: false,
				// Precache limit per file. Lazy JS renderer chunks and fonts stay well below it; the
				// typst wasm (~28 MB) is excluded below and cached at runtime instead. If an asset ever
				// exceeds the limit, the build fails (throw) instead of silently dropping it.
				maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
				throwMaximumFileSizeToCacheInBytes: true,
				kit: { trailingSlash: 'always' },
				generateSW: {
					// Paths are relative to .svelte-kit/output. Only own build output.
					globPatterns: [
						// 'webmanifest' must appear or the plugin appends a strict 'client/*.webmanifest' glob that fails.
						'client/**/*.{js,css,ico,png,svg,webp,woff,woff2,ttf,otf,json,webmanifest}',
						'prerendered/**/*.{html,json}'
					],
					// Never precache wasm: the PDF compiler is only fetched on the first PDF export.
					globIgnores: ['**/*.wasm', 'server/**'],
					// The settings live in the query string (state/share.ts): every query must still match
					// the precached page, or a page with settings wouldn't open offline.
					ignoreURLParametersMatching: [/.*/],
					// Same-origin wasm: cached on first use (first PDF export), then served offline.
					// Requests to other origins never match, so they are never cached.
					runtimeCaching: [
						{
							urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.endsWith('.wasm'),
							handler: 'CacheFirst',
							options: {
								cacheName: 'wasm',
								// Hashed file names: keep the current and one previous build at most.
								expiration: { maxEntries: 2 },
								cacheableResponse: { statuses: [200] }
							}
						}
					],
					cleanupOutdatedCaches: true
				}
			}
		)
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'client',
					browser: {
						enabled: true,
						provider: playwright(),
						instances: [{ browser: 'chromium', headless: true }]
					},
					include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
					exclude: ['src/lib/server/**']
				}
			},

			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
