/** Download progress for the (large, one-time) Typst compiler wasm. */

export type PdfProgress =
	/** total is null when unknown (no Content-Length, or compressed transfer) */
	{ phase: 'download'; loaded: number; total: number | null } | { phase: 'compile' };

export async function fetchWithProgress(
	url: string,
	onProgress: (p: PdfProgress) => void
): Promise<Uint8Array> {
	const res = await fetch(url);
	if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
	// With Content-Encoding the header counts compressed bytes, but the stream yields
	// decompressed ones, so a percentage would be wrong: report indeterminate instead.
	const length = Number(res.headers.get('content-length'));
	const total = length > 0 && !res.headers.get('content-encoding') ? length : null;
	if (!res.body) return new Uint8Array(await res.arrayBuffer());

	const reader = res.body.getReader();
	const chunks: Uint8Array[] = [];
	let loaded = 0;
	onProgress({ phase: 'download', loaded, total });
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		chunks.push(value);
		loaded += value.byteLength;
		onProgress({ phase: 'download', loaded, total: total && loaded <= total ? total : null });
	}
	const out = new Uint8Array(loaded);
	let offset = 0;
	for (const c of chunks) {
		out.set(c, offset);
		offset += c.byteLength;
	}
	return out;
}
