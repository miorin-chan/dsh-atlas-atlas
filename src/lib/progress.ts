import { randomUUID } from 'node:crypto'
import type { Inventory, Ledger } from './controller.js'
import type { Batch, BatchStep, Leaf, Operation, Status } from './requests.js'

// Keep the write in flight separate from its display state. A restart may be required
// after either installing the disabled dependency or changing its selection.
export interface Journal extends Batch {
  write?: { leaf: Leaf; action: Operation; source?: string }
  restartFrom?: string
}
export interface Saved { leaves: Ledger; batches: Journal[] }
export const validId = (id: unknown): id is string => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id)
export function operation(status: Status | BatchStep['state']): status is Operation {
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
    if (write !== undefined && (!operation(write?.action) || !batch.steps.some(s => s?.leaf === write.leaf &&
      (s.state === write.action || s.state === 'failed' || s.state === 'restart-required'))
      || (write.source !== undefined && (typeof write.source !== 'string' || !write.source)))) return false
    return batch.steps.every(step => {
      if (typeof step?.leaf !== 'string' || !Object.hasOwn(ledger, step.leaf) || seen.has(step.leaf)) return false
      seen.add(step.leaf)
      if (operation(step.state)) return write?.leaf === step.leaf && write.action === step.state
      return ['pending', 'done', 'failed', 'restart-required', 'blocked'].includes(step.state)
    })
  })
}

export function visible({ id, state, steps, error }: Journal): Batch {
  return { id, state, steps: structuredClone(steps), ...(error && { error }) }
}

export function verified(actual: Inventory, write: NonNullable<Journal['write']>) {
  return actual && typeof actual === 'object' && !actual.rowDisabled && actual.active === (write.action === 'start')
    && (!write.source || write.source === actual.source) ? actual : undefined
}

// Only the same provider and the expected switch can close the gap between a successful
// native write and a lost checkpoint. Unknown providers stay under native control.
export function recover(saved: Saved, inventory: Record<Leaf, Inventory>, boot: string,
  status: (leaf: Leaf) => Status) {
  for (const batch of saved.batches) {
    if (batch.restartFrom === boot) continue
    const { write } = batch
    if (write) {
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
