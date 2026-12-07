/** Clipboard writes for the „Text kopieren“ menu. Browser only. */

/**
 * Puts `html` (with `plain` as the text/plain fallback) on the clipboard, so editors like Google Docs
 * or Word paste it formatted and plain-text fields still get readable text. `html` may be a promise
 * (e.g. while the logo is prepared): the clipboard call itself must happen right in the click, or
 * Safari refuses it, so the item is handed over at once and filled when ready.
 */
export async function copyHtml(html: string | Promise<string>, plain: string): Promise<void> {
	if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
		try {
			await navigator.clipboard.write([
				new ClipboardItem({
					'text/html': Promise.resolve(html).then((h) => new Blob([h], { type: 'text/html' })),
					'text/plain': new Blob([plain], { type: 'text/plain' })
				})
			]);
			return;
		} catch {
			// denied or unsupported type: try the copy event below
		}
	}
	legacyCopy({ 'text/html': await html, 'text/plain': plain });
}

export async function copyText(text: string): Promise<void> {
	if (navigator.clipboard?.writeText) {
		try {
			await navigator.clipboard.writeText(text);
			return;
		} catch {
			// fall through
		}
	}
	legacyCopy({ 'text/plain': text });
}

/** Older browsers / non-secure contexts: fill the clipboard from a synthetic copy event. */
function legacyCopy(data: Record<string, string>): void {
	let done = false;
	const onCopy = (e: ClipboardEvent) => {
		if (!e.clipboardData) return;
		for (const [type, value] of Object.entries(data)) e.clipboardData.setData(type, value);
		e.preventDefault();
		done = true;
	};
	document.addEventListener('copy', onCopy);
	try {
		document.execCommand('copy');
	} finally {
		document.removeEventListener('copy', onCopy);
	}
	if (!done) throw new Error('clipboard unavailable');
}
