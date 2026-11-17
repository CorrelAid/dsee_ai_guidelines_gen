/** UI copy. All interface strings come from ui/de.json; content strings come from the config. */
import strings from '../../ui/de.json';

export type UiKey = keyof typeof strings;
type PluralBase<K> = K extends `${infer B}.one` ? B : never;
export type UiPluralKey = PluralBase<UiKey>;

/** `t('footer.version', { version: '1.0.0' })` replaces `{version}`. */
export function t(key: UiKey, params?: Record<string, string | number>): string {
	const s: string = strings[key] ?? key;
	if (!params) return s;
	return s.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}

/** Picks `<base>.one` or `<base>.other`, with `{n}` filled in. */
export function tn(base: UiPluralKey, n: number, params?: Record<string, string | number>): string {
	return t(`${base}.${n === 1 ? 'one' : 'other'}` as UiKey, { n, ...params });
}
