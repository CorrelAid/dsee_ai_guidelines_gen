/**
 * CONTRACT IMPL — config text → RichText. Owner: supervisor (Stream A may extend error reporting).
 *
 * Runs at BUILD time (vite-plugins/content.ts), so `marked` never ships to the browser.
 * Only config text is parsed here. User input is never passed through this function (G1).
 *
 * Approach: mask every {{…}} token with a private-use placeholder, lex the Markdown subset with
 * marked, then expand placeholders inside text nodes. Masking keeps `*` inside gender tokens
 * (Partner*innen) away from the emphasis parser.
 */
import { Lexer, type Token, type Tokens } from 'marked';
import type { RichText, RtBlock, RtInline } from '#lib/model.ts';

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

const OPEN = '';
const CLOSE = '';
const MASK_RE = new RegExp(`${OPEN}(\\d+)${CLOSE}`, 'g');
const TOKEN_RE = /\{\{([^{}]*)\}\}/g;
const VAR_RE = /^[a-zA-Z][a-zA-Z0-9]*$/;
const INPUT_RE = /^input:([a-z0-9]+(?:-[a-z0-9]+)*)$/;

function parseToken(body: string, where: string, offset: number): RtInline {
	const s = body.trim();
	if (s === 'append') return { t: 'append' };
	const input = INPUT_RE.exec(s);
	if (input) return { t: 'input', id: input[1] };
	if (s.startsWith('g:')) {
		const parts = s.slice(2).split('|');
		if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim())
			throw new TokenizeError(
				where,
				offset,
				`gender token needs "{{g:star form|binary form}}", got "{{${body}}}"`
			);
		const star = parts[0].trim();
		if (!star.includes('*'))
			throw new TokenizeError(where, offset, `gender token star form must contain "*": "${star}"`);
		return { t: 'gender', star, binary: parts[1].trim() };
	}
	if (VAR_RE.test(s)) return { t: 'var', name: s };
	throw new TokenizeError(where, offset, `unknown token "{{${body}}}"`);
}

export function tokenize(text: string, where: string): RichText {
	const tokens: RtInline[] = [];
	const offsets: number[] = [];
	const masked = text.replace(TOKEN_RE, (_m, body: string, offset: number) => {
		tokens.push(parseToken(body, where, offset));
		offsets.push(offset);
		return `${OPEN}${tokens.length - 1}${CLOSE}`;
	});
	const stray = masked.search(/\{\{|\}\}/);
	if (stray >= 0) throw new TokenizeError(where, -1, 'unbalanced "{{" or "}}"');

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
