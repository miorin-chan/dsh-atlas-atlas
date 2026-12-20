import type { Topic } from './atlas.js'

export const ROUTE = '/api/dsh-atlas-requests'
const listDefaults = ['views', 'drafts', 'workspaceLabel', 'watched', 'activity', 'approvals', 'questions', 'jobs', 'counts'] as const
export const groups = {
  'topic:session': ['nextActions', 'caesura', 'agentPreset', 'modelPresets', 'sounds', 'unread', 'history', 'rewind',
    'mention', 'archive', 'translate', 'queue', 'autoPin', 'distill'],
  'topic:list': [...listDefaults, 'whale'],
  'topic:runtime': ['acp', 'byo'],
  'scenario:focus': ['collapsed', 'quick', 'history', 'counts'],
  'scenario:background': ['jobs', 'counts'],
} as const satisfies Partial<Record<`topic:${Topic}` | `scenario:${string}`, readonly Leaf[]>>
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
} as const
export type Leaf = keyof typeof catalog
export type Owner = 'user' | keyof typeof groups
export type TopicOwner = Extract<Owner, `topic:${Topic}`>
export const defaults: Record<TopicOwner, readonly Leaf[]> = {
  'topic:session': groups['topic:session'], 'topic:list': listDefaults, 'topic:runtime': [],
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
  actual: Actual
  status: Status
}
export interface Snapshot { items: Item[] }
export type Failure = 'invalid' | 'stale' | 'confirmation' | 'failed' | 'restart-required' | 'unverified' | 'conflict' | 'read-only'
export interface Result extends Snapshot {
  error?: Failure
  undo?: Change[]
  installs?: string[]
}
export type Command = { action: 'preview' | 'apply'; changes: Change[]; installs?: string[]; stops?: Leaf[] }
  | { action: 'retry'; leaf: Leaf; installs?: string[] }

// A topic switch affects its own requests, even when a scenario already runs the same member.
export function topicSelection(items: readonly Item[], owner: TopicOwner): { checked: boolean; changes: Change[] } {
  const members = groups[owner].map(leaf => items.find(item => item.leaf === leaf))
  const checked = members.some(item => item?.requests[owner] === 'run')
  const resuming = members.some(item => item?.paused)
  const changes: Change[] = []
  for (const item of members) {
    if (!item) return { checked, changes: [] }
    const selected = checked ? item.requests[owner] === 'run' : resuming ? item.paused : defaults[owner].includes(item.leaf)
    if (selected) changes.push({ leaf: item.leaf, owner, revision: item.revisions[owner] ?? 0,
      demand: checked ? 'release' : 'run', ...(checked && { paused: true }) })
  }
  return { checked, changes }
}
