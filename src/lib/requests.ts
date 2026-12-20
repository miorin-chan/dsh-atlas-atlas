import type { Topic } from './atlas.js'

export const ROUTE = '/api/dsh-atlas-requests'
export const groups = {
  'topic:runtime': ['acp', 'byo'],
  'scenario:focus': ['collapsed', 'quick', 'history', 'counts'],
  'scenario:background': ['jobs', 'counts'],
} as const satisfies Partial<Record<`topic:${Topic}` | `scenario:${string}`, readonly Leaf[]>>
export const catalog = {
  acp: 'dsh-acp-agents', byo: 'dsh-byo-service-hosts', collapsed: 'dsh-subtle-sidebar',
  quick: 'dsh-workspace-switcher', history: 'dsh-session-title-history', counts: 'dsh-collapsed-sidebar-status',
  jobs: 'dsh-background-jobs-sidebar',
} as const
export type Leaf = keyof typeof catalog
export type Owner = 'user' | keyof typeof groups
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
