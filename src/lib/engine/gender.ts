/** Owner: Stream B (engine). Signature is CONTRACT. */
import type { GenderStyle } from '#lib/schema/state.ts';

/** star → star form; colon → star form with "*" replaced by ":"; binary → binary form. */
export function genderForm(star: string, binary: string, style: GenderStyle): string {
	switch (style) {
		case 'colon':
			return star.replaceAll('*', ':');
		case 'binary':
			return binary;
		default:
			return star;
	}
}
