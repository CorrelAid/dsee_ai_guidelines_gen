import { describe, expect, it } from 'vitest';
import type { Issue } from '#lib/model.ts';
import { groupIssues, type IssueRow } from './issues.ts';

const gap = (step: string, label: string): Issue => ({
	kind: 'gap',
	label,
	src: { step, ref: label, field: label }
});
const conflict = (step: string): Issue => ({
	kind: 'conflict',
	a: `${step}.a`,
	b: `${step}.b`,
	src: { step, ref: `${step}.a` }
});
const key = (r: IssueRow) =>
	r.kind === 'gaps' ? `gaps:${r.step}` : `${r.issue.kind}:${r.issue.src.step}`;

describe('groupIssues', () => {
	const order = ['setup', 's1', 's2'];

	it('puts all gaps of a step into one row', () => {
		const rows = groupIssues(
			[gap('setup', 'Name'), gap('s1', 'Tools'), gap('setup', 'Rolle')],
			order
		);
		expect(rows).toEqual([
			{ kind: 'gaps', step: 'setup', gaps: [gap('setup', 'Name'), gap('setup', 'Rolle')] },
			{ kind: 'gaps', step: 's1', gaps: [gap('s1', 'Tools')] }
		]);
	});

	it('orders rows by step and keeps other issues as their own rows after the gaps', () => {
		const rows = groupIssues(
			[conflict('s2'), conflict('s1'), gap('s1', 'Tools'), gap('setup', 'Name')],
			order
		);
		expect(rows.map(key)).toEqual(['gaps:setup', 'gaps:s1', 'conflict:s1', 'conflict:s2']);
	});

	it('puts unknown steps last, in the order they first appear', () => {
		const rows = groupIssues([gap('x', 'A'), gap('y', 'B'), gap('s1', 'C')], order);
		expect(rows.map(key)).toEqual(['gaps:s1', 'gaps:x', 'gaps:y']);
	});

	it('returns no rows for no issues', () => {
		expect(groupIssues([], order)).toEqual([]);
	});
});
