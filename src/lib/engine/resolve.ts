/**
 * Owner: Stream B (engine). Signature is CONTRACT.
 * (CompiledContent, AppState) → DocModel. Pure, deterministic, no browser APIs.
 *
 * Rules (see PLAN.md §Rendering rules):
 *  1. evaluate `when` in config order; inactive blocks drop with all children
 *  2. collect active blocks/variants/items in CONFIG order (never click order)
 *  3. replace tokens: var/input → text node (plain, never re-parsed) or gap node; gender → text; append → text or nothing
 *  4. layout: section/subsection `layout: list` (default) → each active block = one list item,
 *     children → nested list inside that item; `paragraphs` → each block = paragraph(s)
 *  5. omit headings with nothing active unless keepHeadingWhenEmpty
 *  6. heading numbers per theme numbering are added by renderers, NOT here (number field left unset)
 *  7. frame: title, Stand, Verantwortlich, version, disclaimer, footer note
 *  8. issues: gaps (incl. frame), conflicts, anyOf min/max
 *
 * Details beyond the plan:
 *  - A block without own content (list without lead text, oneOf without a valid selection) contributes
 *    its child items directly to the surrounding list instead of an empty item.
 *  - A list block with no selected item, no custom entry and no active child renders nothing.
 *  - Block-level children of an anyOf (join: items) follow the variant items as sibling items.
 *  - Gap issues are deduplicated by their SourceRef (one issue per field to fill), in document order.
 */
import type { Block, ContentConfig, Variant } from '#lib/schema/content.ts';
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
import { richKey, type CompiledContent } from '#lib/engine/compile.ts';
import { conditionRefs, evaluate, type ConditionContext } from '#lib/engine/conditions.ts';
import { genderForm } from '#lib/engine/gender.ts';
import { defaultSelection, indexConfig, isIsoDate, type BlockInfo } from '#lib/engine/state.ts';

/** ISO yyyy-mm-dd → dd.mm.yyyy; anything else is returned unchanged. */
export function formatDate(iso: string): string {
	if (!isIsoDate(iso)) return iso;
	const [y, m, d] = iso.split('-');
	return `${d}.${m}.${y}`;
}

/**
 * Static cycle check over `when` selection refs and parent/child nesting.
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
		if (info.block.when)
			for (const r of conditionRefs(info.block.when).selection) {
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

/** Where tokens of a text resolve: step for gaps, owner for {{input:…}}, block for {{append}}. */
interface Owner {
	step: string;
	ownerRef: string;
	blockRef: string | null;
}

/** Intermediate form of one rendered block (or variant) before layout. */
interface Unit {
	src: string;
	content: DocBlock[];
	children: DocListItem[];
}

const nonEmpty = (s: string | undefined): string | undefined =>
	s !== undefined && s.trim() !== '' ? s : undefined;

