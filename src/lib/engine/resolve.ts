/**
 * (CompiledContent, AppState) → DocModel. Pure, deterministic, no browser APIs.
 *
 * Rules:
 *  1. evaluate conditions in config order; inactive blocks drop with all children
 *  2. collect active blocks/options in CONFIG order (never click order)
 *  3. replace tokens: var/input → text node (plain, never re-parsed) or gap node; gender → text;
 *     append → ", " + text or nothing
 *  4. layout: every active block = one list item, children → nested list inside that item.
 *     Choice block without lead text: one item per selected option (with the option's children),
 *     then own entries, then the block's children. With lead text: one item = lead + nested list.
 *  5. omit headings with nothing active
 *  6. heading numbers per theme numbering are added by renderers, NOT here (number field left unset)
 *  7. frame: title, Stand, Verantwortlich, version, disclaimer, footer note
 *  8. issues: gaps (incl. frame), conflicts
 *
 * Details:
 *  - A choice block with lead text but no selected option, own entry or active child renders nothing.
 *  - Gap issues are deduplicated by their SourceRef (one issue per field to fill), in document order.
 */
import {
	isChoice,
	type Block,
	type ChoiceOption,
	type ContentConfig
} from '#lib/schema/content.ts';
import type { AppState } from '#lib/schema/state.ts';
import type {
	DocBlock,
	DocInline,
	DocListItem,
	DocModel,
	Issue,
	RichText,
	RtInline,
	SourceRef
} from '#lib/model.ts';
import { compileCondition, richKey, type CompiledContent } from '#lib/engine/compile.ts';
import { conditionRefs } from '#lib/engine/conditions.ts';
import { createSelection } from '#lib/engine/activity.ts';
import { genderForm } from '#lib/engine/gender.ts';
import { indexConfig, isIsoDate, withToday, type BlockInfo } from '#lib/engine/state.ts';
import { todayIso } from '#lib/state/keys.ts';
import { joinLines } from '#lib/engine/placeholders.ts';

/** ISO yyyy-mm-dd → dd.mm.yyyy; anything else is returned unchanged. */
export function formatDate(iso: string): string {
	if (!isIsoDate(iso)) return iso;
	const [y, m, d] = iso.split('-');
	return `${d}.${m}.${y}`;
}

/**
 * Static cycle check over condition refs and parent/child nesting.
 * Returns the cycle as a list of block refs (first = last), or null. For build-time validation.
 */
export function findConditionCycle(config: ContentConfig): string[] | null {
	const { blocks } = indexConfig(config);
	const blockOf = (ref: string): string | null => {
		if (blocks.has(ref)) return ref;
		const parent = ref.slice(0, ref.lastIndexOf('.'));
		return blocks.has(parent) ? parent : null;
	};
	const deps = (info: BlockInfo): string[] => {
		const out: string[] = info.parentBlock ? [info.parentBlock] : [];
		const cond = compileCondition(info.block);
		if (cond)
			for (const r of conditionRefs(cond.logic)) {
				const b = blockOf(r);
				if (b) out.push(b);
			}
		return out;
	};
	const done = new Set<string>();
	const stack: string[] = [];
	const visit = (ref: string): string[] | null => {
		const at = stack.indexOf(ref);
		if (at >= 0) return [...stack.slice(at), ref];
		if (done.has(ref)) return null;
		stack.push(ref);
		for (const d of deps(blocks.get(ref)!)) {
			const cycle = visit(d);
			if (cycle) return cycle;
		}
		stack.pop();
		done.add(ref);
		return null;
	};
	for (const ref of blocks.keys()) {
		const cycle = visit(ref);
		if (cycle) return cycle;
	}
	return null;
}

function mergeText(nodes: DocInline[]): DocInline[] {
	const out: DocInline[] = [];
	for (const n of nodes) {
		const prev = out[out.length - 1];
		if (n.t === 'text' && prev?.t === 'text') out[out.length - 1] = { t: 'text', v: prev.v + n.v };
		else out.push(n);
	}
	// "Beispiel e.V." + "." → one period (but keep "...")
	return out
		.map((n) =>
			n.t === 'text' ? { t: 'text' as const, v: n.v.replace(/(?<!\.)\.\.(?!\.)/g, '.') } : n
		)
		.filter((n) => n.t !== 'text' || n.v !== '');
}

/** Where tokens of a text resolve: step for gaps, owner ref for [Label] inputs and [+Label]. */
interface Owner {
	step: string;
	ownerRef: string;
}

const nonEmpty = (s: string | undefined): string | undefined =>
	s !== undefined && s.trim() !== '' ? s : undefined;

export interface ResolveOptions {
	/**
	 * PREVIEW ONLY. Ref of a block ("section.block") that the preview was asked to show. When it is
	 * not part of the document (switched off, option not chosen, condition false, parent off), a
	 * marker item (`DocListItem.excluded`) is put where it would be. Never set for PDF, Word or text
	 * output.
	 */
	marker?: string;
}

