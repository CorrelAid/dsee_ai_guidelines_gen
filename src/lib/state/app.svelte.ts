/**
 * App store: the user's AppState (autosaved to localStorage via runed PersistedState),
 * the live DocModel (`resolve`), form activity, notices, share links (state/share.ts).
 *
 * Storage is only connected in the browser after hydration (`load()`), so prerendered HTML and
 * the first client render both use config defaults and never mismatch.
 */
import { PersistedState } from 'runed';
import { content as appContent } from '#lib/content.ts';
import type { CompiledContent } from '#lib/engine/compile.ts';
import { conditionReason, createSelection, type Selection } from '#lib/engine/activity.ts';
import { changesSince } from '#lib/engine/changelog.ts';
import { encodeState } from './share.ts';
import { genderForm } from '#lib/engine/gender.ts';
import { resolve } from '#lib/engine/resolve.ts';
import {
	defaultState,
	migrateState,
	resetSection,
	indexConfig,
	type ConfigIndex,
	type MigrationResult
} from '#lib/engine/state.ts';
import type { ChangelogEntry } from '#lib/schema/changelog.ts';
import type { Input } from '#lib/schema/content.ts';
import type { DocModel, Issue } from '#lib/model.ts';
import type { AppState } from '#lib/schema/state.ts';
import { t } from '#lib/ui.ts';
import { todayIso } from './keys.ts';
import type { Activity } from './selection.ts';

export const STORAGE_KEY = 'ki-leitlinien:v1';

export interface Notice {
	id: number;
	kind: 'info' | 'warning' | 'error';
	text: string;
}

export type NoticeInput = Pick<Notice, 'kind' | 'text'>;

/** Changelog entries shown after loading settings from an older content version. */
export interface ChangelogView {
	/** old configVersion, or null if missing/invalid */
	from: string | null;
	entries: ChangelogEntry[];
}

export interface DocResult {
	doc: DocModel | null;
	error: string | null;
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

let noticeId = 0;

export class AppStore {
	readonly content: CompiledContent;
	/** blocks, options, derived inputs and [+Label] additions of the config */
	readonly index: ConfigIndex;

	#state = $state<AppState | null>(null);
	/** Set when no state could be created at all (engine failure). */
	loadError = $state<string | null>(null);
	notices = $state<Notice[]>([]);
	/** Step ids the user has opened (UI only, not part of a share link). */
	visited = $state<string[]>([]);
	/** Set while the "what changed" dialog should be open. */
	changelog = $state<ChangelogView | null>(null);
	/** Settings from an opened share link, waiting for confirmation (they would replace own work). */
	pendingShare = $state<unknown>(null);
	#loaded = false;
	/** newest changelog version the user has been shown (localStorage, set in load()) */
	#seen: PersistedState<string> | null = null;

	constructor(content: CompiledContent, initial?: AppState) {
		this.content = content;
		this.index = indexConfig(content.config);
		if (initial) this.#state = initial;
		else {
			try {
				this.#state = this.#fresh();
			} catch (e) {
				this.loadError = message(e);
			}
		}
	}

	get ready(): boolean {
		return this.#state !== null;
	}

