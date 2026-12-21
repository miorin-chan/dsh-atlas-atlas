import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { compareSemver, validVersion } from './alignment.js'
import type { Driver, Installed, Inventory } from './controller.js'
import type { Journal, Saved } from './progress.js'
import type { BatchStep, Item, Leaf, SkipReason, VersionChange, VersionReview, VersionRow } from './requests.js'

export type Target = { version: string; registry: string }
export type Phase = 'remove' | 'install' | 'restore'
export interface Approved {
  change: VersionChange
  before: Installed
  target: Target
  revisions: Item['revisions']
}
export type Approval = { id?: string; work: Map<Leaf, Approved> }

function resumable(saved: Saved, id?: string) {
  if (!id) return
  const batch = saved.batches.find(b => b.id === id)
  if (!batch?.steps[0].version) throw new Error('stale')
  if (batch.state === 'restart-required') throw new Error('restart-required')
  return batch
}

// Re-read only installed catalog members. An in-flight replacement is the sole case
// in which an absent dependency can be offered, after an explicit recovery review.
function candidate(item: Item, actual: Inventory, saved: Saved, resume?: Journal) {
  const leaf = item.leaf
  const previous = resume?.steps.find(step => step.leaf === leaf)
  const missing = actual === null && previous?.version?.missing
  const before = missing ? saved.leaves[leaf]?.observed : actual
  const from = before && typeof before === 'object' && validVersion(before.version) ? before.version : undefined
  const skip = (reason: SkipReason) => ({ leaf, from, kind: 'skip' as const, reason })
  if (saved.batches.some(batch => batch !== resume && batch.steps.some(step => step.leaf === leaf))) return skip('busy')
  if (!before || typeof before === 'string' || !from) return skip('unverified')
  if (!before.registry) return skip('local')
  if (!Object.keys(item.requests).length) return skip('unused')
  const incompatible = before.incompatible && item.status === 'unverified'
  if ((!missing && !incompatible && item.status !== 'satisfied') || before.active !== Object.values(item.requests).includes('run')) return skip('override')
  // These providers own jobs, service processes or model sessions, with no stable idle check.
  if (before.active && ['acp', 'byo', 'qwen', 'localModels'].includes(leaf)) return skip('service')
  return { leaf, from, kind: 'candidate' as const, before, missing }
}

export async function reviewVersions(driver: Driver, saved: Saved, inventory: Record<Leaf, Inventory>, items: Item[], id?: string) {
  const resume = resumable(saved, id)
  const selected = items.filter(({ leaf }) => resume
    ? resume.steps.some(s => s.leaf === leaf && s.state !== 'done') : inventory[leaf] !== null)
  const work = new Map<Leaf, Approved>()
  const rows: VersionRow[] = []
  async function inspect(item: Item): Promise<VersionRow> {
    const entry = candidate(item, inventory[item.leaf], saved, resume)
    if (entry.kind === 'skip') return entry
    const { leaf, from, before, missing } = entry
    try {
      const target = await driver.resolve(leaf)
      if (!validVersion(target.version) || !target.registry) throw new Error('unverified')
      const comparison = compareSemver(target.version, from)
      if (comparison === 0 && !missing) return { leaf, from, kind: 'skip', reason: 'current' }
      const change: VersionChange = { leaf, from, to: target.version,
        kind: comparison === 0 ? 'reinstall' : comparison > 0 ? 'upgrade' : 'downgrade',
        ...(missing && { missing: true }) }
      work.set(leaf, { change, before, target, revisions: item.revisions })
      return change
    } catch (error) {
      return { leaf, from, kind: 'skip', reason: error instanceof Error && error.message === 'conflict' ? 'incompatible' : 'lookup' }
    }
  }
  // Keep catalog order even when different registries respond out of order.
  for (let i = 0; i < selected.length; i += 4) rows.push(...await Promise.all(selected.slice(i, i + 4).map(inspect)))
  const review: VersionReview = { token: randomUUID(), rows, ...(id && { id }) }
  const approved: Approval = { id, work: new Map(rows.flatMap(row => row.kind === 'skip' ? [] : [[row.leaf, work.get(row.leaf)!]])) }
  return { review, approved }
}

export function confirmVersions(approval: Approval, saved: Saved, inventory: Record<Leaf, Inventory>, items: Item[]) {
  const resume = resumable(saved, approval.id)
  const steps: BatchStep[] = []
  for (const [leaf, { before, revisions, change }] of approval.work) {
    const item = items.find(row => row.leaf === leaf)!
    const entry = candidate(item, inventory[leaf], saved, resume)
    if (entry.kind !== 'candidate' || !!entry.missing !== !!change.missing || !isDeepStrictEqual(before, entry.before)
      || !isDeepStrictEqual(revisions, item.revisions)) throw new Error('stale')
    const { leaf: _, ...version } = change
    steps.push({ leaf, version, state: 'pending' })
  }
  if (resume) {
    // Keep earlier completions visible. Skipped unfinished members retain their own checkpoint.
    for (const step of resume.steps) if (step.state === 'done') steps.push(step)
    steps.sort((a, b) => resume.steps.findIndex(s => s.leaf === a.leaf) - resume.steps.findIndex(s => s.leaf === b.leaf))
  }
  return steps
}
