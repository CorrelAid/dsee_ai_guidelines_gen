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
declare module 'virtual:tokens.css';
