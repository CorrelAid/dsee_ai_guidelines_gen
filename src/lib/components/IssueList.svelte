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
		gap: 0.4rem;
	}
	li {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.75rem;
		justify-content: space-between;
		padding: 0.5rem 0.75rem;
		border-radius: 6px;
		background: var(--ui-surface);
		border: 1px solid var(--ui-border);
		border-left: 4px solid var(--color-gap, #fff3b0);
	}
	li.conflict,
	li.minmax {
		border-left-color: var(--ui-warn-text);
	}
</style>
