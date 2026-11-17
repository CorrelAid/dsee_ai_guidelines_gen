/** Owner: Stream F. End-to-end tests against the production build (`pnpm build && pnpm preview`). */
import { defineConfig, devices } from '@playwright/test';

// E2E_PORT lets parallel checkouts (e.g. agent worktrees) run e2e without reusing each other's server.
const PORT = Number(process.env.E2E_PORT ?? 4173);
const BASE_PATH = process.env.BASE_PATH ?? '';
const CI = !!process.env.CI;

export default defineConfig({
	testDir: 'tests/e2e',
	testMatch: '**/*.e2e.ts',
	fullyParallel: true,
	forbidOnly: CI,
	retries: CI ? 2 : 0,
	workers: CI ? 2 : undefined,
	// Outputs live under node_modules/.cache (already git- and prettier-ignored); see report.
	reporter: CI
		? [
				['github'],
				['html', { open: 'never', outputFolder: 'node_modules/.cache/playwright/report' }]
			]
		: 'list',
	use: {
		// Trailing slash so relative paths in page.goto('setup/') resolve under BASE_PATH.
		baseURL: `http://localhost:${PORT}${BASE_PATH}/`,
		locale: 'de-DE',
		trace: 'on-first-retry',
		acceptDownloads: true
	},
	projects: [
		// Pure Node checks (no browser), e.g. theme contrast. Runs once, not per browser.
		{ name: 'node', testMatch: '**/*.spec.ts' },
		{ name: 'chromium', use: { ...devices['Desktop Chrome'] } },
		{ name: 'webkit', use: { ...devices['Desktop Safari'] } },
		...(CI ? [{ name: 'firefox', use: { ...devices['Desktop Firefox'] } }] : [])
	],
	webServer: {
		command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
		url: `http://localhost:${PORT}${BASE_PATH}/`,
		reuseExistingServer: !CI,
		timeout: 180_000,
		stdout: 'ignore',
		stderr: 'pipe'
	}
});
