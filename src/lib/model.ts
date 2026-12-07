/**
 * CONTRACT — intermediate trees shared by engine, UI and renderers.
 *
 * Two trees:
 *  1. RichText: the parsed form of a config `text` string (tokenizer output).
 *     Contains token nodes (var/input/gender/append). Never contains user input.
 *  2. DocModel: resolver output. Token nodes are gone; user input is plain `text`
 *     nodes (never re-parsed), empty values are `gap` nodes. Preview, PDF and DOCX
 *     render ONLY from DocModel.
 */

// ---------- 1. RichText (tokenizer output) ----------

export type RtInline =
	| { t: 'text'; v: string }
	| { t: 'bold'; c: RtInline[] }
	| { t: 'italic'; c: RtInline[] }
	| { t: 'link'; href: string; c: RtInline[] }
	/** {{orgName}}, {{responsibleRole}}, {{date}}, {{version}} … */
	| { t: 'var'; name: string }
	/** {{input:<id>}} — local input of the owning block/variant */
	| { t: 'input'; id: string }
	/** {{g:star|binary}}; colon form derived from star form */
	| { t: 'gender'; star: string; binary: string }
	/** {{append}} — position of optional free-text addition */
	| { t: 'append' };

export type RtBlock = { t: 'p'; c: RtInline[] } | { t: 'ul'; items: RtInline[][] };

export type RichText = RtBlock[];

// ---------- 2. DocModel (resolver output) ----------

/** Where a gap or issue can be fixed in the UI. `step` is a route step id: 'setup' or a section id. */
export interface SourceRef {
	step: string;
	/** "section.block" | "section.block.variant" | variable id */
	ref: string;
	/** input id or 'append' or variable id, when the gap is a field */
	field?: string;
}

export type DocInline =
	| { t: 'text'; v: string }
	| { t: 'bold'; c: DocInline[] }
	| { t: 'italic'; c: DocInline[] }
	| { t: 'link'; href: string; c: DocInline[] }
	/** Unfilled placeholder. Rendered highlighted as `[label]`. */
	| { t: 'gap'; label: string; src: SourceRef };

export interface DocListItem {
	/** First entry is normally a paragraph; may be followed by nested lists (children). */
	c: DocBlock[];
	/** Source block/variant ref, for preview highlighting & scroll-to. */
	src?: string;
	/**
	 * PREVIEW ONLY: marks where the block `src` would be, with its label; `c` is empty. Only
	 * resolve(…, { marker }) adds it; the document for PDF, Word and text output never has one.
	 */
	excluded?: string;
}

export type DocBlock =
	/** level 2 = section, level 3 = subsection. Level 1 is the document title (in frame). */
	| { t: 'heading'; level: 2 | 3; id: string; number?: string; c: DocInline[] }
	| { t: 'p'; c: DocInline[]; src?: string }
	| { t: 'ul'; items: DocListItem[] };

export type Issue =
	| { kind: 'gap'; label: string; src: SourceRef }
	| { kind: 'conflict'; a: string; b: string; message?: string; src: SourceRef }
	| { kind: 'minmax'; ref: string; min?: number; max?: number; count: number; src: SourceRef };

export interface DocFrame {
	/** e.g. "Leitlinie zur Nutzung generativer KI – Beispiel e.V." (may contain gap) */
	title: DocInline[];
	orgName: string | null;
	responsibleRole: string | null;
	/** ISO yyyy-mm-dd */
	date: string;
	/** de-DE display: dd.mm.yyyy */
	dateDisplay: string;
	configId: string;
	configVersion: string;
	language: string;
	disclaimer: DocInline[];
	/** null when the user turned the footer note off */
	footerNote: DocInline[] | null;
}

export interface DocModel {
	frame: DocFrame;
	body: DocBlock[];
	issues: Issue[];
}
