/** Owner: Stream E. Signature is CONTRACT. */

const UMLAUTS: Record<string, string> = {
	ä: 'ae',
	ö: 'oe',
	ü: 'ue',
	Ä: 'Ae',
	Ö: 'Oe',
	Ü: 'Ue',
	ß: 'ss',
	ẞ: 'SS'
};

/** "KI-Leitlinie_<Org>_<YYYY-MM-DD>.<ext>"; umlauts → ae/oe/ue/ss, other chars outside [A-Za-z0-9-] → "-", collapsed. */
export function exportFileName(orgName: string, isoDate: string, ext: 'pdf' | 'docx'): string {
	const org = (orgName ?? '')
		.replace(/[äöüÄÖÜßẞ]/g, (c) => UMLAUTS[c])
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '') // é → e
		.replace(/[^A-Za-z0-9-]+/g, '-')
		.replace(/-+/g, '-')
		.replace(/^-|-$/g, '');
	const date = /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : isoDate.replace(/[^0-9-]/g, '');
	return org ? `KI-Leitlinie_${org}_${date}.${ext}` : `KI-Leitlinie_${date}.${ext}`;
}