/** `today` (ISO yyyy-mm-dd) fills a date that follows the day (see followsToday). */
export function resolve(
	content: CompiledContent,
	stored: AppState,
	today: string = todayIso(),
	opts: ResolveOptions = {}
): DocModel {
	const { config, rich } = content;
	const state = withToday(stored, config, today);
	const { blocks, inputs } = indexConfig(config);
	const varDefs = new Map(config.variables.map((v) => [v.id, v]));
	const sel = createSelection(content, state);

	// ---------- preview marker ----------

	const markerInfo = opts.marker ? blocks.get(opts.marker) : undefined;
	/** the marked block and everything it sits in (parent blocks, and options as "s.b.o") */
	const markerPath = new Set<string>();
	for (let i = markerInfo; i; i = i.parentBlock ? blocks.get(i.parentBlock) : undefined) {
		markerPath.add(i.ref);
		if (i.parentBlock && i.parentOption) markerPath.add(`${i.parentBlock}.${i.parentOption}`);
	}
	/** Marker at the place of an element on the path that is left out: there it would be. */
	const markerAt = (ref: string): DocListItem[] =>
		markerInfo && markerPath.has(ref)
			? [{ src: markerInfo.ref, c: [], excluded: markerInfo.block.label }]
			: [];

	const inputValue = (path: string): string | undefined =>
		nonEmpty(state.inputs[path] ?? inputs.get(path)?.default);

	// ---------- tokens → DocInline ----------

	const gap = (label: string, src: SourceRef): DocInline => ({ t: 'gap', label, src });

	const inlines = (nodes: RtInline[], owner: Owner): DocInline[] =>
		mergeText(
			nodes.flatMap((n): DocInline[] => {
				switch (n.t) {
					case 'text':
						return [{ t: 'text', v: n.v }];
					case 'bold':
					case 'italic':
						return [{ t: n.t, c: inlines(n.c, owner) }];
					case 'link':
						return [{ t: 'link', href: n.href, c: inlines(n.c, owner) }];
					case 'gender':
						return [{ t: 'text', v: genderForm(n.star, n.binary, state.variables.genderStyle) }];
					case 'var': {
						if (n.name === 'version') return [{ t: 'text', v: config.meta.version }];
						const def = varDefs.get(n.name);
						const v = nonEmpty((state.variables as Record<string, string>)[n.name])?.trim();
						if (v === undefined)
							return [
								gap(def?.placeholder ?? def?.label ?? n.name, {
									step: 'setup',
									ref: n.name,
									field: n.name
								})
							];
						const isDate = def ? def.type === 'date' : n.name === 'date';
						return [{ t: 'text', v: isDate ? formatDate(v) : v }];
					}
					case 'input': {
						const path = `${owner.ownerRef}.${n.id}`;
						const raw = inputValue(path)?.trim();
						const v = raw !== undefined && inputs.get(path)?.type === 'list' ? joinLines(raw) : raw;
						if (v) return [{ t: 'text', v }];
						return [
							gap(inputs.get(path)?.label ?? n.id, {
								step: owner.step,
								ref: owner.ownerRef,
								field: n.id
							})
						];
					}
					case 'append': {
						const v = nonEmpty(state.appends[owner.ownerRef]);
						if (v === undefined) return [];
						// users may still type their own leading separator; drop it so it isn't doubled
						const value = v.trim().replace(/^[,;]\s*/, '');
						return value ? [{ t: 'text', v: ', ' + value }] : [];
					}
				}
			})
		);

	const docBlocks = (rt: RichText | undefined, owner: Owner): DocBlock[] =>
		(rt ?? []).map((b): DocBlock =>
			b.t === 'p'
				? { t: 'p', c: inlines(b.c, owner) }
				: { t: 'ul', items: b.items.map((it) => ({ c: [{ t: 'p', c: inlines(it, owner) }] })) }
		);

	// ---------- blocks → list items ----------

	const item = (src: string, content: DocBlock[], children: DocListItem[]): DocListItem[] =>
		content.length
			? [
					{
						src,
						c: children.length ? [...content, { t: 'ul', items: children } as DocBlock] : content
					}
				]
			: children;

	const blockItems = (sectionId: string, list: Block[] | undefined): DocListItem[] =>
		(list ?? []).flatMap((c) => {
			const info = blocks.get(`${sectionId}.${c.id}`)!;
			if (!sel.isOn(info.ref)) return markerAt(info.ref);
			const items = itemsOf(info);
			// on, but renders nothing (choice without a chosen option): mark the block itself
			return items.length || info.ref !== markerInfo?.ref ? items : markerAt(info.ref);
		});

	const itemsOf = (info: BlockInfo): DocListItem[] => {
		const { block: b, ref, sectionId: step } = info;
		const own = (key: string) => docBlocks(rich[key], { step, ownerRef: key });
		const children = () => blockItems(step, b.children);
		if (!isChoice(b)) return item(ref, own(ref), children());

		const chosen = new Set(sel.selectedOptions(info).map((o: ChoiceOption) => o.id));
		const optionItems = b.options.flatMap((o) => {
			const oref = richKey.option(step, b.id, o.id);
			if (!chosen.has(o.id)) return markerAt(oref);
			return item(oref, own(oref), blockItems(step, o.children));
		});
		const custom: DocListItem[] =
			b.allowCustom !== undefined
				? (state.customItems[ref] ?? [])
						.filter((s) => s.trim())
						.map((s) => ({ src: ref, c: [{ t: 'p', c: [{ t: 'text', v: s.trim() }] }] }))
				: [];
		const all = [...optionItems, ...custom, ...children()];
		if (b.text === undefined) return all;
		return all.length ? item(ref, own(ref), all) : [];
	};

	const renderBlocks = (sectionId: string, list: Block[] | undefined): DocBlock[] => {
		const items = blockItems(sectionId, list);
		return items.length ? [{ t: 'ul', items }] : [];
	};

	const intro = (key: string, step: string): DocBlock[] =>
		docBlocks(rich[key], { step, ownerRef: step }).map((b) =>
			b.t === 'p' ? { ...b, src: key } : b
		);

	// ---------- body ----------

	const body: DocBlock[] = [];
	for (const s of config.sections) {
		const own = renderBlocks(s.id, s.blocks);
		const subs: DocBlock[] = [];
		for (const sub of s.subsections ?? []) {
			const out = renderBlocks(s.id, sub.blocks);
			if (!out.length) continue;
			subs.push(
				{ t: 'heading', level: 3, id: `${s.id}/${sub.id}`, c: [{ t: 'text', v: sub.title }] },
				...intro(richKey.subsectionIntro(s.id, sub.id), s.id),
				...out
			);
		}
		if (!own.length && !subs.length) continue;
		body.push(
			{ t: 'heading', level: 2, id: s.id, c: [{ t: 'text', v: s.title }] },
			...intro(richKey.sectionIntro(s.id), s.id),
			...own,
			...subs
		);
	}

	// ---------- frame ----------

	const flat = (key: string): DocInline[] => {
		const parts: DocInline[][] = [];
		const collect = (bs: DocBlock[]) => {
			for (const b of bs) {
				if (b.t === 'p') parts.push(b.c);
				else if (b.t === 'ul') for (const it of b.items) collect(it.c);
			}
		};
		collect(docBlocks(rich[key], { step: 'setup', ownerRef: 'meta' }));
		return mergeText(parts.flatMap((p, i) => (i ? [{ t: 'text', v: ' ' } as DocInline, ...p] : p)));
	};

	const locale = config.meta.locale;
	const date = state.variables.date;
	const frame: DocModel['frame'] = {
		title: flat('meta#documentTitle'),
		orgName: nonEmpty(state.variables.orgName)?.trim() ?? null,
		responsibleRole: nonEmpty(state.variables.responsibleRole)?.trim() ?? null,
		date,
		dateDisplay: formatDate(date),
		configId: config.meta.id,
		configVersion: config.meta.version,
		language: locale.includes('-') ? locale : `${locale}-${locale.toUpperCase()}`,
		disclaimer: flat('meta#disclaimer'),
		footerNote: state.options.footerNote ? flat('meta#footerNote') : null
	};

	// ---------- issues ----------

	const issues: Issue[] = [];
	const seenGaps = new Set<string>();
	const scanInlines = (ns: DocInline[]) => {
		for (const n of ns) {
			if (n.t === 'gap') {
				const key = `${n.src.step}|${n.src.ref}|${n.src.field ?? ''}`;
				if (!seenGaps.has(key)) {
					seenGaps.add(key);
					issues.push({ kind: 'gap', label: n.label, src: n.src });
				}
			} else if (n.t !== 'text') scanInlines(n.c);
		}
	};
	const scanBlocks = (bs: DocBlock[]) => {
		for (const b of bs) {
			if (b.t === 'ul') for (const it of b.items) scanBlocks(it.c);
			else scanInlines(b.c);
		}
	};
	scanInlines(frame.title);
	scanBlocks(body);
	scanInlines(frame.disclaimer);
	if (frame.footerNote) scanInlines(frame.footerNote);

	const seenPairs = new Set<string>();
	for (const info of blocks.values()) {
		const { block: b, ref, sectionId: step } = info;
		if (b.conflictsWith?.length && sel.isSelected(ref))
			for (const other of b.conflictsWith) {
				const pair = [ref, other].sort().join('|');
				if (seenPairs.has(pair) || !sel.isSelected(other)) continue;
				seenPairs.add(pair);
				issues.push({ kind: 'conflict', a: ref, b: other, src: { step, ref } });
			}
	}

	return { frame, body, issues };
}
