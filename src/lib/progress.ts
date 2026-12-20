import { randomUUID } from 'node:crypto'
import type { Installed, Inventory, Ledger } from './controller.js'
import type { Batch, BatchStep, Leaf, Operation, Status } from './requests.js'
import { validChange } from './alignment.js'
import type { Phase } from './versions.js'

// Keep the write in flight separate from its display state. A restart may be required
// after either installing the disabled dependency or changing its selection.
export interface Journal extends Batch {
  write?: { leaf: Leaf; action: Operation; source?: string; phase?: Phase }
  restartFrom?: string
}
export interface Saved { leaves: Ledger; batches: Journal[] }
export const validId = (id: unknown): id is string => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id)
export function operation(status: Status | BatchStep['state']): status is Exclude<Operation, 'align' | 'remove'> {
  return status === 'install' || status === 'start' || status === 'stop'
}

export function validBatches(value: unknown, ledger: Ledger): value is Journal[] {
  const seen = new Set<Leaf>()
  const ids = new Set<string>()
  return Array.isArray(value) && value.every((batch: Journal) => {
    if (!validId(batch?.id) || ids.has(batch.id) || !Array.isArray(batch.steps) || !batch.steps.length
      || !['running', 'cancelling', 'cancelled', 'interrupted', 'failed', 'restart-required'].includes(batch.state)) return false
    ids.add(batch.id)
    if (batch.error !== undefined && !['failed', 'restart-required', 'conflict', 'unverified', 'read-only', 'voiceRequired'].includes(batch.error)) return false
    if ((batch.state === 'restart-required') !== (batch.error === 'restart-required')) return false
    if (batch.state === 'restart-required' ? typeof batch.restartFrom !== 'string' || !batch.restartFrom : batch.restartFrom !== undefined) return false
    const write = batch.write
    const versions = batch.steps[0]?.version !== undefined
    const cleanup = batch.steps[0]?.cleanup === true
    if (cleanup && versions) return false
    if (write !== undefined && (!(cleanup ? write?.action === 'remove' && write.phase === undefined && !!write.source
      && write.source === ledger[write.leaf]?.observed?.source
      : versions ? write?.action === 'align' && !!write.source && ['remove', 'install', 'restore'].includes(write.phase!)
      : operation(write?.action) && write.phase === undefined) || !batch.steps.some(s => s?.leaf === write.leaf &&
      (s.state === write.action || s.state === 'failed' || s.state === 'restart-required'))
      || (write.source !== undefined && (typeof write.source !== 'string' || !write.source)))) return false
    return batch.steps.every(step => {
      if (typeof step?.leaf !== 'string' || !Object.hasOwn(ledger, step.leaf) || seen.has(step.leaf)) return false
      seen.add(step.leaf)
      if (step.cleanup !== (cleanup ? true : undefined)) return false
      if (cleanup) {
        const { observed, requests, revisions } = ledger[step.leaf]!
        if (Object.keys(requests).length || !Object.keys(revisions).length) return false
        if (step.state === 'done' ? observed !== null : !observed || observed.active || observed.rowDisabled || observed.incompatible) return false
      }
      if (versions ? !validChange(step.version) || Object.keys(step.version!).some(key => !['kind', 'from', 'to', 'missing'].includes(key))
        : step.version !== undefined) return false
      if (versions && step.state !== 'done') {
        const before = ledger[step.leaf]?.observed
        if (!before?.registry || before.version !== step.version!.from || before.rowDisabled) return false
      }
      if (operation(step.state) || step.state === 'align' || step.state === 'remove') return write?.leaf === step.leaf && write.action === step.state
      return ['pending', 'done', 'failed', 'restart-required', 'blocked'].includes(step.state)
    })
  })
}

export function visible({ id, state, steps, error }: Journal): Batch {
  return { id, state, steps: structuredClone(steps), ...(error && { error }) }
}

export function verified(actual: Inventory, write: NonNullable<Journal['write']>) {
  return actual && typeof actual === 'object' && !actual.rowDisabled && !actual.incompatible && actual.active === (write.action === 'start')
    && (!write.source || write.source === actual.source) ? actual : undefined
}

