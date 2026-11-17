/**
 * The block the user last focused, clicked or changed, remembered per step.
 * Cards expose their ref as DOM id `b-<ref>` (see keys.ts `anchor.block`); nested ids
 * (inputs, variant options) are resolved to the nearest known block by walking up.
 */
import type { Attachment } from 'svelte/attachments';
import { SvelteMap } from 'svelte/reactivity';
import { anchor } from './keys.ts';

class FocusStore {
	#byStep = new SvelteMap<string, string>();

	get(step: string): string | null {
		return this.#byStep.get(step) ?? null;
	}

	select(step: string, ref: string): void {
		this.#byStep.set(step, ref);
	}

	clear(): void {
		this.#byStep.clear();
	}
}

export const focus = new FocusStore();

/** Nearest ancestor (or self) whose id is `b-<ref>` for a known block ref. */
export function blockRefOf(
	target: EventTarget | null,
	known: (ref: string) => boolean
): string | null {
	const prefix = anchor.block('');
	for (let el = target instanceof Element ? target : null; el; el = el.parentElement) {
		if (el.id.startsWith(prefix)) {
			const ref = el.id.slice(prefix.length);
			if (known(ref)) return ref;
		}
	}
	return null;
}

/** Attachment for the section form: event delegation that records the selected block. */
export function trackSelection(step: () => string, known: (ref: string) => boolean): Attachment {
	return (node) => {
		const handler = (e: Event) => {
			const ref = blockRefOf(e.target, known);
			if (ref) focus.select(step(), ref);
		};
		const events = ['focusin', 'pointerdown', 'input', 'change'];
		for (const ev of events) node.addEventListener(ev, handler);
		return () => {
			for (const ev of events) node.removeEventListener(ev, handler);
		};
	};
}
