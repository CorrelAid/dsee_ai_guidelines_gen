<!--
  Reminder of the section notes on the last step, so they aren't lost when the guideline is
  downloaded. Renders nothing while there are no notes.
-->
<script lang="ts">
	import { useApp } from '#lib/state/context.ts';
	import { sectionHref } from '#lib/state/nav.ts';
	import { t } from '#lib/ui.ts';

	const app = useApp();
	const notes = $derived(
		app.content.config.sections.flatMap((s) => {
			const text = app.state.notes[s.id]?.trim();
			return text ? [{ id: s.id, title: s.navTitle ?? s.title, text }] : [];
		})
	);
</script>

{#if notes.length}
	<section class="notes" aria-labelledby="notes-list-title">
		<h2 id="notes-list-title">{t('notes.listTitle')}</h2>
		<p class="hint">{t('notes.listIntro')}</p>
		<ul>
			{#each notes as n (n.id)}
				<li>
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- sectionHref uses resolve() -->
					<a href="{sectionHref(n.id)}#notes-{n.id}">{n.title}</a>
					<p class="text">{n.text}</p>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	.notes {
		margin-bottom: var(--spacing-lg);
		padding: var(--spacing-md) var(--spacing-base);
		border: var(--control-border-width) dashed var(--color-border-strong);
		border-radius: var(--radius-lg);
		background: var(--color-surface-muted);
	}
	h2 {
		font-size: var(--font-size-lg);
		margin: 0 0 var(--spacing-xs);
	}
	.hint {
		margin: 0 0 var(--spacing-sm);
		color: var(--color-muted);
		font-size: var(--font-size-sm);
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: var(--spacing-md);
	}
	.text {
		margin: var(--spacing-xs) 0 0;
		white-space: pre-line;
	}
</style>