export function aligned(actual: Inventory, before: Installed | null, source: string, version: string) {
  return actual && typeof actual === 'object' && actual.registry && !actual.incompatible && actual.source === source && actual.version === version
    && !actual.rowDisabled && before?.active === actual.active ? actual : undefined
}

// Only the same provider and the expected switch can close the gap between a successful
// native write and a lost checkpoint. Unknown providers stay under native control.
export function recover(saved: Saved, inventory: Record<Leaf, Inventory>, boot: string,
  status: (leaf: Leaf) => Status) {
  for (const batch of saved.batches) {
    if (batch.restartFrom === boot) continue
    const { write } = batch
    if (write?.action === 'remove') {
      // An absent package closes only the matching write, never an unrelated native removal.
      const record = saved.leaves[write.leaf]!
      if (inventory[write.leaf] === null && record.observed?.source === write.source) {
        record.observed = null
        batch.steps.find(s => s.leaf === write.leaf)!.state = 'done'
      }
      delete batch.write
    } else if (write?.action === 'align') {
      const step = batch.steps.find(s => s.leaf === write.leaf)!
      const record = saved.leaves[write.leaf]!
      const current = inventory[write.leaf]
      const version = step.version!
      const after = aligned(current, record.observed, write.source!, write.phase === 'restore' ? version.from : version.to)
      if (after) {
        record.observed = after
        if (version.kind !== 'reinstall') delete version.missing
        if (write.phase !== 'restore') step.state = 'done'
      } else if (current === null) version.missing = true
      delete batch.write
    } else if (write) {
      const record = saved.leaves[write.leaf]!
      const actual = verified(inventory[write.leaf], write)
      if (actual && write.source && (write.action === 'install' ? !record.observed : record.observed?.source === write.source)) {
        record.observed = actual
      }
      delete batch.write
    }
    if (batch.state === 'running' || batch.state === 'cancelling' || batch.state === 'restart-required') {
      batch.state = batch.state === 'cancelling' ? 'cancelled' : 'interrupted'
      delete batch.restartFrom
      delete batch.error
    }
    for (const step of batch.steps) {
      if (step.state === 'done') continue
      const current = status(step.leaf)
      if (step.cleanup) {
        const actual = inventory[step.leaf]
        const eligible = current === 'cleanup-candidate' && actual && typeof actual === 'object' && actual.removal
        step.state = !eligible ? 'blocked' : step.state === 'failed' ? 'failed' : 'pending'
        continue
      }
      if (step.version) {
        const actual = inventory[step.leaf]
        const available = current === 'satisfied' || (current === 'unverified' && actual && typeof actual === 'object' && actual.incompatible)
          || (step.version.missing && actual === null)
        step.state = !available ? 'blocked' : step.state === 'failed' ? 'failed' : 'pending'
        continue
      }
      if (operation(current)) step.state = step.state === 'failed' ? 'failed' : 'pending'
      else step.state = ['satisfied', 'cleanup-candidate', 'idle'].includes(current) ? 'done' : 'blocked'
    }
  }
  saved.batches = saved.batches.filter(batch => batch.steps.some(s => s.state !== 'done'))
}

// A later edit owns the affected leaves. Rotate the old id even on an ABA edit,
// so a stale confirmation cannot apply to a different set of pending operations.
export function startBatch(saved: Saved, touched: Set<Leaf>, work: Leaf[], resumed?: Journal) {
  const steps: BatchStep[] = resumed?.steps ?? work.map(leaf => ({ leaf, state: 'pending' }))
  saved.batches = saved.batches.filter(batch => {
    if (batch === resumed) return false
    if (!batch.steps.some(s => touched.has(s.leaf))) return true
    batch.steps = batch.steps.filter(s => !touched.has(s.leaf))
    batch.id = randomUUID()
    if (!batch.steps.some(s => s.state === 'failed')) {
      delete batch.error
      if (batch.state === 'failed') batch.state = 'interrupted'
    }
    return batch.steps.some(s => s.state !== 'done')
  })
  if (!steps.length) return
  for (const step of steps) if (step.state === 'failed') step.state = 'pending'
  const batch: Journal = { id: randomUUID(), state: 'running', steps }
  saved.batches.unshift(batch)
  return batch
}
