<!-- Free navigation between steps: <ol> of links with current / done / open-issue state. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { useApp } from '#lib/state/context.ts';
	import { samePath, steps } from '#lib/state/nav.ts';
	import { t, tn } from '#lib/ui.ts';

	const app = useApp();
	const list = $derived(steps(app.content.config));
	const home = $derived(samePath(page.url.pathname, resolve('/')));
</script>

<nav class="stepper" aria-label={t('nav.label')}>
	<ol>
		<li class="start" class:current={home}>
			<a href={resolve('/')} aria-current={home ? 'step' : undefined}>
				<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
					<path
						d="M3 11.5 12 4l9 7.5M5.5 10v9.5h4.5v-6h4v6h4.5V10"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
				<span class="label">{t('nav.intro')}</span>
			</a>
		</li>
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
		gap: var(--spacing-xs);
		margin: 0;
		padding: var(--spacing-xs) 0;
	}
	a {
		display: inline-flex;
		align-items: center;
		gap: var(--spacing-sm);
		padding: var(--spacing-xs) var(--spacing-sm) var(--spacing-xs) var(--spacing-sm);
		border-radius: var(--radius-full);
		border: var(--control-border-width) solid var(--color-border);
		background: var(--color-surface);
		color: var(--color-text);
		text-decoration: none;
		font-size: var(--font-size-sm);
		white-space: nowrap;
	}
	a:hover {
		border-color: var(--color-primary);
	}
	.icon {
		width: var(--spacing-lg);
		height: var(--spacing-lg);
		flex: none;
	}
	.num {
		display: inline-grid;
		place-items: center;
		width: var(--spacing-lg);
		height: var(--spacing-lg);
		border-radius: 50%;
		background: var(--color-surface-muted);
		font-size: var(--font-size-xs);
		font-weight: 600;
	}
	.done .num {
		background: var(--color-success-bg);
		color: var(--color-success);
	}
	.current a {
		background: var(--color-primary);
		border-color: var(--color-primary);
		color: #fff;
	}
	.current .num {
		background: #fff;
		color: var(--color-primary);
	}
	.count {
		display: inline-grid;
		place-items: center;
		min-width: var(--control-check-size);
		height: var(--control-check-size);
		padding: 0 var(--spacing-xs);
		border-radius: var(--radius-full);
		background: var(--color-gap);
		border: var(--control-border-width) solid var(--color-warning-border);
		color: var(--color-warning);
		font-size: var(--font-size-xs);
		font-weight: 700;
	}
	@media (max-width: 768px) {
		ol {
			flex-wrap: nowrap;
		}
		/* icon-only on narrow screens; the accessible name stays „Start“ */
		.start .label {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}
</style>
