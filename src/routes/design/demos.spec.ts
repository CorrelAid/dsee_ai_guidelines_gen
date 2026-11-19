import { describe, expect, it } from 'vitest';
import { DEMO_KIND } from './demos.ts';
import { scanComponentUsage } from './usage.ts';

const sources = import.meta.glob<string>('/src/**/*.svelte', {
	query: '?raw',
	import: 'default',
	eager: true
});
const page = sources['/src/routes/design/+page.svelte'];
const listed = [...scanComponentUsage(sources).keys()];

describe('design page coverage', () => {
	it('classifies every listed component as demo or note', () => {
		expect(listed.filter((n) => !(n in DEMO_KIND))).toEqual([]);
	});
	it('has no stale entries', () => {
		expect(Object.keys(DEMO_KIND).filter((n) => !listed.includes(n))).toEqual([]);
	});
	it('renders each demo component in the page', () => {
		const missing = Object.entries(DEMO_KIND)
			.filter(([, kind]) => kind === 'demo')
			.map(([name]) => name)
			.filter((name) => !new RegExp(`<${name}[\\s/>]|${name}:`).test(page));
		expect(missing).toEqual([]);
	});
});
