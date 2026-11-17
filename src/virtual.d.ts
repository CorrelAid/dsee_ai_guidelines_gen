declare module 'virtual:content/*' {
	import type { CompiledContent } from '#lib/engine/compile.ts';
	const content: CompiledContent;
	export default content;
}
declare module 'virtual:theme' {
	import type { Theme } from '#lib/schema/theme.ts';
	const theme: Theme;
	export default theme;
}
declare module 'virtual:pwa-register' {
	/** Subset of RegisterSWOptions from @vite-pwa (types live in a transitive dependency). */
	export interface RegisterSWOptions {
		immediate?: boolean;
		onRegisteredSW?: (
			swScriptUrl: string,
			registration: ServiceWorkerRegistration | undefined
		) => void;
		onRegisterError?: (error: unknown) => void;
	}
	export function registerSW(options?: RegisterSWOptions): (reloadPage?: boolean) => Promise<void>;
}
