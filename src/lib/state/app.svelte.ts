/**
 * App store: the user's AppState (autosaved to localStorage via runed PersistedState),
 * the live DocModel (`resolve`), form activity, notices, settings import/export.
 *
 * Storage is only connected in the browser after hydration (`load()`), so prerendered HTML and
 * the first client render both use config defaults and never mismatch.
 */
import { PersistedState } from 'runed';
import { content as appContent } from '#lib/content.ts';
import type { CompiledContent } from '#lib/engine/compile.ts';
import { evaluate } from '#lib/engine/conditions.ts';
import { genderForm } from '#lib/engine/gender.ts';
import { resolve } from '#lib/engine/resolve.ts';
import {
	defaultState,
	migrateState,
	resetSection,
	type MigrationResult
} from '#lib/engine/state.ts';
import type { Condition } from '#lib/schema/content.ts';
import type { ConditionContext } from '#lib/engine/conditions.ts';
import type { DocModel, Issue } from '#lib/model.ts';
import type { AppState } from '#lib/schema/state.ts';
import { t } from '#lib/ui.ts';
import { indexBlocks, todayIso, type IndexedBlock } from './keys.ts';
import { computeActivity, type Activity } from './selection.ts';
// TODO(integration): remove together with every `devFallback(...)` call below.
import * as dev from './dev-fallback.ts';

export const STORAGE_KEY = 'ki-leitlinien:v1';

export interface Notice {
	id: number;
	kind: 'info' | 'warning' | 'error';
	text: string;
}

export interface DocResult {
	doc: DocModel | null;
	error: string | null;
	/** TODO(integration): true while the dev-only sample DocModel stands in for `resolve`. */
	fallback: boolean;
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * TODO(integration): delete. In dev only, falls back when an engine function is still a stub
 * ("not implemented"). Any other error, and every error in production, is rethrown.
 */
function devFallback<T>(real: () => T, fallback: () => T): T {
	try {
		return real();
	} catch (e) {
		if (import.meta.env.DEV && message(e).includes('not implemented')) return fallback();
		throw e;
	}
}

let noticeId = 0;

export class AppStore {
	readonly content: CompiledContent;
	readonly index: Map<string, IndexedBlock>;

	#state = $state<AppState | null>(null);
	/** Set when no state could be created at all (engine failure). */
	loadError = $state<string | null>(null);
	notices = $state<Notice[]>([]);
	/** Step ids the user has opened (UI only, not part of the settings file). */
	visited = $state<string[]>([]);
	#loaded = false;

	constructor(content: CompiledContent, initial?: AppState) {
		this.content = content;
		this.index = indexBlocks(content.config);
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

	readonly activity: Map<string, Activity> = $derived.by(
		() =>
			this.#state
				? computeActivity(this.index, this.#state, (c, ctx) => this.#evaluate(c, ctx))
				: new Map() // eslint-disable-line svelte/prefer-svelte-reactivity -- recreated on change, never mutated
	);

	readonly result: DocResult = $derived.by(() => {
		const s = this.#state;
		if (!s) return { doc: null, error: this.loadError, fallback: false };
		try {
			return { doc: resolve(this.content, s), error: null, fallback: false };
		} catch (e) {
			if (import.meta.env.DEV && message(e).includes('not implemented'))
				return { doc: dev.devSampleDoc(), error: null, fallback: true };
			return { doc: null, error: message(e), fallback: false };
		}
	});

	get doc(): DocModel | null {
		return this.result.doc;
	}

	get issues(): Issue[] {
		return this.result.doc?.issues ?? [];
	}

	/** Issue count per step id ('setup' or section id). */
	readonly issueCount: Record<string, number> = $derived.by(() => {
		const out: Record<string, number> = {};
		for (const i of this.issues) out[i.src.step] = (out[i.src.step] ?? 0) + 1;
		return out;
	});

	activityOf(key: string): Activity {
		return this.activity.get(key) ?? { active: true, whenOk: true };
	}

	gender(star: string, binary: string): string {
		const style = this.#state?.variables.genderStyle ?? 'star';
		return devFallback(
			() => genderForm(star, binary, style),
			() => dev.devGenderForm(star, binary, style)
		);
	}

	#evaluate(cond: Condition, ctx: ConditionContext): boolean {
		return devFallback(
			() => evaluate(cond, ctx),
			() => dev.devEvaluate(cond, ctx)
		);
	}

	#fresh(): AppState {
		const config = this.content.config;
		const today = todayIso();
		return devFallback(
			() => defaultState(config, today),
			() => dev.devDefaultState(config, today)
		);
	}

	#migrate(raw: unknown): MigrationResult {
		const config = this.content.config;
		const today = todayIso();
		return devFallback(
			() => migrateState(raw, config, today),
			() => dev.devMigrateState(raw, config, today)
		);
	}

	notify(text: string, kind: Notice['kind'] = 'info') {
		this.notices = [...this.notices.slice(-2), { id: ++noticeId, kind, text }];
	}

	dismiss(id: number) {
		this.notices = this.notices.filter((n) => n.id !== id);
	}

	#applyMigration(r: MigrationResult, oldVersion: unknown) {
		this.#state = r.state;
		for (const n of r.notices) this.notify(n, 'warning');
		if (r.outdated)
			this.notify(
				t('settings.outdated', {
					old: typeof oldVersion === 'string' ? oldVersion : '?',
					current: this.content.config.meta.version
				}),
				'warning'
			);
	}

	/** Browser only: restore from localStorage and start autosaving. Call once after mount. */
	load() {
		if (this.#loaded || typeof window === 'undefined') return;
		this.#loaded = true;
		const stored = new PersistedState<unknown>(STORAGE_KEY, null, { syncTabs: false });
		const visited = new PersistedState<string[]>(`${STORAGE_KEY}:visited`, [], {
			syncTabs: false
		});
		const raw: unknown = stored.current ? JSON.parse(JSON.stringify(stored.current)) : null;
		if (raw) {
			try {
				this.#applyMigration(
					this.#migrate(raw),
					(raw as { configVersion?: unknown }).configVersion
				);
			} catch (e) {
				this.notify(t('settings.importFailed', { error: message(e) }), 'error');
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
			this.#state = devFallback(
				() => resetSection($state.snapshot(s), config, sectionId),
				() => dev.devResetSection($state.snapshot(s), config, sectionId)
			);
			this.notify(t('reset.done', { title }));
		} catch (e) {
			this.notify(message(e), 'error');
		}
	}

	exportSettings(): { blob: Blob; name: string } {
		const s = $state.snapshot(this.state);
		return {
			blob: new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }),
			name: `KI-Leitlinie-Einstellungen_${todayIso()}.json`
		};
	}

	/** Returns true on success. Notices go to the aria-live region. */
	importSettings(text: string): boolean {
		try {
			const raw: unknown = JSON.parse(text);
			this.#applyMigration(this.#migrate(raw), (raw as { configVersion?: unknown }).configVersion);
			this.notify(t('settings.imported'));
			return true;
		} catch (e) {
			this.notify(t('settings.importFailed', { error: message(e) }), 'error');
			return false;
		}
	}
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
