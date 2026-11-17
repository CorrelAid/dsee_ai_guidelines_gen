import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchWithProgress, type PdfProgress } from './progress.ts';

function mockFetch(chunks: number[], headers: Record<string, string>) {
	const body = new ReadableStream<Uint8Array>({
		start(c) {
			for (const n of chunks) c.enqueue(new Uint8Array(n).fill(7));
			c.close();
		}
	});
	vi.stubGlobal(
		'fetch',
		vi.fn(async () => new Response(body, { headers }))
	);
}

afterEach(() => vi.unstubAllGlobals());

describe('fetchWithProgress', () => {
	it('reports determinate progress and returns all bytes', async () => {
		mockFetch([3, 5], { 'content-length': '8' });
		const seen: PdfProgress[] = [];
		const bytes = await fetchWithProgress('/x.wasm', (p) => seen.push(p));
		expect(bytes.byteLength).toBe(8);
		expect(seen.at(-1)).toEqual({ phase: 'download', loaded: 8, total: 8 });
	});

	it('is indeterminate for compressed transfers (length counts compressed bytes)', async () => {
		mockFetch([10], { 'content-length': '4', 'content-encoding': 'gzip' });
		const seen: PdfProgress[] = [];
		await fetchWithProgress('/x.wasm', (p) => seen.push(p));
		expect(seen.every((p) => p.phase === 'download' && p.total === null)).toBe(true);
	});

	it('throws on HTTP errors', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => new Response('', { status: 404 }))
		);
		await expect(fetchWithProgress('/x.wasm', () => {})).rejects.toThrow(/404/);
	});
});
