import { useEffect, useRef, useState } from 'react'
import { ROUTE, catalog, type Change, type Command, type Failure, type Item, type Leaf, type Result } from '../lib/requests.js'

type Confirmation = Extract<Command, { action: 'retry' }> & { installs: string[] }
  | { action: 'apply'; changes: Change[]; installs: string[]; stops: Leaf[] }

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
  if (result?.error) return result
  if (!response.ok || !Array.isArray(result?.items) || !result.items.every(isKnownItem)
      || (result.installs !== undefined && (!Array.isArray(result.installs) || !result.installs.every(name =>
        command?.action === 'preview' && result.items.some(item => item.packageName === name && item.status === 'install'
          && command.changes.some(change => change.leaf === item.leaf)))))) {
    throw new Error('Invalid Atlas response')
  }
  return result
}

/** Keep reads local to a mounted panel. Never let a late poll replace the result of a command. */
export function useRequests(readable: boolean, writable: boolean, canInstall: boolean) {
  const [items, setItems] = useState<Item[]>()
  const [readFailed, setReadFailed] = useState<Failure>()
  const [error, report] = useState<Failure>()
  const [busy, setBusy] = useState(false)
  const [confirmation, review] = useState<Confirmation>()
  const [revision, reload] = useState(0)
  const operation = useRef<AbortController | null>(null)
  const read = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!readable || busy) return
    const controller = new AbortController()
    read.current = controller
    const { signal } = controller
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      try {
        const result = await send(signal)
        if (signal.aborted) return
        setItems(result.error ? undefined : result.items)
        setReadFailed(result.error)
      } catch {
        if (!signal.aborted) { setItems(undefined); setReadFailed('failed') }
      }
      if (!signal.aborted) timer = setTimeout(poll, 1600)
    }
    void poll()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [readable, busy, revision])

  useEffect(() => () => { operation.current?.abort() }, [])

  async function submit(intent: Change[] | Confirmation) {
    if (!readable || !writable || operation.current) return
    const controller = new AbortController()
    const { signal } = controller
    operation.current = controller
    read.current?.abort()
    setBusy(true)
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
      const result = await send(signal, command)
      if (signal.aborted) return
      if (result.error) report(result.error)
      else setItems(result.items)
    } catch {
      if (!signal.aborted) report('failed')
    } finally {
      operation.current = null
      if (!signal.aborted) { setBusy(false); reload(value => value + 1) }
    }
  }

  function retry(item: Item) {
    const command = { action: 'retry' as const, leaf: item.leaf, installs: item.actual === 'absent' ? [item.packageName] : [] }
    if (command.installs.length) review(command)
    else void submit(command)
  }
  return {
    items, busy, error, readFailed, confirmation, submit, retry,
    cancel: () => review(undefined),
    refresh: () => { report(undefined); reload(value => value + 1) },
  }
}
