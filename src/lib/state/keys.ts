/**
 * Key helpers and a lookup index over the content config (UI side).
 * Key formats follow src/lib/schema/state.ts.
 */
import type { RichText, RtInline } from '#lib/model.ts';

export const blockKey = (section: string, block: string) => `${section}.${block}`;
export const optionKey = (section: string, block: string, option: string) =>
	`${section}.${block}.${option}`;
/** owner = "section.block" or "section.block.option" */
export const inputKey = (owner: string, input: string) => `${owner}.${input}`;

/** DOM ids used as scroll / gap-link targets. */
export const anchor = {
	block: (ref: string) => `b-${ref}`,
	field: (owner: string, input: string) => `f-${owner}.${input}`,
	variable: (id: string) => `var-${id}`
};

function hasToken(nodes: RtInline[], t: RtInline['t']): boolean {
	return nodes.some(
		(n) => n.t === t || ((n.t === 'bold' || n.t === 'italic' || n.t === 'link') && hasToken(n.c, t))
	);
}

/** true if a RichText contains a token of the given kind anywhere. */
export function richHas(rich: RichText | undefined, t: RtInline['t']): boolean {
	if (!rich) return false;
	return rich.some((b) => (b.t === 'p' ? hasToken(b.c, t) : b.items.some((i) => hasToken(i, t))));
}

/** ISO yyyy-mm-dd → dd.mm.yyyy (input that isn't ISO is returned unchanged). */
export function displayDate(iso: string): string {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
	return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
}

/** Local date as ISO yyyy-mm-dd. */
export function todayIso(d = new Date()): string {
	const p = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
