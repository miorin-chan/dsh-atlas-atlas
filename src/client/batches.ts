import { validChange, validVersion } from '../lib/alignment.js'
import type { Batch, BatchStep, CleanupReason, CleanupReview, CleanupRow, Command, Failure, Item, SkipReason, VersionReview } from '../lib/requests.js'
import type { AtlasLabelKey } from './labels.js'

export const batchLabels = {
  running: 'batchRunning', cancelling: 'batchCancelling', cancelled: 'batchCancelled', interrupted: 'batchInterrupted',
  failed: 'batchFailed', 'restart-required': 'batchRestart', completed: 'batchCompleted',
} as const satisfies Record<Batch['state'], AtlasLabelKey>

export const stepLabels = {
  pending: 'stepPending', install: 'stepInstall', start: 'stepStart', stop: 'stepStop', align: 'stepAlign', remove: 'stepRemove',
  done: 'stepDone', failed: 'stepFailed', 'restart-required': 'stepRestart', blocked: 'stepBlocked',
} as const satisfies Record<BatchStep['state'], AtlasLabelKey>

export function stepLabel(step: BatchStep, items: Item[]) {
  if (step.state === 'pending' && !step.version && !step.cleanup) {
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

export const skipLabels = {
  current: 'versionCurrent', local: 'versionLocal', unverified: 'unverified', override: 'versionOverride', busy: 'versionBusy',
  incompatible: 'versionIncompatible', lookup: 'versionLookup', service: 'versionService', unused: 'versionUnused',
} as const satisfies Record<SkipReason, AtlasLabelKey>

export const cleanupLabels = {
  ready: 'cleanupReady', requested: 'cleanupRequested', running: 'running', busy: 'versionBusy',
  changed: 'cleanupChanged', unverified: 'unverified',
} as const satisfies Record<CleanupReason, AtlasLabelKey>

export const sourceLabels = {
  registry: 'cleanupRegistry', local: 'cleanupLocal', other: 'cleanupOther',
} as const satisfies Record<NonNullable<CleanupRow['source']>, AtlasLabelKey>

export function validCleanup(review: CleanupReview | undefined, items: Item[], id?: string) {
  return review && typeof review.token === 'string' && review.token.trim() && review.id === id && Array.isArray(review.rows)
    && review.rows.every(row => {
      if (!row || typeof row.reason !== 'string' || !Object.hasOwn(cleanupLabels, row.reason)
        || (row.source !== undefined && (typeof row.source !== 'string' || !Object.hasOwn(sourceLabels, row.source)))
        || (row.version !== undefined && !validVersion(row.version))) return false
      const item = items.find(i => i.leaf === row.leaf)
      return item && (row.reason !== 'ready' || (!!row.source && !!row.version && item.status === 'cleanup-candidate'
        && item.actual === 'stopped' && !Object.keys(item.requests).length && Object.keys(item.revisions).length > 0))
    }) && new Set(review.rows.map(row => row.leaf)).size === review.rows.length
}

export function validReview(review: VersionReview | undefined, items: Item[], id?: string) {
  return review && typeof review.token === 'string' && review.token.trim() && review.id === id && Array.isArray(review.rows)
    && review.rows.every(row => row && items.some(item => item.leaf === row.leaf)
      && (row.kind === 'skip' ? typeof row.reason === 'string' && Object.hasOwn(skipLabels, row.reason)
        && (row.from === undefined || validVersion(row.from)) : validChange(row) && (!row.missing || !!id)))
    && new Set(review.rows.map(row => row.leaf)).size === review.rows.length
}

export function versionBatch(batch: Batch) {
  return batch.steps.every(step => !!step.version)
}

export function cleanupBatch(batch: Batch) {
  return batch.steps.every(step => step.cleanup === true)
}

export function reviewableBatch(batch: Batch, action: 'versions' | 'cleanup') {
  return (action === 'versions' ? versionBatch(batch) : cleanupBatch(batch))
    && (batch.state === 'cancelled' || batch.state === 'interrupted' || batch.state === 'failed')
    && batch.steps.some(step => step.state !== 'done')
}

function consistentSteps(batch: Batch) {
  const { steps } = batch
  if (cleanupBatch(batch)) return steps.every(step => step.version === undefined && !['install', 'start', 'stop', 'align'].includes(step.state))
  if (steps.some(step => step.cleanup !== undefined || step.state === 'remove')) return false
  if (versionBatch(batch)) return steps.every(step => validChange(step.version) && !['install', 'start', 'stop'].includes(step.state))
  return steps.every(step => step.version === undefined && step.state !== 'align')
}

export function validBatches(batches: Batch[], items: Item[]) {
  return Array.isArray(batches) && batches.every(batch => batch && typeof batch.id === 'string' && batch.id
    && (batch.error === undefined || Object.hasOwn(failureLabels, batch.error))
    && Object.hasOwn(batchLabels, batch.state) && Array.isArray(batch.steps) && batch.steps.length
    && batch.steps.every(step => step && Object.hasOwn(stepLabels, step.state) && items.some(item => item.leaf === step.leaf))
    && consistentSteps(batch)
    && new Set(batch.steps.map(step => step.leaf)).size === batch.steps.length)
    && new Set(batches.map(batch => batch.id)).size === batches.length
}

export function activeBatch(batch: Batch) {
  return batch.state === 'running' || batch.state === 'cancelling'
}

export type Resume = Extract<Command, { action: 'resume' }>

/** Recover only the remaining work that the latest snapshot still calls for. */
export function resumePlan(batch: Batch, items: Item[]) {
  if (versionBatch(batch) || cleanupBatch(batch)) return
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
