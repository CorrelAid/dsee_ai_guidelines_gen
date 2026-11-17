import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import adapter from '@sveltejs/adapter-static';
import { withPwa } from '@vite-pwa/sveltekit';
import { contentPlugin } from './vite-plugins/content';

export default defineConfig({
	plugins: [
		contentPlugin(),
		// @vite-pwa/sveltekit v2 (SvelteKit 3): `withPwa` wraps and calls `sveltekit()` itself.
		// First argument = SvelteKit options (as previously passed to `sveltekit()`), second = PWA options.
		withPwa(
			{
				compilerOptions: {
					// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				adapter: adapter(),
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
				// Lazy renderer chunks (pdfmake, docx, typst) can be several MB; precache them anyway.
				maximumFileSizeToCacheInBytes: 30 * 1024 * 1024,
				kit: { trailingSlash: 'always' },
				generateSW: {
					// Paths are relative to .svelte-kit/output. Only own build output: no runtimeCaching,
					// so nothing from other origins is ever cached or fetched by the worker.
					globPatterns: [
						// 'webmanifest' must appear or the plugin appends a strict 'client/*.webmanifest' glob that fails.
						'client/**/*.{js,css,ico,png,svg,webp,woff,woff2,ttf,otf,wasm,json,webmanifest}',
						'prerendered/**/*.{html,json}'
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
