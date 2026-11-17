<!-- Gaps, conflicts and min/max problems, each linking to the step where it can be fixed. -->
<script lang="ts">
	import type { Issue } from '#lib/model.ts';
	import { useApp } from '#lib/state/context.ts';
	import { sourceHref, steps } from '#lib/state/nav.ts';
	import { t } from '#lib/ui.ts';

	let { issues }: { issues: Issue[] } = $props();
	const app = useApp();
	const stepTitles = $derived(new Map(steps(app.content.config).map((s) => [s.id, s.title])));

	/** Readable name for "section.block[.variant]". */
	function refName(ref: string): string {
		const [s, b, v] = ref.split('.');
		const info = app.index.get(`${s}.${b}`);
		if (!info) return ref;
		const variant = v ? info.block.variants?.find((x) => x.id === v) : undefined;
		const name = variant?.label ?? info.block.label ?? b;
		const section = app.content.config.sections.find((x) => x.id === s);
		return `${section?.navTitle ?? section?.title ?? s}: ${name}`;
	}

	function text(i: Issue): string {
		if (i.kind === 'gap') return t('issue.gap', { label: i.label });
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
	{#each issues as issue, i (i)}
		<li class={issue.kind}>
			<span>{text(issue)}</span>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- sourceHref uses resolve() -->
			<a href={sourceHref(issue.src)}
				>{t('issue.goto', { step: stepTitles.get(issue.src.step) ?? issue.src.step })}</a
			>
		</li>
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
	li {
		display: flex;
		flex-wrap: wrap;
		gap: var(--spacing-xs) var(--spacing-md);
		justify-content: space-between;
		padding: var(--spacing-sm) var(--spacing-md);
		border-radius: var(--radius-md);
		background: var(--color-surface);
		border: var(--control-border-width) solid var(--color-border);
		border-left: var(--border-accent-width-md) solid var(--color-gap);
	}
	li.conflict,
	li.minmax {
		border-left-color: var(--color-warning);
	}
</style>
