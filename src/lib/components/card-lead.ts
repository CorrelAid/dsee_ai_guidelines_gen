import type { RichText } from '#lib/model.ts';

/**
 * Form cards only: drop a bold lead-in that repeats the card title, e.g. label "Umsicht" and
 * text `**Umsicht:** Wir …` → `Wir …`. Only an exact match (`**<label>:**` at the very start of
 * the first paragraph) is removed, with the whitespace after it. Preview and exports keep it.
 */
export function stripLeadLabel(rich: RichText | undefined, label: string | undefined): RichText {
	if (!rich?.length || !label) return rich ?? [];
	const [first, ...rest] = rich;
	if (first.t !== 'p') return rich;
	const [bold, ...after] = first.c;
	if (bold?.t !== 'bold' || bold.c.length !== 1) return rich;
	const inner = bold.c[0];
	if (inner.t !== 'text' || inner.v.trim() !== `${label.trim()}:`) return rich;

	const next = after[0];
	let c = after;
	if (next?.t === 'text') {
		const v = next.v.trimStart();
		c = v ? [{ t: 'text', v }, ...after.slice(1)] : after.slice(1);
	}
	if (c.length === 0) return rest;
	return [{ t: 'p', c }, ...rest];
}
