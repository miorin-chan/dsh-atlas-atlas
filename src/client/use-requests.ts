import { useEffect, useRef, useState } from 'react'
import {
  ATLAS_REQUEST_PROTOCOL, ROUTE, catalog, hasRequestProtocol,
  type Batch, type Change, type CleanupReview, type Command, type Failure, type Item, type Leaf,
  type Result, type Snapshot, type VersionReview,
} from '../lib/requests.js'
import { activeBatch, failureLabels, resumePlan, reviewableBatch, validBatches, validCleanup, validReview, type Resume } from './batches.js'

type Confirmation = Extract<Command, { action: 'retry' }> & { installs: string[] }
  | { action: 'apply'; changes: Change[]; installs: string[]; stops: Leaf[] }
  | Resume

type ReviewCommand = Extract<Command, { action: 'versions' | 'align' | 'cleanup' | 'remove' }>
type Preview = ({ action: 'versions' } & VersionReview | { action: 'cleanup' } & CleanupReview) & { items: Item[] }

function sameEntries(before: Record<string, unknown>, now: Record<string, unknown>) {
  return Object.keys(before).length === Object.keys(now).length && Object.entries(before).every(([key, value]) => now[key] === value)
}

function changed(preview: Preview, items: Item[], batches: Batch[]) {
  const batch = preview.id && batches.find(batch => batch.id === preview.id)
  if (preview.id && (!batch || !reviewableBatch(batch, preview.action))) return true
  return preview.rows.some(row => {
    if (batch && !batch.steps.some(step => step.leaf === row.leaf && step.state !== 'done')) return true
    if ('reason' in row && row.reason !== 'ready') return false
    if (preview.action === 'cleanup' && batches.some(other => other.id !== preview.id && other.state !== 'completed'
      && other.steps.some(step => step.leaf === row.leaf))) return true
    const before = preview.items.find(item => item.leaf === row.leaf)
    const now = items.find(item => item.leaf === row.leaf)
    return !before || !now || before.actual !== now.actual || before.status !== now.status
      || !sameEntries(before.revisions, now.revisions) || !sameEntries(before.requests, now.requests)
  })
}

function isKnownItem(item: Item) {
  return item && Object.hasOwn(catalog, item.leaf) && item.packageName === `@miorin/${catalog[item.leaf]}`
    && item.requests && item.revisions && ['absent', 'running', 'stopped'].includes(item.actual)
}

async function send(signal: AbortSignal, command?: Command): Promise<Result> {
  const bridge = (globalThis as { __DSH_TRANSPORT__?: Partial<Pick<typeof globalThis, 'fetch'>> }).__DSH_TRANSPORT__
  const transport = bridge?.fetch?.bind(bridge) ?? globalThis.fetch.bind(globalThis)
  const response = await transport(ROUTE, command ? {
    signal, method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...command, protocol: ATLAS_REQUEST_PROTOCOL }),
  } : { signal, method: 'GET', cache: 'no-store' })
  const result = await response.json() as Result
  if (!hasRequestProtocol(result) || (result.error ? !Object.hasOwn(failureLabels, result.error) : !response.ok)
      || !Array.isArray(result.items) || !result.items.every(isKnownItem)
      || (command?.action === 'versions' && !result.error ? !validReview(result.review, result.items, command.id) : result.review !== undefined)
      || (command?.action === 'cleanup' && !result.error ? !validCleanup(result.cleanup, result.items, command.id) : result.cleanup !== undefined)
      || (result.batches !== undefined && (command?.action === 'preview' || !validBatches(result.batches, result.items)))
      || (!result.error && result.installs !== undefined && (!Array.isArray(result.installs) || !result.installs.every(name =>
        command?.action === 'preview' && result.items.some(item => item.packageName === name && item.status === 'install'
          && command.changes.some(change => change.leaf === item.leaf)))))) {
    throw new Error('Invalid Atlas response')
  }
  return result
}

