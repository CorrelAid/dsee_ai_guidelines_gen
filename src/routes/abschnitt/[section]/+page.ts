import { error } from '@sveltejs/kit';
import { content } from '#lib/content.ts';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () =>
	content.config.sections.map((s) => ({ section: s.id }));

export const load: PageLoad = ({ params }) => {
	if (!content.config.sections.some((s) => s.id === params.section))
		error(404, 'Abschnitt nicht gefunden');
	return { sectionId: params.section };
};
