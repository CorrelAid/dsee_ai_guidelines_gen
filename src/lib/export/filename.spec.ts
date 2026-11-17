import { describe, expect, it } from 'vitest';
import { exportFileName } from './filename.ts';

describe('exportFileName', () => {
	it('builds the default pattern', () => {
		expect(exportFileName('Beispiel', '2026-11-17', 'pdf')).toBe(
			'KI-Leitlinie_Beispiel_2026-11-17.pdf'
		);
	});
	it('transliterates umlauts and ß', () => {
		expect(exportFileName('Bürgerstiftung Österreich Straße', '2026-11-17', 'docx')).toBe(
			'KI-Leitlinie_Buergerstiftung-Oesterreich-Strasse_2026-11-17.docx'
		);
	});
	it('replaces spaces, dots and slashes and collapses dashes', () => {
		expect(exportFileName('  Hilfe / Not  e.V. ', '2026-01-02', 'pdf')).toBe(
			'KI-Leitlinie_Hilfe-Not-e-V_2026-01-02.pdf'
		);
		expect(exportFileName('a\\b--c', '2026-01-02', 'pdf')).toBe(
			'KI-Leitlinie_a-b-c_2026-01-02.pdf'
		);
	});
	it('strips accents from other letters', () => {
		expect(exportFileName('Café Ñandú', '2026-01-02', 'pdf')).toBe(
			'KI-Leitlinie_Cafe-Nandu_2026-01-02.pdf'
		);
	});
	it('drops the org part when empty or only symbols', () => {
		expect(exportFileName('', '2026-11-17', 'pdf')).toBe('KI-Leitlinie_2026-11-17.pdf');
		expect(exportFileName('  ///  ', '2026-11-17', 'docx')).toBe('KI-Leitlinie_2026-11-17.docx');
	});
});
