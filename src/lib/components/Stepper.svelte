<!-- Free navigation between steps: <ol> of links with current / done / open-issue state. -->
<script lang="ts">
	import { page } from '$app/state';
	import { useApp } from '#lib/state/context.ts';
	import { samePath, steps } from '#lib/state/nav.ts';
	import { t, tn } from '#lib/ui.ts';

	const app = useApp();
	const list = $derived(steps(app.content.config));
</script>

<nav class="stepper" aria-label={t('nav.label')}>
	<ol>
		{#each list as step, i (step.id)}
			{@const current = samePath(page.url.pathname, step.href)}
			{@const open = app.issueCount[step.id] ?? 0}
			{@const done = step.form && app.visited.includes(step.id) && open === 0}
			<li class:current class:done>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- step.href is built with resolve() in state/nav.ts -->
				<a href={step.href} aria-current={current ? 'step' : undefined}>
					<span class="num" aria-hidden="true">{done ? '✓' : i + 1}</span>
					<span class="label">{step.title}</span>
					{#if done}<span class="sr-only">({t('step.done')})</span>{/if}
					{#if open > 0}
						<span class="count" title={tn('step.open', open)}>
							<span aria-hidden="true">{open}</span>
							<span class="sr-only">({tn('step.open', open)})</span>
						</span>
					{/if}
				</a>
			</li>
		{/each}
	</ol>
</nav>

<style>
	.stepper {
		/* positioned, so .sr-only children don't widen the page */
		position: relative;
		overflow-x: auto;
		-webkit-overflow-scrolling: touch;
	}
	ol {
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin: 0;
		padding: 0.25rem 0;
	}
	a {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.35rem 0.65rem 0.35rem 0.4rem;
		border-radius: 999px;
		border: 1px solid var(--ui-border);
		background: var(--ui-surface);
		color: var(--ui-text);
		text-decoration: none;
		font-size: 0.9rem;
		white-space: nowrap;
	}
	a:hover {
		border-color: var(--color-primary, #3e7a99);
	}
	.num {
		display: inline-grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: var(--ui-surface-muted);
		font-size: 0.8rem;
		font-weight: 600;
	}
	.done .num {
		background: var(--ui-ok-bg);
		color: var(--ui-ok-text);
	}
	.current a {
		background: var(--color-primary, #3e7a99);
		border-color: var(--color-primary, #3e7a99);
		color: #fff;
	}
	.current .num {
		background: #fff;
		color: var(--color-primary, #3e7a99);
	}
	.count {
		display: inline-grid;
		place-items: center;
		min-width: 1.3rem;
		height: 1.3rem;
		padding: 0 0.3rem;
		border-radius: 999px;
		background: var(--color-gap, #fff3b0);
		color: var(--ui-text);
		font-size: 0.75rem;
		font-weight: 700;
	}
	@media (max-width: 768px) {
		ol {
			flex-wrap: nowrap;
		}
	}
</style>
