<!--
  Free navigation between steps: <ol> of links with current / done / open-issue state.
  Numbers are for the steps you fill in (Basisinformationen and the sections); Start, „Prüfen“ and
  „Fertigstellen“ show an icon in the same circle. Open points show as a badge on the pill's
  corner; a finished step shows ✓ instead of its number (screen readers hear „erledigt“).
  Narrow screens (≤ 768px): the list is collapsed behind one button in the same landmark
  („Schritt 3 von 9: Governance“, the sum of open points as a badge, aria-expanded); it opens the
  list in place, a step link navigates and closes it, so does Escape. Desktop: the button is hidden
  and the list always shows.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { useApp } from '#lib/state/context.ts';
	import { samePath, steps } from '#lib/state/nav.ts';
	import { t, tn } from '#lib/ui.ts';

	/** landmark name; a second stepper on one page (style guide demo) needs its own (#37) */
	let { label = t('nav.label') }: { label?: string } = $props();
	const app = useApp();
	const list = $derived(steps(app.content.config));
	const home = $derived(samePath(page.url.pathname, resolve('/')));

	/** narrow screens: is the collapsed list open */
	let open = $state(false);
	let toggle = $state<HTMLButtonElement | null>(null);
	const listId = $props.id();
	// close when the page changes; not when only the query does (the share-link URL sync on typing)
	afterNavigate(({ from, to }) => {
		if (from?.url.pathname !== to?.url.pathname) open = false;
	});

	const currentIndex = $derived(list.findIndex((s) => samePath(page.url.pathname, s.href)));
	const current = $derived(list[currentIndex]);
	/** the numbered steps (setup + sections), as on the pills */
	const total = $derived(list.filter((s) => s.form).length);
	const summary = $derived(
		home
			? t('nav.intro')
			: !current
				? label
				: current.form
					? t('nav.current', { n: currentIndex + 1, total, title: current.title })
					: current.title
	);
	/** all open points, i.e. the sum of the pills' count badges */
	const openTotal = $derived(list.reduce((n, s) => n + (app.issueCount[s.id] ?? 0), 0));

	let nav = $state<HTMLElement | null>(null);
	/** Escape closes the open list; focus goes back to the button if it was in the list */
	function onkeydown(e: KeyboardEvent) {
		if (e.key !== 'Escape' || !open) return;
		open = false;
		if (nav?.contains(document.activeElement)) toggle?.focus();
	}
</script>

