import { describe, expect, it } from 'vitest';
import type { DocBlock } from '#lib/model.ts';
import {
	decodeDataUrl,
	imageSize,
	numberHeadings,
	resolveColor,
	substitute,
	substituteText,
	toPt
} from './theme-values.ts';
import { PNG_DATA_URL, loadThemeFile } from './spec-helpers.ts';

const vars = { orgName: 'Beispiel e.V.', date: '17.11.2026' };

describe('substitute', () => {
	it('replaces orgName/date and keeps page fields', () => {
		expect(substitute('Seite {{page}} von {{pages}} – {{orgName}}', vars)).toEqual([
			{ t: 'text', v: 'Seite ' },
			{ t: 'page' },
			{ t: 'text', v: ' von ' },
			{ t: 'pages' },
			{ t: 'text', v: ' – Beispiel e.V.' }
		]);
		expect(substitute('{{unknown}} {{ date }}', vars)).toEqual([
			{ t: 'text', v: '{{unknown}} 17.11.2026' }
		]);
	});
	it('collapses whitespace for metadata', () => {
		expect(substituteText('KI-Leitlinie {{orgName}}', { orgName: '', date: '' })).toBe(
			'KI-Leitlinie'
		);
	});
});

describe('numberHeadings', () => {
	const h = (level: 2 | 3, id: string): DocBlock => ({ t: 'heading', level, id, c: [] });
	const body = [h(2, 'a'), h(3, 'a1'), h(3, 'a2'), h(2, 'b'), h(3, 'b1')];
	const numbers = (mode: '1.' | '1.1' | 'none') =>
		numberHeadings(body, mode).map((b) => (b.t === 'heading' ? (b.number ?? null) : null));
	it('numbers per mode', () => {
		expect(numbers('1.1')).toEqual(['1', '1.1', '1.2', '2', '2.1']);
		expect(numbers('1.')).toEqual(['1.', null, null, '2.', null]);
		expect(numbers('none')).toEqual([null, null, null, null, null]);
	});
});

describe('theme values', () => {
	it('converts lengths and colours', () => {
		expect(toPt('10.5pt')).toBe(10.5);
		expect(toPt('25.4mm')).toBeCloseTo(72);
		expect(toPt('8px')).toBe(6);
		expect(toPt(0)).toBe(0);
		const colors = loadThemeFile().colors;
		expect(resolveColor('primary', colors)).toBe('#3e7a99');
		expect(resolveColor('#abcdef', colors)).toBe('#abcdef');
		expect(() => resolveColor('blue', colors)).toThrow();
	});
	it('decodes data URLs and reads image sizes', () => {
		const png = decodeDataUrl(PNG_DATA_URL);
		expect(png?.type).toBe('png');
		expect(imageSize(png!)).toEqual({ width: 1, height: 1 });
		const svg = decodeDataUrl(
			'data:image/svg+xml,' + encodeURIComponent('<svg viewBox="0 0 300 100"></svg>')
		);
		expect(svg && imageSize(svg)).toEqual({ width: 300, height: 100 });
		expect(decodeDataUrl('data:text/html,<b>x</b>')).toBeNull();
	});
});
