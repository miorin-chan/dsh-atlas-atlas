import type { Topic } from './atlas.js'

export const ROUTE = '/api/dsh-atlas-requests'
export const ATLAS_REQUEST_PROTOCOL = 2

export function hasRequestProtocol(value: unknown): value is { protocol: typeof ATLAS_REQUEST_PROTOCOL } {
  return typeof value === 'object' && value !== null && 'protocol' in value && value.protocol === ATLAS_REQUEST_PROTOCOL
}

const workspaceDefaults = ['quick', 'preview', 'badge', 'preset', 'afterArchive'] as const
const listDefaults = ['views', 'drafts', 'workspaceLabel', 'watched', 'activity', 'approvals', 'questions', 'jobs', 'counts'] as const
const continuityDefaults = ['atelier', 'notes'] as const
export const groups = {
  'topic:workspace': [...workspaceDefaults, 'iceberg'],
  'topic:session': ['nextActions', 'caesura', 'agentPreset', 'modelPresets', 'sounds', 'unread', 'history', 'rewind',
    'mention', 'archive', 'translate', 'queue', 'autoPin', 'distill'],
  'topic:list': [...listDefaults, 'whale'],
  'topic:continuity': [...continuityDefaults, 'resonance'],
  'topic:visual': ['skin', 'brand', 'aggressive', 'swap', 'clock', 'hideAccount', 'quiet', 'collapsed'],
  'topic:plugin': ['panel', 'entry', 'tabOrder', 'pluginSearch', 'audit'],
  'topic:mobile': ['swipe', 'clearance', 'mobileFocus'],
  'topic:runtime': ['acp', 'byo'],
  'topic:voice': ['qwen', 'dictation', 'glossary', 'localModels'],
  // The startup layout choice retains its original owner, separate from the Settings bulk selection.
  'scenario:focus': ['collapsed', 'quick', 'history', 'counts'],
  'scenario:background': ['jobs', 'counts', 'activity'],
  'scenario:projects': ['badge', 'workspaceLabel', 'views'],
  'scenario:files': ['preview', 'atelier'],
  'scenario:habits': ['drafts', 'notes', 'caesura', 'watched', 'sounds', 'queue', 'rewind', 'translate', 'agentPreset',
    'nextActions', 'preset', 'resonance', 'clock', 'quiet', 'swipe', 'clearance', 'brand', 'hideAccount', 'skin', 'autoPin', 'aggressive',
    'archive', 'afterArchive', 'approvals', 'questions', 'whale', 'unread', 'mobileFocus', 'mention', 'distill', 'iceberg',
    'modelPresets', 'acp', 'byo', 'qwen', 'dictation', 'glossary', 'localModels', 'panel', 'entry', 'tabOrder', 'pluginSearch', 'audit',
    // Composite choices can keep these members running independently of a scene.
    'activity', 'jobs', 'quick'],
} as const satisfies Record<`topic:${Topic}` | `scenario:${string}`, readonly Leaf[]>
export const catalog = {
  acp: 'dsh-acp-agents', byo: 'dsh-byo-service-hosts', collapsed: 'dsh-subtle-sidebar',
  quick: 'dsh-workspace-switcher', history: 'dsh-session-title-history', counts: 'dsh-collapsed-sidebar-status',
  jobs: 'dsh-background-jobs-sidebar',
  views: 'dsh-session-list-toggle', drafts: 'dsh-session-draft', workspaceLabel: 'dsh-session-workspace-label',
  watched: 'dsh-watched-sessions', activity: 'dsh-activity-hub', approvals: 'dsh-approval-inbox',
  questions: 'dsh-question-inbox', whale: 'dsh-whale-post',
  nextActions: 'dsh-next-actions', caesura: 'dsh-session-caesura', agentPreset: 'dsh-agent-preset-switch',
  modelPresets: 'dsh-model-presets', sounds: 'dsh-session-sounds', unread: 'dsh-session-unread',
  rewind: 'dsh-session-rewind', mention: 'dsh-session-mention', archive: 'dsh-archived-session-viewer',
  translate: 'dsh-message-translate', queue: 'dsh-composer-queue-indicator', autoPin: 'dsh-auto-pin-session',
  distill: 'dsh-session-distill',
  preview: 'dsh-preview-file-navigation', badge: 'dsh-workspace-title-badge', preset: 'dsh-workspace-default-preset',
  afterArchive: 'dsh-workspace-after-archive', iceberg: 'dsh-iceberg',
  atelier: 'dsh-repo-atelier', notes: 'dsh-sideby-note', resonance: 'dsh-resonance',
  skin: 'dsh-claudelike-ui', brand: 'dsh-sidebar-brand', aggressive: 'dsh-aggressive-sidebar',
  swap: 'dsh-sidebar-shortcut-swap', clock: 'dsh-peak-clock', hideAccount: 'dsh-hide-signed-in-card',
  quiet: 'dsh-quiet-context-menu', panel: 'dsh-plugin-panel-toggle', entry: 'dsh-plugin-entry',
  tabOrder: 'dsh-plugin-tab-order', pluginSearch: 'dsh-plugin-search',
  audit: 'dsh-plugin-security-audit', swipe: 'dsh-swipe-back', clearance: 'dsh-ios-top-clearance',
  mobileFocus: 'dsh-mobile-composer-focus', qwen: 'dsh-qwen3-asr', dictation: 'dsh-dictation-refine',
  glossary: 'dsh-draft-glossary', localModels: 'dsh-local-instruct-models',
} as const
export type Leaf = keyof typeof catalog
export type Owner = 'user' | keyof typeof groups
export type TopicOwner = Extract<Owner, `topic:${Topic}`>
export const defaults: { [T in TopicOwner]: readonly (typeof groups)[T][number][] } = {
  'topic:workspace': workspaceDefaults, 'topic:session': groups['topic:session'], 'topic:list': listDefaults,
  'topic:continuity': continuityDefaults, 'topic:visual': ['aggressive', 'clock', 'quiet'],
  'topic:plugin': groups['topic:plugin'], 'topic:mobile': groups['topic:mobile'],
  'topic:runtime': [], 'topic:voice': ['dictation'],
}
export function isTopic(owner: unknown): owner is TopicOwner {
  return typeof owner === 'string' && Object.hasOwn(defaults, owner)
}
export type Demand = 'keep' | 'run' | 'release'
export type Change = { leaf: Leaf; owner: Owner; demand: Demand; revision: number; paused?: boolean }
export type Actual = 'absent' | 'running' | 'stopped'
export type Status = 'satisfied' | 'idle' | 'cleanup-candidate' | 'external-start' | 'external-stop' | 'removed' | 'source-changed' | 'conflict' | 'unverified' | 'install' | 'start' | 'stop'
export interface Item {
  leaf: Leaf
  packageName: string
  requests: Partial<Record<Owner, 'run' | 'keep'>>
  revisions: Partial<Record<Owner, number>>
  paused?: boolean
  needsVoiceInput?: true
  actual: Actual
  status: Status
}
export type Direction = 'upgrade' | 'downgrade' | 'reinstall'
export type SkipReason = 'current' | 'local' | 'unverified' | 'override' | 'busy' | 'incompatible' | 'lookup' | 'service' | 'unused'
export type VersionChange = { leaf: Leaf; from: string; to: string; kind: Direction; missing?: true }
export type VersionRow = VersionChange | { leaf: Leaf; from?: string; kind: 'skip'; reason: SkipReason }
export interface VersionReview { token: string; rows: VersionRow[]; id?: string }
export type CleanupReason = 'ready' | 'requested' | 'running' | 'busy' | 'changed' | 'unverified'
export interface CleanupRow {
  leaf: Leaf
  reason: CleanupReason
  source?: 'registry' | 'local' | 'other'
  version?: string
}
export interface CleanupReview { token: string; rows: CleanupRow[]; id?: string }
export type Operation = 'install' | 'start' | 'stop' | 'align' | 'remove'
export interface BatchStep {
  leaf: Leaf
  version?: Omit<VersionChange, 'leaf'>
  cleanup?: true
  state: Operation | 'pending' | 'done' | 'failed' | 'restart-required' | 'blocked'
}
export interface Batch {
  id: string
  state: 'running' | 'cancelling' | 'cancelled' | 'interrupted' | 'failed' | 'restart-required' | 'completed'
  steps: BatchStep[]
  error?: Failure
}
export interface Snapshot { items: Item[]; batches?: Batch[] }
export type Failure = 'invalid' | 'stale' | 'confirmation' | 'failed' | 'restart-required' | 'unverified' | 'conflict' | 'read-only' | 'voiceRequired'
export interface Result extends Snapshot {
  review?: VersionReview
  cleanup?: CleanupReview
  error?: Failure
  undo?: Change[]
  installs?: string[]
}
export type Command = { action: 'preview' | 'apply'; changes: Change[]; installs?: string[]; stops?: Leaf[] }
  | { action: 'versions'; id?: string }
  | { action: 'align'; token: string }
  | { action: 'cleanup'; id?: string }
  | { action: 'remove'; token: string; leaves: Leaf[] }
  | { action: 'retry'; leaf: Leaf; installs?: string[] }
  | { action: 'cancel'; id: string }
  | { action: 'resume'; id: string; installs: string[]; stops: Leaf[] }

// A topic switch affects its own requests, even when a scenario already runs the same member.
export function topicSelection(items: readonly Item[], owner: TopicOwner): { checked: boolean; changes: Change[] } {
  const members = groups[owner].map(leaf => items.find(item => item.leaf === leaf))
  const checked = members.some(item => item?.requests[owner] === 'run')
  const resuming = members.some(item => item?.paused)
  const initial: readonly Leaf[] = defaults[owner]
  const changes: Change[] = []
  for (const item of members) {
    if (!item) return { checked, changes: [] }
    const selected = checked ? item.requests[owner] === 'run' : resuming ? item.paused : initial.includes(item.leaf)
    if (selected) changes.push({ leaf: item.leaf, owner, revision: item.revisions[owner] ?? 0,
      demand: checked ? 'release' : 'run', ...(checked && { paused: true }) })
  }
  return { checked, changes }
}
