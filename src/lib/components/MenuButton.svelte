<!--
  Menu button: the whole button opens a list of choices, each with a short hint (Bits UI DropdownMenu).
  One action per element, no hidden default. Used for „Herunterladen“ and „Text kopieren“.
-->
<script lang="ts" module>
	export interface MenuOption {
		id: string;
		label: string;
		hint?: string;
	}
</script>

<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import type { Snippet } from 'svelte';

	interface Props {
		/** button content (icon, label); a chevron is added */
		children: Snippet;
		options: MenuOption[];
		onselect: (id: string) => void;
		variant?: 'primary' | 'secondary';
		disabled?: boolean;
		/** extra class for the button, e.g. size */
		class?: string;
	}

	let {
		children,
		options,
		onselect,
		variant = 'secondary',
		disabled = false,
		class: cls = ''
	}: Props = $props();
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger class="{variant} menu-button {cls}" {disabled}>
		{@render children()}
		<svg class="menu-button-icon" viewBox="0 0 24 24" aria-hidden="true"
			><path d="m6 9 6 6 6-6" /></svg
		>
	</DropdownMenu.Trigger>
	<DropdownMenu.Portal>
		<DropdownMenu.Content class="menu menu-button-list" sideOffset={6} align="start">
			{#each options as o (o.id)}
				<DropdownMenu.Item class="menu-item menu-button-item" onSelect={() => onselect(o.id)}>
					<span class="label">{o.label}</span>
					{#if o.hint}<span class="hint">{o.hint}</span>{/if}
				</DropdownMenu.Item>
			{/each}
		</DropdownMenu.Content>
	</DropdownMenu.Portal>
</DropdownMenu.Root>

<style>
	:global(.menu-button) {
		gap: var(--spacing-sm);
	}
	:global(.menu-button-icon) {
		width: 1.1em;
		height: 1.1em;
		flex-shrink: 0;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	:global(.menu-button-list) {
		max-width: min(22rem, calc(100vw - 2 * var(--spacing-base)));
	}
	:global(.menu-item.menu-button-item) {
		flex-direction: column;
		align-items: flex-start;
		gap: 0;
	}
	:global(.menu-button-item .label) {
		font-weight: 600;
	}
	:global(.menu-button-item .hint) {
		color: var(--color-muted);
	}
</style>
