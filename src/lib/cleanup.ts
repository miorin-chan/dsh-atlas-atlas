import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { validVersion } from './alignment.js'
import type { Installed, Inventory } from './controller.js'
import type { Saved } from './progress.js'
import type { BatchStep, CleanupReview, CleanupRow, Item, Leaf } from './requests.js'

// No revision means the native manager has unfinished work on the dependency.
export type NativeRevision = (leaf: Leaf) => number | undefined
export interface Removal {
  before: Installed
  revisions: Item['revisions']
  native: number
}
export interface CleanupApproval { id?: string; work: Map<Leaf, Removal> }

function remaining(saved: Saved, id?: string) {
  if (!id) return
  const batch = saved.batches.find(row => row.id === id)
  if (!batch?.steps[0].cleanup) throw new Error('stale')
  if (batch.state === 'restart-required') throw new Error('restart-required')
  return batch
}

// Only expose a source category. The original spec can include a local path or credentials.
export function reviewCleanup(saved: Saved, inventory: Record<Leaf, Inventory>, items: Item[], native: NativeRevision, id?: string) {
  const resume = remaining(saved, id)
  const work = new Map<Leaf, Removal>()
  const rows: CleanupRow[] = []
  for (const item of items) {
    const { leaf, status, requests, revisions } = item
    const actual = inventory[leaf]
    if (resume ? !resume.steps.some(s => s.leaf === leaf && s.state !== 'done') : actual === null) continue
    const row: CleanupRow = { leaf, reason: 'unverified' }
    rows.push(row)
    const before = saved.leaves[leaf]?.observed
    const stamp = native(leaf)
    if (actual && typeof actual === 'object') {
      if (actual.removal) row.source = actual.removal
      if (validVersion(actual.version)) row.version = actual.version
    }
    if (stamp === undefined || saved.batches.some(b => b !== resume && b.steps.some(s => s.leaf === leaf))) {
      row.reason = 'busy'
    } else if (Object.keys(requests).length) row.reason = 'requested'
    else if (actual && typeof actual === 'object' && actual.active) row.reason = 'running'
    else if (status === 'source-changed' || status === 'external-stop' || status === 'removed') row.reason = 'changed'
    else if (status === 'cleanup-candidate' && row.version && row.source && Object.keys(revisions).length
      && actual && typeof actual === 'object' && !actual.rowDisabled && !actual.incompatible && before?.source === actual.source
      && !before.active && !before.rowDisabled && !before.incompatible && before.version === actual.version) {
      row.reason = 'ready'
      work.set(leaf, { before: actual, revisions, native: stamp })
    }
  }
  const cleanup: CleanupReview = { token: randomUUID(), rows, ...(id && { id }) }
  return { cleanup, approval: { id, work } }
}

export function confirmCleanup(approval: CleanupApproval, selected: Leaf[], saved: Saved,
  inventory: Record<Leaf, Inventory>, items: Item[], native: NativeRevision) {
  const { id, work } = approval
  const current = reviewCleanup(saved, inventory, items, native, id).approval.work
  // Reject the whole selection before starting, even if only its last member changed.
  for (const leaf of selected) {
    if (!work.has(leaf)) throw new Error('confirmation')
    if (!isDeepStrictEqual(work.get(leaf), current.get(leaf))) throw new Error('stale')
  }
  const steps: BatchStep[] = []
  const resume = remaining(saved, id)
  if (resume) {
    for (const step of resume.steps) {
      if (step.state === 'done') steps.push(step)
      else if (selected.includes(step.leaf)) steps.push({ leaf: step.leaf, state: 'pending', cleanup: true })
    }
  } else {
    for (const leaf of work.keys()) if (selected.includes(leaf)) steps.push({ leaf, state: 'pending', cleanup: true })
  }
  return steps
}
