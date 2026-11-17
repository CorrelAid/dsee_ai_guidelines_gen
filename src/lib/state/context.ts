/** Store lookup for components. Defaults to the app-wide store; tests pass their own via context. */
import { getContext, setContext } from 'svelte';
import { app, type AppStore } from './app.svelte.ts';

export const APP_CONTEXT = Symbol('ki-leitlinien-app');

export function provideApp(store: AppStore) {
	setContext(APP_CONTEXT, store);
}

export function useApp(): AppStore {
	return getContext<AppStore | undefined>(APP_CONTEXT) ?? app;
}
