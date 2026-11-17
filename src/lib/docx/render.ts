/** Owner: Stream E. Signature is CONTRACT. Loaded via dynamic import() only. */
import type { DocModel } from '#lib/model.ts';
import type { Branding, Theme } from '#lib/schema/theme.ts';

export async function renderDocx(doc: DocModel, theme: Theme, branding: Branding): Promise<Blob> {
	void doc;
	void theme;
	void branding;
	throw new Error('not implemented (Stream E)');
}
