<!--
  Gaps and conflicts, each linking to where it can be fixed. All gaps of one step share a row: the
  step name (linking to the step) and the gap labels (each linking to its field).
-->
<script lang="ts">
	import type { Issue } from '#lib/model.ts';
	import { useApp } from '#lib/state/context.ts';
	import { groupIssues } from '#lib/state/issues.ts';
	import { sourceHref, steps } from '#lib/state/nav.ts';
	import { refLabel } from '#lib/engine/state.ts';
	import { t } from '#lib/ui.ts';

	let { issues }: { issues: Issue[] } = $props();
	const app = useApp();
	const stepList = $derived(steps(app.content.config));
	const stepById = $derived(new Map(stepList.map((s) => [s.id, s])));
	const rows = $derived(
		groupIssues(
			issues,
			stepList.map((s) => s.id)
		)
	);
	const stepTitle = (id: string) => stepById.get(id)?.title ?? id;
	const stepHref = (id: string) => stepById.get(id)?.href;
	const stepLabel = (id: string) => t('issue.openStep', { step: stepTitle(id) });

	/** Readable name for "section.block[.option]". */
	function refName(ref: string): string {
		const s = ref.split('.')[0];
		const section = app.content.config.sections.find((x) => x.id === s);
		return `${section?.navTitle ?? section?.title ?? s}: ${refLabel(app.content.config, ref)}`;
	}

	function text(i: Exclude<Issue, { kind: 'gap' }>): string {
		if (i.kind === 'conflict')
			return i.message ?? t('issue.conflict', { a: refName(i.a), b: refName(i.b) });
		const range =
			i.min !== undefined && i.max !== undefined
				? t('anyOf.range', { min: i.min, max: i.max })
				: i.min !== undefined
					? t('anyOf.min', { min: i.min })
					: t('anyOf.max', { max: i.max ?? 0 });
		return `${t('issue.minmax', { ref: refName(i.ref), count: i.count })} – ${range}`;
	}
</script>

<ul class="issues">
	{#each rows as row, i (i)}
		{#if row.kind === 'gaps'}
			{@const href = stepHref(row.step)}
			<li class="gap">
				<div class="what">
					<span class="step">
						{#if href}
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- Step.href uses resolve() -->
							<a {href} aria-label={stepLabel(row.step)}>{stepTitle(row.step)}</a>:
						{:else}
							{stepTitle(row.step)}:
						{/if}
					</span>
					<ul class="labels">
						{#each row.gaps as gap (`${gap.src.ref}|${gap.src.field ?? ''}`)}
							<li>
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- sourceHref uses resolve() -->
								<a href={sourceHref(gap.src)} aria-label={t('doc.gapLink', { label: gap.label })}
									>{gap.label}</a
								>
							</li>
						{/each}
					</ul>
				</div>
			</li>
		{:else}
			{@const issue = row.issue}
			{#if issue.kind !== 'gap'}
				<li class={issue.kind}>
					<span class="what">{text(issue)}</span>
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- sourceHref uses resolve() -->
					<a class="edit" href={sourceHref(issue.src)}
						>{t('issue.goto', { step: stepTitle(issue.src.step) })}</a
					>
				</li>
			{/if}
		{/if}
	{/each}
</ul>

<style>
	.issues {
		padding: 0;
		list-style: none;
		margin: 0;
		display: grid;
		gap: var(--spacing-sm);
	}
	.issues > li {
		display: flex;
		flex-wrap: wrap;
		gap: var(--spacing-xs) var(--spacing-md);
		justify-content: space-between;
		padding: var(--spacing-sm) var(--spacing-md);
		border-radius: var(--radius-md);
		background: var(--color-surface);
		border: var(--control-border-width) solid var(--color-border);
		border-left: var(--border-accent-width-md) solid var(--color-warning-border);
	}
	.issues > li.conflict,
	.issues > li.minmax {
		border-left-color: var(--color-warning);
	}
	.step {
		font-weight: var(--font-weight-medium);
	}
	/* gap labels read as one comma-separated line */
	.labels {
		display: inline;
		padding: 0;
		margin: 0;
		list-style: none;
	}
	.labels li {
		display: inline;
	}
	.labels li:not(:last-child)::after {
		content: ', ';
	}
</style>
