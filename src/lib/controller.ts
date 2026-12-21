import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { confirmCleanup, reviewCleanup, type CleanupApproval, type NativeRevision, type Removal } from './cleanup.js'
import { aligned, operation, recover, startBatch, validBatches, validId, verified, visible, type Journal, type Saved } from './progress.js'
import { confirmVersions, reviewVersions, type Approval, type Approved, type Phase, type Target } from './versions.js'
import { catalog, groups, isTopic, type Change, type CleanupRow, type Command, type Failure, type Item, type Leaf, type Result, type Status } from './requests.js'

export type Installed = {
  source: string; active: boolean; rowDisabled: boolean; version?: string; registry?: boolean; incompatible?: true
  removal?: CleanupRow['source']
}
export type Inventory = Installed | null | 'conflict' | 'unverified'
export interface Driver {
  read(): Promise<Record<Leaf, Inventory>>
  remove(leaf: Leaf, before: Installed, authorize: () => void): Promise<void>
  install(leaf: Leaf, prepared?: (source: string) => void): Promise<void>
  select(leaf: Leaf, enabled: boolean): Promise<void>
  resolve(leaf: Leaf): Promise<Target>
  replace(leaf: Leaf, before: Installed, target: Target, prepared: (source: string, phase: Phase) => void,
    missing?: boolean): Promise<void>
}
interface RecordState extends Pick<Item, 'requests' | 'revisions' | 'paused'> {
  observed: Installed | null
}
export type Ledger = Partial<Record<Leaf, RecordState>>
export interface Store {
  read(): unknown
  save(data: Saved): void
}
const leaves = Object.keys(catalog) as Leaf[]
// Each leaf may be edited once per requester, including the independent user.
const maxChanges = Object.values(groups).reduce((count, members) => count + members.length, leaves.length)
const packageName = (leaf: Leaf) => `@miorin/${catalog[leaf]}`
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
function allowed(leaf: Leaf, owner: unknown, demand: unknown) {
  if (demand !== 'run' && demand !== 'release' && demand !== 'keep') return false
  return owner === 'user' || (demand !== 'keep' && typeof owner === 'string' && Object.hasOwn(groups, owner)
    && (groups[owner as keyof typeof groups] as readonly Leaf[]).includes(leaf))
}
function revision(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n < Number.MAX_SAFE_INTEGER
}
function validCommand(value: unknown): value is Command {
  if (!object(value)) return false
  if (value.action === 'cleanup' || value.action === 'versions') return (value.id === undefined || validId(value.id))
    && Object.keys(value).every(key => key === 'action' || key === 'id')
  if (value.action === 'remove') return validId(value.token) && Object.keys(value).length === 3
    && Array.isArray(value.leaves) && value.leaves.length > 0 && value.leaves.length <= leaves.length
    && value.leaves.every(leaf => leaves.includes(leaf)) && new Set(value.leaves).size === value.leaves.length
  if (value.action === 'align') return validId(value.token) && Object.keys(value).length === 2
  if (value.action === 'cancel') return validId(value.id) && Object.keys(value).every(key => key === 'action' || key === 'id')
  if (value.installs !== undefined && (!Array.isArray(value.installs) || value.installs.length > leaves.length
    || !value.installs.every(name => leaves.some(leaf => name === packageName(leaf))))) return false
  if (value.action === 'retry') return value.changes === undefined && leaves.includes(value.leaf as Leaf)
  if (value.stops !== undefined && (!Array.isArray(value.stops) || !value.stops.every(leaf => leaves.includes(leaf)))) return false
  if (value.action === 'resume') return validId(value.id) && Array.isArray(value.installs) && Array.isArray(value.stops)
    && Object.keys(value).every(key => ['action', 'id', 'installs', 'stops'].includes(key))
  if (value.action !== 'apply' && value.action !== 'preview') return false
  const seen = new Set<string>()
  return Array.isArray(value.changes) && value.changes.length <= maxChanges && value.changes.every(entry => {
    if (!object(entry) || !leaves.includes(entry.leaf as Leaf) || !revision(entry.revision)
      || !allowed(entry.leaf as Leaf, entry.owner, entry.demand)) return false
    if (entry.paused !== undefined && (entry.paused !== true || !isTopic(entry.owner) || entry.demand !== 'release'
      || entry.revision === 0)) return false
    const key = `${entry.leaf}/${entry.owner}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
function validRecord(leaf: Leaf, state: unknown): state is RecordState {
  if (!object(state)) return false
  const { requests, revisions, observed } = state
  return object(requests) && object(revisions)
    && (state.paused === undefined || (state.paused === true && Object.keys(revisions).some(owner => isTopic(owner) && !requests[owner])))
    && Object.entries(revisions).every(([owner, n]) => allowed(leaf, owner, 'release') && revision(n) && n > 0)
    && Object.entries(requests).every(([owner, v]) => Object.hasOwn(revisions, owner) && v !== 'release' && allowed(leaf, owner, v))
    && (observed === null || (object(observed) && typeof observed.source === 'string' && !!observed.source
      && (observed.registry === undefined || typeof observed.registry === 'boolean')
      && (observed.removal === undefined || observed.removal === 'registry' || observed.removal === 'local' || observed.removal === 'other')
      && (observed.incompatible === undefined || observed.incompatible === true)
      && (observed.version === undefined || typeof observed.version === 'string')
      && typeof observed.active === 'boolean' && typeof observed.rowDisabled === 'boolean'))
}
function readLedger(value: unknown): Saved {
  if (!object(value) || !object(value.leaves)
    || !Object.entries(value.leaves).every(([id, state]) => leaves.includes(id as Leaf) && validRecord(id as Leaf, state))
    || !validBatches(value.batches, value.leaves as Ledger)) {
    throw new Error('unverified')
  }
  return { leaves: value.leaves as Ledger, batches: value.batches }
}
function initial(actual: Inventory): RecordState {
  if (!actual || typeof actual === 'string') return { requests: {}, revisions: {}, observed: null }
  return { requests: { user: actual.active ? 'run' : 'keep' }, revisions: { user: 1 }, observed: actual }
}

// Compare the last verified provider and switch with DSH before every operation.
// An unmet request never authorizes replacing a native choice or a missing provider.
function plan({ requests, observed }: RecordState, actual: Inventory): Status {
  if (typeof actual === 'string') return actual
  if (!actual && observed) return 'removed'
  if (actual?.source !== observed?.source) return 'source-changed'
  const demands = Object.values(requests)
  if (!actual) return demands.length ? 'install' : 'idle'
  if (actual.rowDisabled) return 'external-stop'
  if (actual.active !== observed?.active) return actual.active ? 'external-start' : 'external-stop'
  if (actual.incompatible) return 'unverified'
  const wanted = demands.includes('run')
  if (wanted !== actual.active) return wanted ? 'start' : 'stop'
  return demands.length ? 'satisfied' : 'cleanup-candidate'
}
function describe(ledger: Ledger, inventory: Record<Leaf, Inventory>, voiceReady: boolean): Item[] {
  return leaves.map(leaf => {
    const actual = inventory[leaf]
    const state = ledger[leaf] ?? initial(actual)
    return { leaf, packageName: packageName(leaf), requests: state.requests, revisions: state.revisions, paused: state.paused,
      ...(leaf === 'qwen' && !voiceReady && { needsVoiceInput: true as const }),
      actual: !actual || typeof actual === 'string' ? 'absent' : actual.active && !actual.incompatible ? 'running' : 'stopped', status: plan(state, actual) }
  })
}

// Stage the entire batch in memory. A revision survives release, including an ABA edit.
function stage(ledger: Ledger, inventory: Record<Leaf, Inventory>, changes: Change[]) {
  const undo: Change[] = []
  for (const { leaf, owner, demand, revision, paused } of changes) {
    const state = ledger[leaf] ??= initial(inventory[leaf])
    if ((state.revisions[owner] ?? 0) !== revision) return undefined
    const before = state.requests[owner] ?? 'release'
    const wasPaused = isTopic(owner) && state.paused
    if (before === demand && Boolean(wasPaused) === Boolean(paused)) continue
    if (isTopic(owner)) state.paused = paused
    if (demand === 'release') delete state.requests[owner]
    else state.requests[owner] = demand
    state.revisions[owner] = revision + 1
    undo.push({ leaf, owner, demand: before, revision: revision + 1, ...(wasPaused ? { paused: true } : {}) })
  }
  return undo
}
function failure(error: unknown): Failure {
  const message = error instanceof Error ? error.message : ''
  switch (message) {
    case 'confirmation': case 'stale': case 'unverified': case 'conflict': case 'restart-required': case 'read-only': case 'voiceRequired': return message
    default: return 'failed'
  }
}

export function createController(store: Store, driver: Driver, voiceReady: () => boolean, boot: string = randomUUID(),
  native: NativeRevision = () => 0) {
  let disposed = false
  function checkActive() {
    if (disposed) throw new Error('read-only')
  }
  type Run = { saved: Saved; inventory: Record<Leaf, Inventory>; batch: Journal; approval?: Approval; checking?: Leaf; cleanup?: CleanupApproval }
  // Only the random approval id crosses the wire. Never store a registry URL in the profile.
  const approvals = new Map<string, Approval>()
  const cleanups = new Map<string, CleanupApproval>()
  let active: Run | undefined
  let tail = Promise.resolve()
  const readers = new Set<(result: Result) => void>()
  function resultOf({ leaves, batches }: Saved, inventory: Run['inventory']): Result {
    const items = describe(leaves, inventory, voiceReady())
    return { items, batches: batches.map(batch => {
      const result = visible(batch)
      // The registry recheck is visible as part of the step, but is not a native write checkpoint.
      if (active?.batch === batch && active.checking) {
        const step = result.steps.find(s => s.leaf === active?.checking)
        if (step?.state === 'pending') step.state = 'align'
      }
      return result
    }) }
  }
  function serial(work: () => Promise<Result>): Promise<Result> {
    const next = tail.then(() => { checkActive(); return work() }).catch(error => ({ error: failure(error), items: [] }))
    tail = next.then(() => {})
    return next
  }
  function load(inventory: Run['inventory']) {
    checkActive()
    const original = readLedger(store.read())
    const saved = structuredClone(original)
    recover(saved, inventory, boot, leaf => plan(saved.leaves[leaf]!, inventory[leaf]))
    return { saved, original }
  }
  async function snapshot(): Promise<Result> {
    const inventory = await driver.read()
    const { saved, original } = load(inventory)
    // Remember independent installations even if a native stop precedes the first Atlas edit.
    for (const leaf of leaves) {
      if (!saved.leaves[leaf] && inventory[leaf] && typeof inventory[leaf] === 'object') {
        saved.leaves[leaf] = initial(inventory[leaf])
      }
    }
    if (!isDeepStrictEqual(saved, original)) store.save(saved)
    return resultOf(saved, inventory)
  }
  // A read arriving during preflight must not wait behind the entire installation.
  function read(): Promise<Result> {
    if (active) return Promise.resolve(resultOf(active.saved, active.inventory))
    return new Promise(resolve => {
      readers.add(resolve)
      void serial(async () => readers.has(resolve) ? snapshot() : { items: [] }).then(result => {
        if (readers.delete(resolve)) resolve(result)
      })
    })
  }
  function cancel(id: string): Result {
    if (disposed || !active || active.batch.id !== id) return { error: 'stale', items: [] }
    if (active.cleanup) {
      try { verifyCleanupLedger(active.saved) } catch { return { error: 'unverified', items: [] } }
    }
    active.batch.state = 'cancelling'
    try { store.save(active.saved) } catch { return { error: 'failed', items: [] } }
    return resultOf(active.saved, active.inventory)
  }
  async function previewVersions(id?: string): Promise<Result> {
    const inventory = await driver.read()
    if (active) throw new Error('conflict')
    const { saved } = load(inventory)
    const result = resultOf(saved, inventory)
    const { review, approved } = await reviewVersions(driver, saved, inventory, result.items, id)
    checkActive()
    if (approved.work.size) {
      if (approvals.size >= 16) approvals.delete(approvals.keys().next().value!)
      approvals.set(review.token, approved)
    }
    return { ...result, review }
  }
  async function replace(job: Run, step: Journal['steps'][number], approved: Approved) {
    const { saved, batch } = job
    const { leaf, version } = step
    const { before, target } = approved
    const record = saved.leaves[leaf]!
    if (!version) throw new Error('unverified')
    const expected = version.missing ? null : before
    job.checking = leaf
    if (!isDeepStrictEqual((await driver.read())[leaf], expected)) throw new Error('unverified')
    checkActive()
    if (batch.state === 'cancelling') return
    // The tag, registry and DSH compatibility can change between preview and this step.
    const current = await driver.resolve(leaf)
    checkActive()
    if (!isDeepStrictEqual(current, target)) throw new Error('unverified')
    job.inventory = await driver.read()
    checkActive()
    if (!isDeepStrictEqual(job.inventory[leaf], expected)) throw new Error('unverified')
    if (job.batch.state === 'cancelling') return
    await driver.replace(leaf, before, target, (source, phase) => {
      checkActive()
      step.state = 'align'
      batch.write = { leaf, action: 'align', source, phase }
      store.save(saved)
    }, version.missing)
    checkActive()
    job.inventory = await driver.read()
    checkActive()
    const after = batch.write?.source && aligned(job.inventory[leaf], before, batch.write.source, target.version)
    if (!after) throw new Error('unverified')
    record.observed = after
    step.state = 'done'
    if (version.kind !== 'reinstall') delete version.missing
    delete job.checking
    delete batch.write
    store.save(saved)
  }
  // Never write our checkpoint over a newer ledger from another Host or a damaged record.
  class CleanupConflict extends Error {}
  function verifyCleanupLedger(saved: Saved) {
    try {
      if (isDeepStrictEqual(readLedger(store.read()), saved)) return
    } catch { /* preserve the unreadable record */ }
    throw new CleanupConflict('unverified')
  }
  async function remove(job: Run, step: Journal['steps'][number], approved: Removal) {
    const { saved, batch } = job
    const { leaf } = step
    const { before } = approved
    const record = saved.leaves[leaf]!
    job.inventory = await driver.read()
    checkActive()
    if (batch.state === 'cancelling') return
    verifyCleanupLedger(saved)
    if (!isDeepStrictEqual(job.inventory[leaf], before) || native(leaf) !== approved.native) throw new Error('unverified')
    step.state = 'remove'
    batch.write = { leaf, action: 'remove', source: before.source }
    store.save(saved)
    await driver.remove(leaf, before, () => {
      checkActive()
      verifyCleanupLedger(saved)
      if (native(leaf) !== approved.native || Object.keys(record.requests).length
        || !isDeepStrictEqual(record.revisions, approved.revisions)) throw new Error('unverified')
    })
    checkActive()
    job.inventory = await driver.read()
    checkActive()
    verifyCleanupLedger(saved)
    if (job.inventory[leaf] !== null) throw new Error('unverified')
    // Keep revision tombstones and the paused topic selection for the next explicit request.
    record.observed = null
    step.state = 'done'
    delete batch.write
    store.save(saved)
  }
  async function run(job: Run, installs: string[], stops: Leaf[], undo: Change[]): Promise<Result> {
    const { batch, saved } = job
    active = job
    let current: Journal['steps'][number] | undefined
    try {
      for (const resolve of readers) resolve(resultOf(saved, job.inventory))
      readers.clear()
      for (const step of batch.steps) {
        if (step.state !== 'pending') continue
        current = step
        const { leaf } = step
        if (step.cleanup) {
          if (batch.state === 'cancelling') break
          await remove(job, step, job.cleanup!.work.get(leaf)!)
          continue
        }
        if (step.version) {
          if (batch.state === 'cancelling') break
          await replace(job, step, job.approval!.work.get(leaf)!)
          continue
        }
        const record = saved.leaves[leaf]!
        for (;;) {
          job.inventory = await driver.read()
          checkActive()
          if (batch.state === 'cancelling') break
          const action = plan(record, job.inventory[leaf])
          if (!operation(action)) {
            if (action === 'conflict' || action === 'unverified') throw new Error(action)
            step.state = ['satisfied', 'cleanup-candidate', 'idle'].includes(action) ? 'done' : 'blocked'
            break
          }
          if (leaf === 'qwen' && action !== 'stop' && Object.values(record.requests).includes('run') && !voiceReady()) {
            throw new Error('voiceRequired')
          }
          if ((action === 'install' && !installs.includes(packageName(leaf))) || (action === 'stop' && !stops.includes(leaf))) {
            throw new Error('unverified')
          }
          step.state = action
          const write = batch.write = { leaf, action, source: record.observed?.source }
          store.save(saved)
          if (action === 'install') {
            await driver.install(leaf, source => { checkActive(); write.source = source; store.save(saved) })
          } else await driver.select(leaf, action === 'start')
          checkActive()
          job.inventory = await driver.read()
          checkActive()
          const after = verified(job.inventory[leaf], write)
          if (!after) throw new Error('unverified')
          record.observed = after
          delete batch.write
          step.state = operation(plan(record, after)) ? 'pending' : 'done'
          store.save(saved)
          if (step.state === 'done') break
        }
        if (batch.state === 'cancelling') break
      }
      if (batch.steps.every(step => step.state === 'done')) batch.state = 'completed'
      else batch.state = batch.state === 'cancelling' ? 'cancelled' : 'interrupted'
    } catch (error) {
      // Unloading is not cancellation. Leave the last durable checkpoint to the next controller.
      if (disposed) return { items: [], error: 'read-only' }
      if (error instanceof CleanupConflict) return { items: [], error: 'unverified' }
      if (job.cleanup) verifyCleanupLedger(saved)
      batch.error = failure(error)
      batch.state = batch.error === 'restart-required' ? 'restart-required' : 'failed'
      if (current) current.state = batch.state
      if (batch.state === 'restart-required') batch.restartFrom = boot
    } finally {
      active = undefined
    }
    if (batch.state === 'completed') saved.batches = saved.batches.filter(other => other !== batch)
    store.save(saved)
    const result = await snapshot().catch((): Result => ({ items: [], error: 'failed' }))
    if (batch.state === 'completed') result.batches?.unshift(visible(batch))
    return { ...result, undo, error: batch.error ?? result.error }
  }
  async function execute(input: Exclude<Command, { action: 'cancel' | 'versions' }>): Promise<Result> {
    const inventory = await driver.read()
    const { saved } = load(inventory)
    const ledger = saved.leaves
    const voice = voiceReady()
    const current = describe(structuredClone(ledger), inventory, voice)
    if (input.action === 'cleanup') {
      const { cleanup, approval } = reviewCleanup(saved, inventory, current, native, input.id)
      if (approval.work.size) {
        if (cleanups.size >= 16) cleanups.delete(cleanups.keys().next().value!)
        cleanups.set(cleanup.token, approval)
      }
      return { ...resultOf(saved, inventory), cleanup }
    }
    if (input.action === 'remove') {
      const approval = cleanups.get(input.token)
      cleanups.delete(input.token)
      if (!approval) return { error: 'stale', items: current }
      const steps = confirmCleanup(approval, input.leaves, saved, inventory, current, native)
      const work = steps.map(s => s.leaf)
      const batch = startBatch(saved, new Set(work), work)!
      batch.steps = steps
      store.save(saved)
      return run({ saved, inventory, batch, cleanup: approval }, [], [], [])
    }
    if (input.action === 'align') {
      const approval = approvals.get(input.token)
      approvals.delete(input.token)
      if (!approval) return { error: 'stale', items: current }
      const steps = confirmVersions(approval, saved, inventory, current)
      for (const [leaf, { before }] of approval.work) {
        const record = ledger[leaf] ??= initial(before)
        record.observed = before
      }
      const work = steps.map(s => s.leaf)
      const batch = startBatch(saved, new Set(work), work)!
      batch.steps = steps
      store.save(saved)
      return run({ saved, inventory, batch, approval }, [], [], [])
    }
    const resumed = input.action === 'resume' ? saved.batches.find(b => b.id === input.id) : undefined
    if (input.action === 'resume' && (!resumed || resumed.steps[0].version || resumed.steps[0].cleanup)) return { error: 'stale', items: current }
    const undo = stage(ledger, inventory, input.action === 'apply' || input.action === 'preview' ? input.changes : [])
    if (!undo) return { error: 'stale', items: current }
    const touched = new Set(input.action === 'retry' ? [input.leaf] : resumed
      ? resumed.steps.filter(s => s.state !== 'done' && s.state !== 'blocked').map(s => s.leaf) : undo.map(c => c.leaf))
    const items = describe(ledger, inventory, voice)
    const affected = [...touched].map(leaf => items.find(item => item.leaf === leaf)!)
    if (saved.batches.some(batch => batch.restartFrom === boot && batch.steps.some(s => touched.has(s.leaf)))) {
      return { error: 'restart-required', items: current }
    }
    if (resumed && !affected.length) return { error: 'stale', items: current }
    if (affected.some(item => item.needsVoiceInput && (item.status === 'install' || item.status === 'start')
      && Object.values(item.requests).includes('run'))) return { error: 'voiceRequired', items: current }
    if (affected.some(item => item.status === 'conflict' || item.status === 'unverified')) {
      return { error: affected.some(item => item.status === 'conflict') ? 'conflict' : 'unverified', items: current }
    }
    const installs = affected.filter(item => item.status === 'install').map(item => item.packageName)
    if (input.action === 'preview') return { items, installs }
    const stops = affected.filter(row => row.status === 'stop').map(item => item.leaf)
    const newStop = input.action !== 'retry' && stops.some(leaf => !input.stops?.includes(leaf))
    if (newStop || installs.some(name => !input.installs?.includes(name))
      || (input.action === 'resume' && (input.installs.length !== installs.length || input.stops.length !== stops.length))) {
      return { error: 'confirmation', items: current, installs }
    }
    const work = affected.filter(item => operation(item.status)).map(item => item.leaf)
    const batch = startBatch(saved, touched, work, resumed)
    if (undo.length || batch) store.save(saved)
    if (!batch) return { ...resultOf(saved, inventory), undo }
    return run({ saved, inventory, batch }, installs, stops, undo)
  }
  async function submit(input: unknown): Promise<Result> {
    if (!validCommand(input)) return { error: 'invalid', items: [] }
    if (input.action === 'cancel') return cancel(input.id)
    if (active && (input.action === 'cleanup' || input.action === 'remove')) return { error: 'conflict', items: [] }
    if (input.action === 'versions') return previewVersions(input.id).catch(error => ({ error: failure(error), items: [] }))
    // A resume posted while cancellation is settling must not queue behind it and
    // immediately restart the work before the user has seen the verified remainder.
    if (input.action === 'resume' && active?.batch.id === input.id) return { error: 'stale', items: [] }
    return serial(() => execute(input))
  }
  return { snapshot: read, submit, dispose() { disposed = true; approvals.clear(); cleanups.clear() } }
}
