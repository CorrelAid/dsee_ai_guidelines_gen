/**
 * CONTRACT IMPL — config text → RichText. Owner: supervisor (Stream A may extend error reporting).
 *
 * Runs at BUILD time (vite-plugins/content.ts), so `marked` never ships to the browser.
 * Only config text is parsed here. User input is never passed through this function (G1).
 *
 * Approach: mask every gender token {…|…} and placeholder [Label] / [+Label] with a private-use
 * marker, lex the Markdown subset with marked, then expand the markers inside text nodes. Masking
 * keeps `*` inside gender tokens (Partner*innen) away from the emphasis parser and `[…]` away from
 * the link parser. `[text](url)` stays a Markdown link; `\[` is a literal bracket.
 */
import { Lexer, type Token, type Tokens } from 'marked';
import type { RichText, RtBlock, RtInline } from '#lib/model.ts';
import { BUILTIN_PLACEHOLDERS, GENDER_RE, scanPlaceholders } from './placeholders.ts';

export class TokenizeError extends Error {
	constructor(
		/** owner ref, e.g. "grundregeln.liste-optionen.link" */
		public where: string,
		/** char offset in the source text, -1 if unknown */
		public offset: number,
		message: string
	) {
		super(`${where}${offset >= 0 ? ` @${offset}` : ''}: ${message}`);
	}
}

const OPEN = '\uE000';
const CLOSE = '\uE001';
const MASK_RE = new RegExp(`${OPEN}(\\d+)${CLOSE}`, 'g');

export function tokenize(
	text: string,
	where: string,
	/** variable placeholder label → variable id (see variablePlaceholders) */
	vars: Map<string, string> = new Map(Object.entries(BUILTIN_PLACEHOLDERS))
): RichText {
	const tokens: RtInline[] = [];
	const offsets: number[] = [];
	const mask = (node: RtInline, offset: number) => {
		tokens.push(node);
		offsets.push(offset);
		return `${OPEN}${tokens.length - 1}${CLOSE}`;
	};
	let masked = text.replace(GENDER_RE, (_m, star: string, binary: string, offset: number) => {
		if (!star.trim() || !binary.trim())
			throw new TokenizeError(
				where,
				offset,
				`gender token needs "{star form|binary form}", got "${_m}"`
			);
		if (!star.includes('*'))
			throw new TokenizeError(
				where,
				offset,
				`gender token: the first form must contain "*", e.g. {Partner*innen|Partnerinnen und Partner}; got "${_m}"`
			);
		return mask({ t: 'gender', star: star.trim(), binary: binary.trim() }, offset);
	});
	const stray = /(?<!\\)[{}]/.exec(masked);
	if (stray)
		throw new TokenizeError(
			where,
			-1,
			`stray "${stray[0]}": gender tokens look like {Partner*innen|Partnerinnen und Partner}; write \\${stray[0]} for a literal brace`
		);
	const placeholders = scanPlaceholders(masked, vars);
	let shift = 0;
	for (const p of placeholders) {
		const node: RtInline =
			p.kind === 'append'
				? { t: 'append' }
				: p.kind === 'var'
					? { t: 'var', name: p.id }
					: { t: 'input', id: p.id };
		const rep = mask(node, p.offset);
		const at = p.offset + shift;
		masked = masked.slice(0, at) + rep + masked.slice(at + p.raw.length);
		shift += rep.length - p.raw.length;
	}

	const used = new Set<number>();

	const expandText = (v: string): RtInline[] => {
		const out: RtInline[] = [];
		let last = 0;
		for (const m of v.matchAll(MASK_RE)) {
			if (m.index! > last) out.push({ t: 'text', v: v.slice(last, m.index) });
			const i = Number(m[1]);
			used.add(i);
			out.push(tokens[i]);
			last = m.index! + m[0].length;
		}
		if (last < v.length) out.push({ t: 'text', v: v.slice(last) });
		return out;
	};

	const inline = (toks: Token[] | undefined): RtInline[] => {
		const out: RtInline[] = [];
		for (const tok of toks ?? []) {
			switch (tok.type) {
				case 'text':
				case 'escape': {
					const t = tok as Tokens.Text;
					if (t.tokens?.length) out.push(...inline(t.tokens));
					else out.push(...expandText(t.text));
					break;
				}
				case 'strong':
					out.push({ t: 'bold', c: inline((tok as Tokens.Strong).tokens) });
					break;
				case 'em':
					out.push({ t: 'italic', c: inline((tok as Tokens.Em).tokens) });
					break;
				case 'link': {
					const l = tok as Tokens.Link;
					if (MASK_RE.test(l.href))
						throw new TokenizeError(where, -1, 'tokens inside link URLs are not supported');
					MASK_RE.lastIndex = 0;
					out.push({ t: 'link', href: l.href, c: inline(l.tokens) });
					break;
				}
				case 'br':
					out.push({ t: 'text', v: ' ' });
					break;
				default:
					throw new TokenizeError(
						where,
						-1,
						`unsupported Markdown "${tok.type}": ${JSON.stringify(tok.raw)}`
					);
			}
		}
		return mergeText(out);
	};

	const blocks: RtBlock[] = [];
	for (const tok of Lexer.lex(masked, { gfm: true })) {
		switch (tok.type) {
			case 'space':
				break;
			case 'paragraph':
				blocks.push({ t: 'p', c: inline((tok as Tokens.Paragraph).tokens) });
				break;
			case 'text': // bare text at top level
				blocks.push({ t: 'p', c: inline((tok as Tokens.Text).tokens ?? [tok]) });
				break;
			case 'list': {
				const l = tok as Tokens.List;
				if (l.ordered) throw new TokenizeError(where, -1, 'ordered lists are not supported');
				blocks.push({
					t: 'ul',
					items: l.items.map((item) => {
						const inner = item.tokens.filter((x) => x.type !== 'space');
						if (inner.some((x) => x.type === 'list'))
							throw new TokenizeError(
								where,
								-1,
								'nested lists in text are not supported; use children'
							);
						return inner.flatMap((x) => inline((x as Tokens.Text).tokens ?? [x]));
					})
				});
				break;
			}
			default:
				throw new TokenizeError(
					where,
					-1,
					`unsupported Markdown "${tok.type}": ${JSON.stringify(tok.raw)}`
				);
		}
	}
	if (used.size !== tokens.length) {
		const lost = tokens.findIndex((_, i) => !used.has(i));
		throw new TokenizeError(where, offsets[lost], 'token in unsupported position (e.g. link URL)');
	}
	return blocks;
}

function mergeText(nodes: RtInline[]): RtInline[] {
	const out: RtInline[] = [];
	for (const n of nodes) {
		const prev = out[out.length - 1];
		if (n.t === 'text' && prev?.t === 'text') prev.v += n.v;
		else out.push(n.t === 'text' ? { ...n } : n);
	}
	return out;
}
