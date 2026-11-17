<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve -- external links from the config; internal hrefs come from resolve() */
	import { content } from '#lib/content.ts';
	import type { Link } from '#lib/schema/content.ts';
	import { t } from '#lib/ui.ts';

	/** Links grouped by `group`, in config order; ungrouped links last. */
	const groups = (() => {
		const map = new Map<string, Link[]>();
		for (const l of content.config.links) {
			const g = l.group ?? t('links.other');
			map.set(g, [...(map.get(g) ?? []), l]);
		}
		return [...map];
	})();
</script>

<svelte:head>
	<title>{t('links.title')} – {t('app.title')}</title>
</svelte:head>

<h1>{t('links.title')}</h1>

{#each groups as [group, links] (group)}
	<section>
		<h2>{group}</h2>
		<ul>
			{#each links as link (link.url)}
				<li>
					<a href={link.url} target="_blank" rel="noopener noreferrer">{link.title}</a>
					{#if link.description}<p>{link.description}</p>{/if}
				</li>
			{/each}
		</ul>
	</section>
{/each}

<style>
	h2 {
		font-size: var(--font-size-xl);
	}
	li {
		margin-bottom: var(--spacing-sm);
	}
	li p {
		margin: var(--spacing-xs) 0 0;
		color: var(--color-muted);
	}
</style>
