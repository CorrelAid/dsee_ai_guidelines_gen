/** Steps of the wizard and links into them. */
import { resolve } from '$app/paths';
import type { ContentConfig } from '#lib/schema/content.ts';
import type { SourceRef } from '#lib/model.ts';
import { t } from '#lib/ui.ts';
import { anchor } from './keys.ts';

export interface Step {
	/** 'setup' | section id | 'pruefen' | 'download' */
	id: string;
	title: string;
	href: string;
	/** true for steps that hold settings (setup + sections) */
	form: boolean;
}

export const sectionHref = (id: string) => resolve(`abschnitt/${id}/`);

export function steps(config: ContentConfig): Step[] {
	return [
		{ id: 'setup', title: t('nav.setup'), href: resolve('setup/'), form: true },
		...config.sections.map((s) => ({
			id: s.id,
			title: s.navTitle ?? s.title,
			href: sectionHref(s.id),
			form: true
		})),
		{ id: 'pruefen', title: t('nav.review'), href: resolve('pruefen/'), form: false },
		{ id: 'download', title: t('nav.download'), href: resolve('download/'), form: false }
	];
}

/** Link to the place in the form where a gap or issue can be fixed. */
export function sourceHref(src: SourceRef): string {
	if (src.step === 'setup') return `${resolve('setup/')}#${anchor.variable(src.field ?? src.ref)}`;
	const id =
		src.field && src.field !== 'append' ? anchor.field(src.ref, src.field) : anchor.block(src.ref);
	return `${sectionHref(src.step)}#${id}`;
}

/** Strips a trailing slash so '/x/' and '/x' compare equal. */
export const samePath = (a: string, b: string) => a.replace(/\/$/, '') === b.replace(/\/$/, '');
