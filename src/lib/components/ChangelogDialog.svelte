<!--
  Modal <dialog> listing the changelog entries newer than the loaded settings (store.changelog).
  showModal() moves focus into the dialog and announces its title; closing returns focus to where it
  was, or to <main> if that was the page itself.
-->
<script lang="ts">
	import { steps } from '#lib/state/nav.ts';
	import { useApp } from '#lib/state/context.ts';
	import { t } from '#lib/ui.ts';

	const app = useApp();
	const view = $derived(app.changelog);
	const stepList = $derived(steps(app.content.config));

	let dialog = $state<HTMLDialogElement>();
	const titleId = $props.id();

	$effect(() => {
		if (!dialog) return;
		if (view && !dialog.open) dialog.showModal();
		if (!view && dialog.open) dialog.close();
	});

	/**
	 * The dialog opens on load, so there is no opener to return focus to: the browser falls back
	 * to <body>, and the next Tab would leave the page (the dialog is last in the document).
	 * Put focus on the main content instead. Checked on the next frame: WebKit settles focus only
	 * after the close event, and may leave it on the (now hidden) dialog.
	 */
	function onclose() {
		app.closeChangelog();
		requestAnimationFrame(() => {
			const active = document.activeElement;
			if (
				!active ||
				active === document.body ||
				active === document.documentElement ||
				dialog?.contains(active)
			) {
				document.getElementById('main')?.focus({ preventScroll: true });
			}
		});
	}

	/** 2026-11-17 → 17.11.2026 */
	const formatDate = (iso: string) =>
		new Date(`${iso}T00:00:00Z`).toLocaleDateString('de-DE', {
			timeZone: 'UTC',
			day: '2-digit',
			month: '2-digit',
			year: 'numeric'
		});
</script>

<dialog bind:this={dialog} aria-labelledby={titleId} {onclose}>
	{#if view}
		<h2 id={titleId}>{t('changelog.title')}</h2>
		<p>
			{view.from ? t('changelog.intro', { from: view.from }) : t('changelog.introUnknown')}
		</p>
		<div class="entries">
			{#each view.entries as e (e.version)}
				<section aria-labelledby="{titleId}-{e.version}">
					<h3 id="{titleId}-{e.version}">
						{t('changelog.entry', { version: e.version, date: formatDate(e.date) })}
					</h3>
					<ul>
						{#each e.changes as change, i (i)}
							<li>{change}</li>
						{/each}
					</ul>
					{#if e.sections?.length}
						<p class="steps">
							{t('changelog.sections')}
							{#each e.sections as id, i (id)}
								{@const step = stepList.find((s) => s.id === id)}
								{#if i > 0},
								{/if}
								{#if step}
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- href built with resolve() in state/nav.ts -->
									<a href={step.href} onclick={() => app.closeChangelog()}>{step.title}</a>
								{:else}
									{id}
								{/if}
							{/each}
						</p>
					{/if}
				</section>
			{/each}
		</div>
		<div class="actions">
			<!-- modal dialog: the primary action gets the initial focus -->
			<!-- svelte-ignore a11y_autofocus -->
			<button type="button" class="primary" autofocus onclick={() => app.closeChangelog()}
				>{t('changelog.close')}</button
			>
		</div>
	{/if}
</dialog>

<style>
	dialog {
		width: min(var(--layout-dialog-max), calc(100vw - 2 * var(--spacing-base)));
		max-height: calc(100vh - 2 * var(--spacing-base));
		overflow: auto;
		border: 0;
		border-radius: var(--radius-lg);
		padding: var(--spacing-base) var(--spacing-lg);
		background: var(--color-surface);
		color: var(--color-text);
		box-shadow: var(--shadow-xl);
	}
	dialog::backdrop {
		background: var(--color-overlay);
	}
	h2 {
		margin: 0 0 var(--spacing-sm);
		font-size: var(--font-size-xl);
	}
	h3 {
		margin: 0 0 var(--spacing-xs);
		font-size: var(--font-size-lg);
	}
	.entries {
		display: grid;
		gap: var(--spacing-base);
	}
	ul {
		margin: 0 0 var(--spacing-sm);
		padding-left: var(--spacing-lg);
	}
	.steps {
		margin: 0;
	}
	.actions {
		display: flex;
		justify-content: flex-end;
		margin-top: var(--spacing-base);
	}
</style>
