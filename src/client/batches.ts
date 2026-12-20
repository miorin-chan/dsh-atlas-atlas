import type { Batch, BatchStep, Command, Failure, Item } from '../lib/requests.js'
import type { AtlasLabelKey } from './labels.js'

export const batchLabels = {
  running: 'batchRunning', cancelling: 'batchCancelling', cancelled: 'batchCancelled', interrupted: 'batchInterrupted',
  failed: 'batchFailed', 'restart-required': 'batchRestart', completed: 'batchCompleted',
} as const satisfies Record<Batch['state'], AtlasLabelKey>

export const stepLabels = {
  pending: 'stepPending', install: 'stepInstall', start: 'stepStart', stop: 'stepStop',
  done: 'stepDone', failed: 'stepFailed', 'restart-required': 'stepRestart', blocked: 'stepBlocked',
} as const satisfies Record<BatchStep['state'], AtlasLabelKey>

export function stepLabel(step: BatchStep, items: Item[]) {
  if (step.state === 'pending') {
    const status = items.find(item => item.leaf === step.leaf)?.status
    if (status === 'start') return 'pendingStart'
    if (status === 'stop') return 'pendingStop'
  }
  return stepLabels[step.state]
}

export const failureLabels = {
  invalid: 'failed', stale: 'stale', confirmation: 'confirmation', failed: 'failed', 'restart-required': 'restart',
  unverified: 'unverified', conflict: 'conflict', 'read-only': 'writeDenied', voiceRequired: 'voiceRequired',
} as const satisfies Record<Failure, AtlasLabelKey>

export function validBatches(batches: Batch[], items: Item[]) {
  return Array.isArray(batches) && batches.every(batch => batch && typeof batch.id === 'string' && batch.id
    && (batch.error === undefined || Object.hasOwn(failureLabels, batch.error))
    && Object.hasOwn(batchLabels, batch.state) && Array.isArray(batch.steps) && batch.steps.length
    && batch.steps.every(step => step && Object.hasOwn(stepLabels, step.state) && items.some(item => item.leaf === step.leaf))
    && new Set(batch.steps.map(step => step.leaf)).size === batch.steps.length)
    && new Set(batches.map(batch => batch.id)).size === batches.length
}

export function activeBatch(batch: Batch) {
  return batch.state === 'running' || batch.state === 'cancelling'
}

export type Resume = Extract<Command, { action: 'resume' }>

/** Recover only the remaining work that the latest snapshot still calls for. */
export function resumePlan(batch: Batch, items: Item[]) {
  if (batch.state !== 'interrupted' && batch.state !== 'cancelled' && batch.state !== 'failed') return
  const pending = batch.steps.filter(step => step.state !== 'done' && step.state !== 'blocked')
    .map(step => items.find(item => item.leaf === step.leaf))
    .filter((item): item is Item => item?.status === 'install' || item?.status === 'start' || item?.status === 'stop')
  if (!pending.length) return
  const command: Resume = {
    action: 'resume', id: batch.id,
    installs: pending.filter(item => item.status === 'install').map(item => item.packageName),
    stops: pending.filter(item => item.status === 'stop').map(item => item.leaf),
  }
  const needsVoice = pending.some(item => item.needsVoiceInput && item.status !== 'stop' && Object.values(item.requests).includes('run'))
  return { command, needsVoice }
}
