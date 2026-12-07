/** Groups issues for the open-points list: all gaps of a step share one row. */
import type { Issue } from '#lib/model.ts';

export type GapIssue = Extract<Issue, { kind: 'gap' }>;

/** One row of the list: the gaps of one step, or a single other issue (conflict, min/max). */
export type IssueRow =
	{ kind: 'gaps'; step: string; gaps: GapIssue[] } | { kind: 'issue'; issue: Issue };

/**
 * Rows in wizard order (`stepOrder`, unknown steps last). Per step the gap row comes first, then the
 * other issues one row each, in their original order.
 */
export function groupIssues(issues: Issue[], stepOrder: string[]): IssueRow[] {
	const byStep = new Map<string, { gaps: GapIssue[]; others: Issue[] }>();
	for (const issue of issues) {
		const step = issue.src.step;
		let entry = byStep.get(step);
		if (!entry) byStep.set(step, (entry = { gaps: [], others: [] }));
		if (issue.kind === 'gap') entry.gaps.push(issue);
		else entry.others.push(issue);
	}
	const rank = (step: string) => {
		const i = stepOrder.indexOf(step);
		return i === -1 ? stepOrder.length : i;
	};
	// Map keeps insertion order and sort is stable, so unknown steps stay in first-seen order.
	return [...byStep.entries()]
		.sort(([a], [b]) => rank(a) - rank(b))
		.flatMap(([step, { gaps, others }]): IssueRow[] => [
			...(gaps.length ? [{ kind: 'gaps' as const, step, gaps }] : []),
			...others.map((issue) => ({ kind: 'issue' as const, issue }))
		]);
}