/** Keep reads local to a mounted panel. Never let a late poll replace the result of a command. */
export function useRequests(readable: boolean, writable: boolean, canInstall: boolean, canRemove: boolean, canUpdate: boolean) {
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const { items, batches = [] } = snapshot ?? {}
  const [readFailed, setReadFailed] = useState<Failure>()
  const [error, report] = useState<Failure>()
  const [saving, setSaving] = useState(false)
  const [checking, setChecking] = useState<Preview['action']>()
  const [preview, setPreview] = useState<Preview>()
  const versions = preview?.action === 'versions' ? preview : undefined
  const cleanup = preview?.action === 'cleanup' ? preview : undefined
  const canCleanup = readable && writable && canRemove
  const canAlign = canCleanup && canInstall && canUpdate
  const stale = !!preview && (!items || changed(preview, items, batches))
  const [stopping, setStopping] = useState(false)
  const busy = saving || stopping || batches.some(activeBatch)
  const [confirmation, review] = useState<Confirmation>()
  const [revision, reload] = useState(0)
  const operation = useRef<AbortController | null>(null)
  const cancellation = useRef<AbortController | null>(null)
  const read = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!readable) {
      setSnapshot(undefined)
      setSaving(false)
      setChecking(undefined)
      setPreview(undefined)
      setStopping(false)
      review(undefined)
      return
    }
    const controller = new AbortController()
    read.current = controller
    const { signal } = controller
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      let fast = saving
      try {
        const result = await send(signal)
        if (signal.aborted) return
        if (!result.error) {
          setSnapshot(result)
          fast ||= !!result.batches?.some(activeBatch)
        }
        setReadFailed(result.error)
      } catch {
        if (!signal.aborted) setReadFailed('failed')
      }
      if (!signal.aborted) timer = setTimeout(poll, fast ? 350 : 1600)
    }
    void poll()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [readable, saving, revision])

  useEffect(() => () => { operation.current?.abort(); cancellation.current?.abort() }, [readable])

  function refresh() {
    read.current?.abort()
    reload(value => value + 1)
  }

  // The original POST waits for the driver. Cancellation must use a separate request, even in the initiating window.
  async function stop(id: string) {
    if (!writable || readFailed || cancellation.current || !batches.some(batch => batch.id === id && batch.state === 'running'
      && (!batch.steps[0].cleanup || canCleanup))) return
    const controller = new AbortController()
    cancellation.current = controller
    const { signal } = controller
    setStopping(true)
    report(undefined)
    try {
      const result = await send(signal, { action: 'cancel', id })
      if (signal.aborted) return
      if (result.error) report(result.error)
      else setSnapshot(current => current?.batches?.some(batch => batch.id === id && batch.state === 'running') ? result : current)
    } catch {
      if (!signal.aborted) report('failed')
    } finally {
      cancellation.current = null
      if (!signal.aborted) { setStopping(false); refresh() }
    }
  }

  async function submit(intent: Change[] | Confirmation | ReviewCommand) {
    if (!readable || !writable || busy || readFailed || operation.current) return
    const checkingPlan = !Array.isArray(intent) && (intent.action === 'versions' || intent.action === 'cleanup')
    if (checkingPlan) {
      if (preview || confirmation || !(intent.action === 'versions' ? canAlign : canCleanup)
        || (intent.id && !batches.some(batch => batch.id === intent.id && reviewableBatch(batch, intent.action)))) return
    } else if (!Array.isArray(intent) && intent.action === 'align') {
      if (!canAlign || stale || !versions || intent.token !== versions.token || !versions.rows.some(row => row.kind !== 'skip')) return
    } else if (!Array.isArray(intent) && intent.action === 'remove') {
      if (!canCleanup || stale || !cleanup || intent.token !== cleanup.token || !intent.leaves.length
        || new Set(intent.leaves).size !== intent.leaves.length
        || intent.leaves.some(leaf => !cleanup.rows.some(row => row.reason === 'ready' && row.leaf === leaf))) return
    } else if (preview) return
    const controller = new AbortController()
    const { signal } = controller
    operation.current = controller
    read.current?.abort()
    setSaving(true)
    setChecking(checkingPlan ? intent.action : undefined)
    setPreview(undefined)
    report(undefined)
    review(undefined)
    try {
      let command: Confirmation | ReviewCommand
      if (!Array.isArray(intent)) {
        command = intent
      } else {
        const changes = intent
        const preview = await send(signal, { action: 'preview', changes })
        if (signal.aborted) return
        if (preview.error) return report(preview.error)
        const stops = preview.items.filter(item => item.status === 'stop' && changes.some(c => c.leaf === item.leaf))
          .map(item => item.leaf)
        command = { action: 'apply', changes, installs: preview.installs ?? [], stops }
        if (command.installs.length) return canInstall ? review(command) : report('read-only')
      }
      if ('installs' in command && command.installs.length && !canInstall) return report('read-only')
      if (command.action === 'resume') {
        const approved = command
        const batch = batches.find(batch => batch.id === approved.id)
        const plan = batch && items && resumePlan(batch, items)
        if (!plan) return report('stale')
        if (plan.needsVoice) return report('voiceRequired')
        if (plan.command.installs.some(name => !approved.installs.includes(name))
          || plan.command.stops.some(leaf => !approved.stops.includes(leaf))) return report('confirmation')
        command = plan.command
      }
      const result = await send(signal, command)
      if (signal.aborted) return
      if (command.action === 'versions') {
        if (result.error || !result.review) return report(result.error ?? 'failed')
        // Keep sources tied to the preview, even while other windows change the live snapshot.
        return setPreview({ ...result.review, action: command.action, items: result.items })
      }
      if (command.action === 'cleanup') {
        if (result.error || !result.cleanup) return report(result.error ?? 'failed')
        const next: Preview = { ...result.cleanup, action: command.action, items: result.items }
        if (changed(next, result.items, result.batches ?? batches)) return report('stale')
        return setPreview(next)
      }
      if (result.error && !result.batches?.some(batch => batch.error === result.error)) report(result.error)
      else setSnapshot(result)
    } catch {
      if (!signal.aborted) report('failed')
    } finally {
      operation.current = null
      if (!signal.aborted) { setSaving(false); setChecking(undefined); refresh() }
    }
  }

  function confirmOrSubmit(command: Confirmation) {
    if (command.installs.length) review(command)
    else void submit(command)
  }
  return {
    items, batches, busy, saving, stopping, error, readFailed, confirmation, submit, stop,
    checking, versions, canAlign, cleanup, canCleanup, stale,
    checkCleanup: (id?: string) => void submit({ action: 'cleanup', id }),
    remove: (leaves: Leaf[]) => { if (cleanup) void submit({ action: 'remove', token: cleanup.token, leaves }) },
    checkVersions: (id?: string) => void submit({ action: 'versions', id }),
    align: () => { if (versions) void submit({ action: 'align', token: versions.token }) },
    closePreview: () => setPreview(undefined),
    retry: (item: Item) => confirmOrSubmit({ action: 'retry', leaf: item.leaf, installs: item.actual === 'absent' ? [item.packageName] : [] }),
    resume: (command: Resume) => confirmOrSubmit(command),
    cancel: () => review(undefined),
    refresh: () => { report(undefined); refresh() },
  }
}
