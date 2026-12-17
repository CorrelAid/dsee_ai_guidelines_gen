/**
 * Every component listed on /design/ must be shown there: either with its own demo ('demo') or
 * with a note that it appears inside other demos ('note'). demos.spec.ts enforces this, so a new
 * component without either fails the unit tests.
 */
export type DemoKind = 'demo' | 'note';

export const DEMO_KIND: Record<string, DemoKind> = {
	FixedCard: 'demo',
	ToggleCard: 'demo',
	VariantGroup: 'demo',
	ListBlock: 'demo',
	ItemList: 'demo',
	HelpDetails: 'demo',
	Notices: 'demo',
	Stepper: 'demo',
	ConfirmDialog: 'demo',
	DocView: 'demo',
	Preview: 'demo',
	PrevNext: 'demo',
	HeaderActions: 'demo',
	CopyMenu: 'demo',
	MenuButton: 'note',
	IssueSummary: 'note',
	CopyIconButton: 'note',
	IconButton: 'note',
	CloseIcon: 'note',
	CodeIcon: 'note',
	RestartIcon: 'note',
	IssueList: 'demo',
	ChangelogDialog: 'demo',
	BlockCard: 'note',
	CardText: 'note',
	InlineInput: 'note',
	AppendField: 'note'
};
