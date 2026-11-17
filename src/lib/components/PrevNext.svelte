<!-- "Zurück" / "Weiter" links between neighbouring steps. -->
<script lang="ts">
	import { useApp } from '#lib/state/context.ts';
	import { steps } from '#lib/state/nav.ts';
	import { t } from '#lib/ui.ts';

	let { current }: { current: string } = $props();
	const app = useApp();
	const list = $derived(steps(app.content.config));
	const i = $derived(list.findIndex((s) => s.id === current));
	const prev = $derived(i > 0 ? list[i - 1] : null);
	const next = $derived(i >= 0 && i < list.length - 1 ? list[i + 1] : null);
</script>

<nav class="prevnext" aria-label={t('nav.prevnext')}>
	{#if prev}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- href built with resolve() in state/nav.ts -->
		<a class="button secondary" href={prev.href} rel="prev">← {t('nav.prev')}: {prev.title}</a>
	{:else}
		<span></span>
	{/if}
	{#if next}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- href built with resolve() in state/nav.ts -->
		<a class="button primary" href={next.href} rel="next">{t('nav.next')}: {next.title} →</a>
	{/if}
</nav>

<style>
	.prevnext {
		display: flex;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: var(--spacing-md);
		margin-top: var(--spacing-xl);
	}
</style>
