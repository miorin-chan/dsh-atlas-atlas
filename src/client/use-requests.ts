import { useEffect, useRef, useState } from 'react'
import { ROUTE, catalog, type Change, type Command, type Failure, type Item, type Leaf, type Result, type Snapshot } from '../lib/requests.js'
import { activeBatch, failureLabels, resumePlan, validBatches, type Resume } from './batches.js'

type Confirmation = Extract<Command, { action: 'retry' }> & { installs: string[] }
  | { action: 'apply'; changes: Change[]; installs: string[]; stops: Leaf[] }
  | Resume

function isKnownItem(item: Item) {
  return item && Object.hasOwn(catalog, item.leaf) && item.packageName === `@miorin/${catalog[item.leaf]}`
    && item.requests && item.revisions && ['absent', 'running', 'stopped'].includes(item.actual)
}

async function send(signal: AbortSignal, command?: Command): Promise<Result> {
  const bridge = (globalThis as { __DSH_TRANSPORT__?: Partial<Pick<typeof globalThis, 'fetch'>> }).__DSH_TRANSPORT__
  const transport = bridge?.fetch?.bind(bridge) ?? globalThis.fetch.bind(globalThis)
  const response = await transport(ROUTE, command ? {
    signal, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(command),
  } : { signal, method: 'GET', cache: 'no-store' })
  const result = await response.json() as Result
  if ((result?.error ? !Object.hasOwn(failureLabels, result.error) : !response.ok)
      || !Array.isArray(result?.items) || !result.items.every(isKnownItem)
      || (result.batches !== undefined && (command?.action === 'preview' || !validBatches(result.batches, result.items)))
      || (!result.error && result.installs !== undefined && (!Array.isArray(result.installs) || !result.installs.every(name =>
        command?.action === 'preview' && result.items.some(item => item.packageName === name && item.status === 'install'
          && command.changes.some(change => change.leaf === item.leaf)))))) {
    throw new Error('Invalid Atlas response')
  }
  return result
}

/** Keep reads local to a mounted panel. Never let a late poll replace the result of a command. */
export function useRequests(readable: boolean, writable: boolean, canInstall: boolean) {
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const { items, batches = [] } = snapshot ?? {}
  const [readFailed, setReadFailed] = useState<Failure>()
  const [error, report] = useState<Failure>()
  const [saving, setSaving] = useState(false)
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
    if (!writable || cancellation.current || !batches.some(batch => batch.id === id && batch.state === 'running')) return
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

  async function submit(intent: Change[] | Confirmation) {
    if (!readable || !writable || busy || readFailed || operation.current) return
    const controller = new AbortController()
    const { signal } = controller
    operation.current = controller
    read.current?.abort()
    setSaving(true)
    report(undefined)
    review(undefined)
    try {
      let command: Confirmation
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
      if (command.installs.length && !canInstall) return report('read-only')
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
      if (result.error && !result.batches?.some(batch => batch.error === result.error)) report(result.error)
      else setSnapshot(result)
    } catch {
      if (!signal.aborted) report('failed')
    } finally {
      operation.current = null
      if (!signal.aborted) { setSaving(false); refresh() }
    }
  }

  function confirmOrSubmit(command: Confirmation) {
    if (command.installs.length) review(command)
    else void submit(command)
  }
  return {
    items, batches, busy, saving, stopping, error, readFailed, confirmation, submit, stop,
    retry: (item: Item) => confirmOrSubmit({ action: 'retry', leaf: item.leaf, installs: item.actual === 'absent' ? [item.packageName] : [] }),
    resume: (command: Resume) => confirmOrSubmit(command),
    cancel: () => review(undefined),
    refresh: () => { report(undefined); refresh() },
  }
}