	/** Only read this where `ready` is true (the layout renders pages only then). */
	get state(): AppState {
		if (!this.#state) throw new Error(this.loadError ?? 'state not ready');
		return this.#state;
	}

	set state(s: AppState) {
		this.#state = s;
	}

	/** Which blocks/options are active for the current state (recreated on every change). */
	readonly selection: Selection | null = $derived.by(() =>
		// the snapshot reads the whole state, so any change recreates the (lazily memoised) selection
		this.#state ? createSelection(this.content, $state.snapshot(this.#state) as AppState) : null
	);

	readonly result: DocResult = $derived.by(() => {
		const s = this.#state;
		if (!s) return { doc: null, error: this.loadError };
		try {
			return { doc: resolve(this.content, s), error: null };
		} catch (e) {
			return { doc: null, error: message(e) };
		}
	});

	get doc(): DocModel | null {
		return this.result.doc;
	}

	get issues(): Issue[] {
		return this.result.doc?.issues ?? [];
	}

	/**
	 * Inputs whose empty value leaves a gap in the document ("owner.field"). Only these are marked
	 * as missing; an empty field in an option that isn't chosen is not.
	 */
	readonly gapKeys: Set<string> = $derived(
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- recreated on change, never mutated
		new Set(this.issues.flatMap((i) => (i.kind === 'gap' ? [`${i.src.ref}.${i.src.field}`] : [])))
	);

	/** Issue count per step id ('setup' or section id). */
	readonly issueCount: Record<string, number> = $derived.by(() => {
		const out: Record<string, number> = {};
		for (const i of this.issues) out[i.src.step] = (out[i.src.step] ?? 0) + 1;
		return out;
	});

	activityOf(key: string): Activity {
		const sel = this.selection;
		if (!sel) return { active: true, whenOk: true, reason: '' };
		try {
			const whenOk = sel.conditionOk(key);
			return {
				active: sel.isActive(key),
				whenOk,
				reason: whenOk ? '' : conditionReason(this.content, sel, key)
			};
		} catch {
			// cyclic conditions are rejected at build time; never break the form over it
			return { active: false, whenOk: false, reason: '' };
		}
	}

	/** Inputs ([Label] placeholders) of a block or option, by input id. */
	inputsOf(owner: string): Record<string, Input> {
		return this.index.inputsByOwner.get(owner) ?? {};
	}

	/** Label of the [+Label] addition of a block or option, if it has one. */
	appendLabel(owner: string): string | undefined {
		return this.index.appends.get(owner);
	}

	gender(star: string, binary: string): string {
		const style = this.#state?.variables.genderStyle ?? 'star';
		return genderForm(star, binary, style);
	}

	#fresh(): AppState {
		const config = this.content.config;
		const today = todayIso();
		return defaultState(config, today);
	}

