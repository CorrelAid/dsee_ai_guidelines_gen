/**
 * The block the preview was asked to show, via a card's „In der Vorschau zeigen“ button (#83).
 * Only that explicit action moves or highlights the preview; focusing or clicking a card doesn't.
 * The highlight stays until the next „zeigen“ or until the preview shows another step.
 */

export interface PreviewTarget {
	step: string;
	/** block ref "section.block" */
	ref: string;
	/** counts up on every request, so showing the same block again scrolls again */
	seq: number;
	/** the button that asked; the mobile preview dialog returns focus to it when it closes */
	opener: HTMLElement | null;
}

class PreviewTargetStore {
	#current = $state<PreviewTarget | null>(null);
	#seq = 0;

	/** The requested block on `step`, or null. */
	get(step: string): PreviewTarget | null {
		return this.#current?.step === step ? this.#current : null;
	}

	show(step: string, ref: string, opener: HTMLElement | null = null): void {
		this.#current = { step, ref, seq: ++this.#seq, opener };
	}

	/** Forget a request made on another step (the preview now shows `step`). */
	keepOnly(step: string): void {
		if (this.#current && this.#current.step !== step) this.#current = null;
	}

	clear(): void {
		this.#current = null;
	}
}

export const previewTarget = new PreviewTargetStore();
