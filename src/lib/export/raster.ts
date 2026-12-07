/** SVG → PNG via a canvas (browser only; returns null elsewhere or on failure). */
export async function canvasRasterize(svg: Uint8Array, width: number, height: number) {
	if (typeof document === 'undefined' || typeof Image === 'undefined') return null;
	const url = URL.createObjectURL(
		new Blob([svg as Uint8Array<ArrayBuffer>], { type: 'image/svg+xml' })
	);
	try {
		const img = new Image();
		img.src = url;
		await img.decode();
		const canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = height;
		canvas.getContext('2d')?.drawImage(img, 0, 0, width, height);
		const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
		return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
	} catch {
		return null;
	} finally {
		URL.revokeObjectURL(url);
	}
}