	/**
	 * true once the user changed anything from the defaults. The date is left out: it defaults to
	 * today, so a state from an earlier day would otherwise always count as changed.
	 */
	get hasWork(): boolean {
		if (!this.#state) return false;
		return !sameSettings($state.snapshot(this.#state) as AppState, this.#fresh());
	}

	#migrate(raw: unknown): MigrationResult {
		const config = this.content.config;
		const today = todayIso();
		return migrateState(raw, config, today);
	}

	/** Shows one notice in place of the previous ones (each action's feedback replaces the last). */
	notify(text: string, kind: Notice['kind'] = 'info') {
		this.notifyAll([{ text, kind }]);
	}

	/** Shows the notices of one action together, in place of the previous ones. */
	notifyAll(items: NoticeInput[]) {
		this.notices = items.map((n) => ({ ...n, id: ++noticeId }));
	}

	dismiss(id: number) {
		this.notices = this.notices.filter((n) => n.id !== id);
	}

	/**
	 * `restored`: from localStorage; the changelog is then shown only once per content version.
	 * An explicit import always shows it.
	 */
	#applyMigration(r: MigrationResult, oldVersion: unknown, restored = false): NoticeInput[] {
		this.#state = r.state;
		const notices: NoticeInput[] = r.notices.map((text) => ({ text, kind: 'warning' }));
		if (!r.outdated) return notices;
		notices.push({
			text: t('settings.outdated', {
				old: typeof oldVersion === 'string' ? oldVersion : '?',
				current: this.content.config.meta.version
			}),
			kind: 'warning'
		});
		const current = this.content.config.meta.version;
		if (restored && this.#seen?.current === current) return notices;
		const entries = changesSince(this.content.changelog, oldVersion);
		if (!entries.length) return notices;
		this.changelog = {
			from: typeof oldVersion === 'string' && oldVersion ? oldVersion : null,
			entries
		};
		if (this.#seen) this.#seen.current = current;
		return notices;
	}

	closeChangelog() {
		this.changelog = null;
	}

	/** Browser only: restore from localStorage and start autosaving. Call once after mount. */
	load() {
		if (this.#loaded || typeof window === 'undefined') return;
		this.#loaded = true;
		const stored = new PersistedState<unknown>(STORAGE_KEY, null, { syncTabs: false });
		const visited = new PersistedState<string[]>(`${STORAGE_KEY}:visited`, [], {
			syncTabs: false
		});
		this.#seen = new PersistedState<string>(`${STORAGE_KEY}:changelog-seen`, '', {
			syncTabs: false
		});
		const raw: unknown = stored.current ? JSON.parse(JSON.stringify(stored.current)) : null;
		if (raw) {
			try {
				const notices = this.#applyMigration(
					this.#migrate(raw),
					(raw as { configVersion?: unknown }).configVersion,
					true
				);
				if (notices.length) this.notifyAll(notices);
			} catch (e) {
				this.notify(t('settings.loadFailed', { error: message(e) }), 'error');
			}
		}
		const before = Array.isArray(visited.current) ? [...visited.current] : [];
		this.visited = [...before, ...this.visited.filter((s) => !before.includes(s))];
		$effect.root(() => {
			$effect(() => {
				if (this.#state) stored.current = $state.snapshot(this.#state);
			});
			$effect(() => {
				visited.current = [...this.visited];
			});
		});
	}

	markVisited(step: string) {
		if (!this.visited.includes(step)) this.visited = [...this.visited, step];
	}

	restart() {
		try {
			this.#state = this.#fresh();
			this.visited = [];
			this.notify(t('restart.done'));
		} catch (e) {
			this.notify(message(e), 'error');
		}
	}

	resetSection(sectionId: string) {
		const s = this.state;
		const config = this.content.config;
		const title = config.sections.find((x) => x.id === sectionId)?.title ?? sectionId;
		try {
			this.#state = resetSection($state.snapshot(s), config, sectionId);
			this.notify(t('reset.done', { title }));
		} catch (e) {
			this.notify(message(e), 'error');
		}
	}

	/** Query of the share link for the current state, without '?' (see state/share.ts). */
	shareQuery(): string {
		return encodeState($state.snapshot(this.state) as AppState, this.content.config, todayIso());
	}

	/** Query for the address bar: empty while everything is at its default (a clean URL). */
	urlQuery(): string {
		const q = this.shareQuery();
		return q === `v=${encodeURIComponent(this.content.config.meta.version)}` ? '' : q;
	}

	/**
	 * Settings from the URL: nothing to do if they are the user's own (reload, bookmark); otherwise
	 * applied at once, or held for confirmation (`pendingShare`) when they would replace own work.
	 */
	openShared(raw: unknown) {
		let incoming: AppState;
		try {
			incoming = this.#migrate(raw).state;
		} catch (e) {
			this.notify(t('share.invalid', { error: message(e) }), 'error');
			return;
		}
		if (this.#state && sameSettings(incoming, $state.snapshot(this.#state) as AppState)) return;
		if (this.hasWork) this.pendingShare = raw;
		else this.applyShared(raw);
	}

	confirmShared() {
		const raw = this.pendingShare;
		this.pendingShare = null;
		if (raw !== null) this.applyShared(raw);
	}

	cancelShared() {
		this.pendingShare = null;
	}

	/** Replaces the state with shared settings. Returns true on success; notices go to the aria-live region. */
	applyShared(raw: unknown): boolean {
		try {
			const notices = this.#applyMigration(
				this.#migrate(raw),
				(raw as { configVersion?: unknown } | null)?.configVersion
			);
			this.notifyAll([...notices, { text: t('share.loaded'), kind: 'info' }]);
			return true;
		} catch (e) {
			this.notify(t('share.invalid', { error: message(e) }), 'error');
			return false;
		}
	}
}

/**
 * Same settings, apart from the date (it defaults to today, so the same state from an earlier day
 * would otherwise always differ) and the logo (never part of a link).
 */
function sameSettings(a: AppState, b: AppState): boolean {
	const plain = (s: AppState) => ({
		...s,
		variables: { ...s.variables, date: '' },
		branding: { ...s.branding, logo: null }
	});
	return sameJson(plain(a), plain(b));
}

/** Structural equality of JSON values, independent of key order. */
function sameJson(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
	if (Array.isArray(a) !== Array.isArray(b)) return false;
	const ka = Object.keys(a);
	const kb = Object.keys(b);
	if (ka.length !== kb.length) return false;
	return ka.every((k) =>
		sameJson((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])
	);
}

/** The app-wide store. Components get it via `useApp()` (state/context.ts) so tests can inject one. */
export const app = new AppStore(appContent);

/** Triggers a browser download of a Blob. */
export function saveBlob(blob: Blob, name: string) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = name;
	document.body.append(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
