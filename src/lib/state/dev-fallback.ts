/**
 * TODO(integration): DELETE THIS FILE after stream B (engine) is merged, and remove every
 * `import.meta.env.DEV` fallback branch in src/lib/state/app.svelte.ts that calls into it.
 *
 * Minimal stand-ins for engine functions that are still stubs on this branch, so the UI can be
 * seen in `pnpm dev`. Only ever called behind `import.meta.env.DEV` after the real function threw.
 * Not a reference implementation: no migrations, no cascading-aware resolver.
 */
import { walkBlocks } from '#lib/engine/compile.ts';
import type { Condition, ContentConfig } from '#lib/schema/content.ts';
import type { AppState, GenderStyle } from '#lib/schema/state.ts';
import type { ConditionContext } from '#lib/engine/conditions.ts';
import type { MigrationResult } from '#lib/engine/state.ts';
import type { DocModel } from '#lib/model.ts';
import sample from '../../../tests/fixtures/docmodel/sample.json';

/** TODO(integration): replaced by engine/state.ts defaultState. */
export function devDefaultState(config: ContentConfig, today: string): AppState {
	const variables: AppState['variables'] = {
		orgName: '',
		responsibleRole: '',
		genderStyle: 'star',
		date: today
	};
	for (const v of config.variables) {
		const d = v.default === 'today' ? today : (v.default ?? '');
		variables[v.id] = d;
	}
	const state: AppState = {
		configId: config.meta.id,
		configVersion: config.meta.version,
		variables,
		selections: {},
		inputs: {},
		customItems: {},
		appends: {},
		options: { footerNote: true },
		branding: { primary: null, logo: null }
	};
	for (const s of config.sections) {
		for (const { block: b } of walkBlocks(s)) {
			const key = `${s.id}.${b.id}`;
			if (b.type === 'toggle') state.selections[key] = b.default !== false;
			if (b.type === 'oneOf')
				state.selections[key] = typeof b.default === 'string' ? b.default : b.variants![0].id;
			if (b.type === 'anyOf') state.selections[key] = Array.isArray(b.default) ? b.default : [];
			if (b.type === 'list') {
				state.selections[key] = b.items!.filter((i) => i.default !== false).map((i) => i.id);
				state.customItems[key] = [];
			}
			for (const [id, inp] of Object.entries(b.inputs ?? {}))
				if (inp.default !== undefined) state.inputs[`${key}.${id}`] = String(inp.default);
			for (const v of b.variants ?? [])
				for (const [id, inp] of Object.entries(v.inputs ?? {}))
					if (inp.default !== undefined) state.inputs[`${key}.${v.id}.${id}`] = String(inp.default);
		}
	}
	return state;
}

/** TODO(integration): replaced by engine/state.ts migrateState. Shallow merge onto defaults. */
export function devMigrateState(
	raw: unknown,
	config: ContentConfig,
	today: string
): MigrationResult {
	if (!raw || typeof raw !== 'object') throw new Error('Keine gültige Einstellungsdatei.');
	const r = raw as Partial<AppState>;
	if (r.configId !== config.meta.id)
		throw new Error('Die Datei gehört zu einem anderen Generator.');
	const d = devDefaultState(config, today);
	return {
		state: {
			...d,
			variables: { ...d.variables, ...r.variables },
			selections: { ...d.selections, ...r.selections },
			inputs: { ...d.inputs, ...r.inputs },
			customItems: { ...d.customItems, ...r.customItems },
			appends: { ...d.appends, ...r.appends },
			options: { ...d.options, ...r.options },
			branding: { ...d.branding, ...r.branding },
			configVersion: config.meta.version
		},
		notices: [],
		outdated: r.configVersion !== config.meta.version
	};
}

/** TODO(integration): replaced by engine/state.ts resetSection. */
export function devResetSection(
	state: AppState,
	config: ContentConfig,
	sectionId: string
): AppState {
	const d = devDefaultState(config, state.variables.date);
	const pick = <T>(cur: Record<string, T>, def: Record<string, T>) => {
		const out: Record<string, T> = {};
		for (const [k, v] of Object.entries(cur)) if (!k.startsWith(`${sectionId}.`)) out[k] = v;
		for (const [k, v] of Object.entries(def)) if (k.startsWith(`${sectionId}.`)) out[k] = v;
		return out;
	};
	return {
		...state,
		selections: pick(state.selections, d.selections),
		inputs: pick(state.inputs, d.inputs),
		customItems: pick(state.customItems, d.customItems),
		appends: pick(state.appends, d.appends)
	};
}

/** TODO(integration): replaced by engine/gender.ts genderForm. */
export function devGenderForm(star: string, binary: string, style: GenderStyle): string {
	return style === 'binary' ? binary : style === 'colon' ? star.replaceAll('*', ':') : star;
}

/** TODO(integration): replaced by engine/conditions.ts evaluate. */
export function devEvaluate(cond: Condition, ctx: ConditionContext): boolean {
	if ('selected' in cond) return ctx.isSelected(cond.selected);
	if ('notSelected' in cond) return !ctx.isSelected(cond.notSelected);
	if ('equals' in cond) return ctx.value(cond.equals.ref) === cond.equals.value;
	if ('all' in cond) return cond.all.every((c) => devEvaluate(c, ctx));
	if ('any' in cond) return cond.any.some((c) => devEvaluate(c, ctx));
	return !devEvaluate(cond.not, ctx);
}

/** TODO(integration): replaced by engine/resolve.ts resolve. Static sample, ignores the state. */
export function devSampleDoc(): DocModel {
	return sample as DocModel;
}