<!-- line icons (Lucide shapes, ISC licence), inline so nothing is fetched -->
{#snippet stepIcon(id: string)}
	<svg class="step-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
		{#if id === 'home'}
			<path d="M3 11.5 12 4l9 7.5M5.5 10v9.5h4.5v-6h4v6h4.5V10" />
		{:else if id === 'pruefen'}
			<circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" />
		{:else}
			<path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" />
		{/if}
	</svg>
{/snippet}

<svelte:window {onkeydown} />

<nav bind:this={nav} class="stepper" class:open aria-label={label}>
	<!-- narrow screens only (display: none on desktop, so not exposed there) -->
	<button
		bind:this={toggle}
		type="button"
		class="toggle"
		aria-expanded={open}
		aria-controls={listId}
		onclick={() => (open = !open)}
	>
		<span class="num" aria-hidden="true">
			{#if home}
				{@render stepIcon('home')}
			{:else if current && !current.form}
				{@render stepIcon(current.id)}
			{:else if current}
				{currentIndex + 1}
			{/if}
		</span>
		<span class="label">{summary}</span>
		{#if openTotal > 0}
			<span class="count inline">
				<span aria-hidden="true">{t('nav.openShort', { n: openTotal })}</span>
				<span class="sr-only">({tn('step.open', openTotal)})</span>
			</span>
		{/if}
		<svg class="chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
			<path d="m6 9 6 6 6-6" />
		</svg>
	</button>
	<ol id={listId}>
		<li class="start" class:current={home}>
			<a href={resolve('/')} aria-current={home ? 'step' : undefined}>
				<span class="num" aria-hidden="true">{@render stepIcon('home')}</span>
				<span class="label">{t('nav.intro')}</span>
			</a>
		</li>
		{#each list as step, i (step.id)}
			{@const current = samePath(page.url.pathname, step.href)}
			{@const open = app.issueCount[step.id] ?? 0}
			{@const done = step.form && !current && app.visited.includes(step.id) && open === 0}
			<!-- ✓ only after leaving: the step you are on keeps its number -->
			<li class:current class:done>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- step.href is built with resolve() in state/nav.ts -->
				<a href={step.href} aria-current={current ? 'step' : undefined}>
					<span class="num" aria-hidden="true">
						{#if step.form}
							{done ? '✓' : i + 1}
						{:else}
							{@render stepIcon(step.id)}
						{/if}
					</span>
					<span class="label">{step.title}</span>
					<!-- done: ✓ in the number circle; open points: count badge on the corner -->
					{#if done}
						<span class="sr-only">({t('step.done')})</span>
					{:else if open > 0}
						<span class="badge count" title={tn('step.open', open)}>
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
		/* room around the number circle (between the xs and sm steps) */
		--step-inset: calc((var(--spacing-xs) + var(--spacing-sm)) / 2);
	}
	ol {
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		/* rows a little further apart than pills, for the count badges */
		gap: var(--spacing-md) var(--step-inset);
		margin: 0;
		/* room above the first row for the count badges */
		padding: var(--spacing-md) 0 var(--spacing-xs);
	}
	a {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: var(--spacing-sm);
		/* same inset on top, bottom and left, so the number circle sits concentric in the pill's end */
		padding: var(--step-inset) calc(var(--step-inset) + var(--spacing-xs)) var(--step-inset)
			var(--step-inset);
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
	/* icon inside the number circle, about the size of the digits */
	.step-icon {
		width: calc(var(--spacing-lg) * 0.6);
		height: calc(var(--spacing-lg) * 0.6);
		fill: none;
		stroke: currentColor;
		stroke-width: 2.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	/* current step: tinted like a chosen option, primary border and text; not filled, so it
	   doesn't read as a second primary button next to „Weiter“ (#70). The inset shadow doubles
	   the border without changing the pill's size. */
	.current a {
		background: var(--color-surface-muted);
		border-color: var(--color-primary);
		box-shadow: inset 0 0 0 var(--control-border-width) var(--color-primary);
		color: var(--color-primary);
		/* no bolder weight: it would widen the pill and shift the others when a step is selected */
	}
	/* done (visited, nothing missing): ✓ in a green circle instead of the number */
	.done .num {
		background: var(--color-success-bg);
		color: var(--color-success);
	}
	/* the other circles use the tint itself, so the current one is filled to stand out */
	.current .num {
		background: var(--color-primary);
		color: var(--color-on-primary);
	}
	/* status badge sits on the pill's top-right corner, so it never changes the pill's width:
	   rows don't reflow when it appears, disappears or changes */
	.badge {
		position: absolute;
		top: calc(-1 * (var(--spacing-sm) + var(--spacing-xs) / 2));
		right: calc(-1 * var(--spacing-xs));
		z-index: 1;
		display: inline-grid;
		place-items: center;
		min-width: var(--control-check-size);
		height: var(--control-check-size);
		padding: 0 var(--spacing-xs);
		border-radius: var(--radius-full);
		font-size: var(--font-size-xs);
		font-weight: 700;
	}
	.count {
		background: var(--color-gap);
		border: var(--control-border-width) solid var(--color-warning-border);
		color: var(--color-warning);
	}
	/* narrow screens: one line for the current step, opens the list */
	.toggle {
		display: none;
	}
	@media (max-width: 768px) {
		.toggle {
			display: flex;
			width: 100%;
			min-height: var(--control-min-height);
			gap: var(--spacing-sm);
			padding: var(--step-inset) var(--spacing-md) var(--step-inset) var(--step-inset);
			/* a select-like box (not a pill), so it doesn't read as one more step */
			border-radius: var(--radius-md);
			border: var(--control-border-width) solid var(--color-border-strong);
			background: var(--color-surface);
			color: var(--color-text);
			font-size: var(--font-size-sm);
			align-items: center;
		}
		.toggle .num {
			flex-shrink: 0;
			background: var(--color-primary);
			color: var(--color-on-primary);
		}
		/* wraps rather than cut off on very narrow screens */
		.toggle .label {
			flex: 1;
			min-width: 0;
			overflow-wrap: break-word;
		}
		.count.inline {
			flex-shrink: 0;
			padding: 0 var(--spacing-sm);
			border-radius: var(--radius-full);
			font-size: var(--font-size-xs);
			font-weight: 700;
			white-space: nowrap;
		}
		.chevron {
			flex-shrink: 0;
			width: 1.5em;
			height: 1.5em;
			fill: none;
			stroke: currentColor;
			stroke-width: 2;
			stroke-linecap: round;
			stroke-linejoin: round;
			transition: transform 0.15s ease;
		}
		.open .chevron {
			transform: rotate(180deg);
		}
		.stepper:not(.open) ol {
			display: none;
		}
		.open ol {
			margin-top: var(--spacing-base);
		}
	}
	@media (max-width: 768px) and (prefers-reduced-motion: reduce) {
		.chevron {
			transition: none;
		}
	}
</style>