export function resolve(content: CompiledContent, state: AppState): DocModel {
	const { config, rich } = content;
	const { blocks, inputs } = indexConfig(config);
	const varDefs = new Map(config.variables.map((v) => [v.id, v]));

	// ---------- selection & activity ----------

	const selection = (info: BlockInfo) => state.selections[info.ref] ?? defaultSelection(info.block);

	const selectedVariants = (info: BlockInfo): Variant[] => {
		const sel = selection(info);
		const vs = info.block.variants ?? [];
		if (info.block.type === 'oneOf') return vs.filter((v) => v.id === sel).slice(0, 1);
		if (info.block.type === 'anyOf')
			return Array.isArray(sel) ? vs.filter((v) => sel.includes(v.id)) : [];
		return [];
	};

	const selectedItems = (info: BlockInfo) => {
		const sel = selection(info);
		return Array.isArray(sel) ? (info.block.items ?? []).filter((it) => sel.includes(it.id)) : [];
	};

	const active = new Map<string, boolean>();
	const visiting = new Set<string>();

	const isActive = (ref: string): boolean => {
		const memo = active.get(ref);
		if (memo !== undefined) return memo;
		if (visiting.has(ref))
			throw new Error(`Zyklische Bedingung: „${[...visiting, ref].join('“ → „')}“`);
		const info = blocks.get(ref);
		if (!info) return false;
		visiting.add(ref);
		let result = true;
		if (info.parentBlock) {
			const parent = blocks.get(info.parentBlock)!;
			if (!isOn(parent)) result = false;
			else if (info.parentVariant)
				result = selectedVariants(parent).some((v) => v.id === info.parentVariant);
		}
		if (result && info.block.when) result = evaluate(info.block.when, ctx);
		visiting.delete(ref);
		active.set(ref, result);
		return result;
	};

	/** Active, and switched on if it is a toggle. */
	const isOn = (info: BlockInfo): boolean =>
		isActive(info.ref) && (info.block.type !== 'toggle' || selection(info) === true);

	const inputValue = (path: string): string | undefined => {
		const def = inputs.get(path)?.default;
		return nonEmpty(state.inputs[path] ?? (def === undefined ? undefined : String(def)));
	};

	const ctx: ConditionContext = {
		isSelected(ref) {
			const info = blocks.get(ref);
			if (info) return isOn(info);
			const dot = ref.lastIndexOf('.');
			const parent = blocks.get(ref.slice(0, dot));
			if (!parent || !isActive(parent.ref)) return false;
			const id = ref.slice(dot + 1);
			if (parent.block.type === 'list') return selectedItems(parent).some((it) => it.id === id);
			return selectedVariants(parent).some((v) => v.id === id);
		},
		value(ref) {
			if (!ref.includes('.')) return nonEmpty((state.variables as Record<string, string>)[ref]);
			return inputValue(ref);
		}
	};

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
								gap(def?.gapLabel ?? def?.label ?? n.name, {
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
						const v = inputValue(path)?.trim();
						if (v !== undefined) return [{ t: 'text', v }];
						return [
							gap(inputs.get(path)?.label ?? n.id, {
								step: owner.step,
								ref: owner.ownerRef,
								field: n.id
							})
						];
					}
					case 'append': {
						const v = owner.blockRef ? nonEmpty(state.appends[owner.blockRef]) : undefined;
						if (v === undefined) return [];
						const sep = blocks.get(owner.blockRef!)?.block.appendSeparator ?? ', ';
						// users may still type their own leading separator; drop it so it isn't doubled
						const value = v.trim().replace(/^[,;]\s*/, '');
						return value ? [{ t: 'text', v: sep + value }] : [];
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

	// ---------- blocks → units → layout ----------

	const listItems = (units: Unit[]): DocListItem[] =>
		units.flatMap((u) =>
			u.content.length
				? [
						{
							src: u.src,
							c: u.children.length
								? [...u.content, { t: 'ul', items: u.children } as DocBlock]
								: u.content
						}
					]
				: u.children
		);

	const paragraphs = (units: Unit[]): DocBlock[] =>
		units.flatMap((u) => [
			...u.content.map((b) => (b.t === 'p' ? { ...b, src: u.src } : b)),
			...(u.children.length ? [{ t: 'ul', items: u.children } as DocBlock] : [])
		]);

	const childItems = (sectionId: string, children: Block[] | undefined): DocListItem[] =>
		(children ?? []).flatMap((c) => {
			const info = blocks.get(`${sectionId}.${c.id}`)!;
			return isOn(info) ? listItems(units(info)) : [];
		});

	const units = (info: BlockInfo): Unit[] => {
		const { block: b, ref, sectionId: step } = info;
		const blockChildren = () => childItems(step, b.children);
		const variantUnit = (v: Variant, extra: DocListItem[] = []): Unit => {
			const vref = richKey.variant(step, b.id, v.id);
			return {
				src: vref,
				content: docBlocks(rich[vref], { step, ownerRef: vref, blockRef: ref }),
				children: [...childItems(step, v.children), ...extra]
			};
		};
		const only = (u: Unit): Unit[] => (u.content.length || u.children.length ? [u] : []);

		switch (b.type) {
			case 'fixed':
			case 'toggle':
				return only({
					src: ref,
					content: docBlocks(rich[ref], { step, ownerRef: ref, blockRef: ref }),
					children: blockChildren()
				});
			case 'oneOf': {
				const [v] = selectedVariants(info);
				return v
					? [variantUnit(v, blockChildren())]
					: only({ src: ref, content: [], children: blockChildren() });
			}
			case 'anyOf': {
				const vs = selectedVariants(info);
				if (b.join !== 'inline')
					return [
						...vs.map((v) => variantUnit(v)),
						...only({ src: ref, content: [], children: blockChildren() })
					];
				const parts = vs.map((v) => variantUnit(v));
				const lead: DocInline[] = [];
				const rest: DocBlock[] = [];
				for (const p of parts)
					for (const blk of p.content) {
						if (blk.t !== 'p') rest.push(blk);
						else {
							if (lead.length) lead.push({ t: 'text', v: ' ' });
							lead.push(...blk.c);
						}
					}
				return only({
					src: ref,
					content: lead.length ? [{ t: 'p', c: mergeText(lead) }, ...rest] : rest,
					children: [...parts.flatMap((p) => p.children), ...blockChildren()]
				});
			}
			case 'list': {
				const entries: DocListItem[] = selectedItems(info).map((it) => {
					const iref = richKey.item(step, b.id, it.id);
					return { src: iref, c: docBlocks(rich[iref], { step, ownerRef: ref, blockRef: ref }) };
				});
				if (b.allowCustom)
					for (const s of state.customItems[ref] ?? [])
						if (s.trim())
							entries.push({ src: ref, c: [{ t: 'p', c: [{ t: 'text', v: s.trim() }] }] });
				const children = [...entries, ...blockChildren()];
				if (!children.length) return [];
				return [
					{
						src: ref,
						content: docBlocks(rich[ref], { step, ownerRef: ref, blockRef: ref }),
						children
					}
				];
			}
		}
	};

	const renderBlocks = (
		sectionId: string,
		list: Block[] | undefined,
		layout: 'list' | 'paragraphs' | undefined
	): DocBlock[] => {
		const us = (list ?? []).flatMap((b) => {
			const info = blocks.get(`${sectionId}.${b.id}`)!;
			return isOn(info) ? units(info) : [];
		});
		if (layout === 'paragraphs') return paragraphs(us);
		const items = listItems(us);
		return items.length ? [{ t: 'ul', items }] : [];
	};

	const intro = (key: string, step: string): DocBlock[] =>
		docBlocks(rich[key], { step, ownerRef: step, blockRef: null }).map((b) =>
			b.t === 'p' ? { ...b, src: key } : b
		);

	// ---------- body ----------

	const body: DocBlock[] = [];
	for (const s of config.sections) {
		const own = renderBlocks(s.id, s.blocks, s.layout);
		const subs: DocBlock[] = [];
		for (const sub of s.subsections ?? []) {
			const out = renderBlocks(s.id, sub.blocks, sub.layout);
			if (!out.length && !sub.keepHeadingWhenEmpty) continue;
			subs.push(
				{ t: 'heading', level: 3, id: `${s.id}/${sub.id}`, c: [{ t: 'text', v: sub.title }] },
				...intro(richKey.subsectionIntro(s.id, sub.id), s.id),
				...out
			);
		}
		if (!own.length && !subs.length && !s.keepHeadingWhenEmpty) continue;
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
		collect(docBlocks(rich[key], { step: 'setup', ownerRef: 'meta', blockRef: null }));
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
		if (b.conflictsWith?.length && ctx.isSelected(ref))
			for (const other of b.conflictsWith) {
				const pair = [ref, other].sort().join('|');
				if (seenPairs.has(pair) || !ctx.isSelected(other)) continue;
				seenPairs.add(pair);
				issues.push({
					kind: 'conflict',
					a: ref,
					b: other,
					...(b.conflictMessage ? { message: b.conflictMessage } : {}),
					src: { step, ref }
				});
			}
		if (b.type === 'anyOf' && isActive(ref)) {
			const count = selectedVariants(info).length;
			if ((b.min !== undefined && count < b.min) || (b.max !== undefined && count > b.max))
				issues.push({
					kind: 'minmax',
					ref,
					...(b.min !== undefined ? { min: b.min } : {}),
					...(b.max !== undefined ? { max: b.max } : {}),
					count,
					src: { step, ref }
				});
		}
	}

	return { frame, body, issues };
}
