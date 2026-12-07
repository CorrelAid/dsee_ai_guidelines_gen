/** Shared helpers for the Playwright e2e tests. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { expect, type Download, type Page } from '@playwright/test';
import { parse } from 'yaml';

export const ROOT = resolve(import.meta.dirname, '../..');
export const BUILD_DIR = join(ROOT, 'build');

/** German UI strings (stream D's single source for UI labels). */
export const ui: Record<string, string> = JSON.parse(
	readFileSync(join(ROOT, 'ui/de.json'), 'utf8')
);

interface ContentSection {
	id: string;
	title: string;
	navTitle?: string;
}
interface ContentVariable {
	id: string;
	label: string;
}
const CONTENT_DIR = join(ROOT, 'content/de');
const readYaml = (name: string) => parse(readFileSync(join(CONTENT_DIR, name), 'utf8'));

/** Raw content config (only the fields the tests need): _meta.yaml + one file per section. */
export const content = {
	...(readYaml('_meta.yaml') as {
		meta: { id: string; version: string };
		variables: ContentVariable[];
	}),
	sections: readdirSync(CONTENT_DIR)
		.filter((f) => f.endsWith('.yaml') && !f.startsWith('_'))
		.sort()
		.map((f) => readYaml(f) as ContentSection)
};

export function variableLabel(id: string): string {
	const v = content.variables.find((x) => x.id === id);
	if (!v) throw new Error(`unknown variable ${id}`);
	return v.label;
}

/**
 * All prerendered pages, as paths relative to the base URL ('' for the start page,
 * 'setup/' etc.), derived from the HTML files in build/. Run after `pnpm build`
 * (Playwright's webServer does that).
 */
export function prerenderedRoutes(): string[] {
	const routes: string[] = [];
	const walk = (dir: string) => {
		for (const name of readdirSync(dir)) {
			const file = join(dir, name);
			if (statSync(file).isDirectory()) {
				if (name !== '_app') walk(file);
				continue;
			}
			if (!name.endsWith('.html')) continue;
			const rel = relative(BUILD_DIR, file).split(sep).join('/');
			// adapter-static fallback pages (404.html / 200.html) aren't routes.
			if (/^(404|200|fallback)\.html$/.test(rel)) continue;
			if (rel === 'index.html') routes.push('');
			else if (rel.endsWith('/index.html')) routes.push(rel.slice(0, -'index.html'.length));
			else routes.push(rel.slice(0, -'.html'.length) + '/');
		}
	};
	walk(BUILD_DIR);
	if (routes.length === 0) throw new Error('No prerendered HTML found in build/. Run pnpm build.');
	return routes.sort();
}

/** Same-origin check that also allows data:/blob: URLs (generated in the page itself). */
export function isOwnOrigin(url: string, origin: string): boolean {
	if (url.startsWith('data:') || url.startsWith('blob:')) return true;
	return new URL(url).origin === origin;
}

/**
 * Wait until the app has hydrated and restored its saved state (the root layout sets
 * <html data-ready>). Typing into the prerendered HTML before that is lost on hydration.
 */
export async function waitForHydration(page: Page): Promise<void> {
	await page.locator('html[data-ready="true"]').waitFor({ state: 'attached' });
}

// ---------- planned UI (stream D) ----------

/** App routes, relative to the base URL. */
export const routes = {
	intro: '',
	setup: 'setup/',
	section: (id: string) => `abschnitt/${id}/`,
	review: 'pruefen/',
	download: 'download/'
} as const;

export const ORG_NAME = 'Testverein Musterstadt e.V.';
export const ROLE = 'Geschäftsführung';
export const STORAGE_KEY = 'ki-leitlinien:v1';

/** Fill the setup step with org name and responsible role, using the labels from the content. */
export async function fillSetup(page: Page, org = ORG_NAME, role = ROLE): Promise<void> {
	await page.goto(routes.setup);
	await waitForHydration(page);
	await page.getByLabel(variableLabel('orgName')).fill(org);
	await page.getByLabel(variableLabel('responsibleRole')).fill(role);
}

/** Click the stepper/next link to a section by its nav title (navTitle ?? title). */
export function sectionNavName(id: string): string {
	const s = content.sections.find((x) => x.id === id);
	if (!s) throw new Error(`unknown section ${id}`);
	return s.navTitle ?? s.title;
}

/** Start a download in a format, confirm the gap dialog if it shows. */
export async function downloadAs(page: Page, format: 'PDF' | 'Word'): Promise<Download> {
	const downloadPromise = page.waitForEvent('download');
	await startDownload(page, format);
	const dialog = page.getByRole('dialog');
	if (await dialog.isVisible().catch(() => false)) {
		await dialog.getByRole('button', { name: /trotzdem|herunterladen/i }).click();
	}
	return downloadPromise;
}

/** Open the download menu and pick a format (no dialog handling). */
export async function startDownload(page: Page, format: 'PDF' | 'Word'): Promise<void> {
	await page.getByRole('button', { name: ui['download.button'], exact: true }).click();
	await page.getByRole('menuitem', { name: new RegExp(format, 'i') }).click();
}

/** Read a download into a Buffer. */
export async function downloadBytes(download: Download): Promise<Buffer> {
	const stream = await download.createReadStream();
	const chunks: Buffer[] = [];
	for await (const chunk of stream) chunks.push(Buffer.from(chunk));
	return Buffer.concat(chunks);
}

/** Extract the plain text of a PDF with pdfjs-dist (Node legacy build). */
export async function pdfText(bytes: Buffer): Promise<string> {
	const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
	const task = pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: true });
	const doc = await task.promise;
	let text = '';
	for (let i = 1; i <= doc.numPages; i++) {
		const page = await doc.getPage(i);
		const tc = await page.getTextContent();
		text += tc.items.map((it) => ('str' in it ? it.str : '')).join(' ') + '\n';
	}
	await task.destroy();
	// Normalise whitespace (PDF text items may split words across items / lines).
	return text.replace(/\s+/g, ' ');
}

/** Extract the visible text of word/document.xml from a DOCX. */
export async function docxText(bytes: Buffer): Promise<string> {
	const { default: JSZip } = await import('jszip');
	const zip = await JSZip.loadAsync(bytes);
	const xml = await zip.file('word/document.xml')?.async('string');
	expect(xml, 'word/document.xml exists').toBeTruthy();
	const runs = [...xml!.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]);
	return runs
		.join('')
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'");
}

declare global {
	interface Window {
		__copied: Record<string, string>[];
	}
}

/** Records clipboard writes instead of touching the system clipboard (works in every browser). */
export async function recordClipboard(page: Page) {
	await page.addInitScript(() => {
		window.__copied = [];
		const clip = {
			async write(items: ClipboardItem[]) {
				for (const item of items) {
					const entry: Record<string, string> = {};
					for (const type of item.types) entry[type] = await (await item.getType(type)).text();
					window.__copied.push(entry);
				}
			},
			async writeText(text: string) {
				window.__copied.push({ 'text/plain': text });
			}
		};
		Object.defineProperty(navigator, 'clipboard', { value: clip, configurable: true });
	});
}

export const copied = (page: Page) => page.evaluate(() => window.__copied);
