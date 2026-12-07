/**
 * Brief „copied“ confirmation for copy/share buttons: `done` drives the visible feedback on the
 * button, `message` fills a polite live region. Each `confirm()` restarts the timer and empties the
 * live region first, then sets the text again a moment later, so a second copy while the first
 * confirmation is still showing is announced again (an unchanged live region stays silent; #37).
 */
export class Confirmation {
	done = $state(false);
	/** live-region text: empty, or the announcement */
	message = $state('');
	#hide: ReturnType<typeof setTimeout> | undefined;
	#announce: ReturnType<typeof setTimeout> | undefined;

	readonly duration: number;
	readonly gap: number;

	/**
	 * @param duration how long the confirmation shows (ms)
	 * @param gap how long the live region stays empty before the text is set again (ms); long
	 *   enough that screen readers see two separate changes
	 */
	constructor(duration = 2000, gap = 100) {
		this.duration = duration;
		this.gap = gap;
	}

	confirm(text: string) {
		this.done = true;
		this.message = '';
		clearTimeout(this.#announce);
		this.#announce = setTimeout(() => (this.message = text), this.gap);
		clearTimeout(this.#hide);
		this.#hide = setTimeout(() => {
			this.done = false;
			this.message = '';
		}, this.duration);
	}
}
