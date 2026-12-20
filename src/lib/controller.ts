import { catalog, groups, isTopic, type Change, type Command, type Failure, type Item, type Leaf, type Result, type Status } from './requests.js'

export type Installed = { source: string; active: boolean; rowDisabled: boolean }
export type Inventory = Installed | null | 'conflict' | 'unverified'
export interface Driver {
  read(): Promise<Record<Leaf, Inventory>>
  install(leaf: Leaf): Promise<void>
  select(leaf: Leaf, enabled: boolean): Promise<void>
}
interface RecordState extends Pick<Item, 'requests' | 'revisions' | 'paused'> {
  observed: Installed | null
}
export type Ledger = Partial<Record<Leaf, RecordState>>
export interface Store {
  read(): unknown
  save(ledger: Ledger): void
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
  if (value.installs !== undefined && (!Array.isArray(value.installs) || value.installs.length > leaves.length
    || !value.installs.every(name => leaves.some(leaf => name === packageName(leaf))))) return false
  if (value.action === 'retry') return leaves.includes(value.leaf as Leaf)
  if (value.action !== 'apply' && value.action !== 'preview') return false
  if (value.stops !== undefined && (!Array.isArray(value.stops) || !value.stops.every(leaf => leaves.includes(leaf)))) return false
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
      && typeof observed.active === 'boolean' && typeof observed.rowDisabled === 'boolean'))
}
function readLedger(value: unknown): Ledger {
  if (!object(value) || !Object.entries(value).every(([id, state]) => leaves.includes(id as Leaf) && validRecord(id as Leaf, state))) {
    throw new Error('unverified')
  }
  return structuredClone(value) as Ledger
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
  const wanted = demands.includes('run')
  if (wanted !== actual.active) return wanted ? 'start' : 'stop'
  return demands.length ? 'satisfied' : 'cleanup-candidate'
}
function describe(ledger: Ledger, inventory: Record<Leaf, Inventory>): Item[] {
  return leaves.map(leaf => {
    const actual = inventory[leaf]
    const state = ledger[leaf] ?? initial(actual)
    return { leaf, packageName: packageName(leaf), requests: state.requests, revisions: state.revisions, paused: state.paused,
      actual: !actual || typeof actual === 'string' ? 'absent' : actual.active ? 'running' : 'stopped', status: plan(state, actual) }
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
    case 'unverified': case 'conflict': case 'restart-required': case 'read-only': case 'voiceRequired': return message
    default: return 'failed'
  }
}

export function createController(store: Store, driver: Driver, voiceReady: () => boolean) {
  let tail = Promise.resolve()
  function serial(work: () => Promise<Result>): Promise<Result> {
    const next = tail.then(work).then(result => {
      // Service availability can change independently of the saved requests and bundle selection.
      const voice = result.items.find(item => item.leaf === 'qwen')
      if (voice && !voiceReady()) voice.needsVoiceInput = true
      return result
    }).catch(error => ({ error: failure(error), items: [] }))
    tail = next.then(() => {})
    return next
  }
  async function snapshot(): Promise<Result> {
    const ledger = readLedger(store.read())
    const inventory = await driver.read()
    // Remember independent installations even if a native stop precedes the first Atlas edit.
    let discovered = false
    for (const leaf of leaves) {
      if (!ledger[leaf] && inventory[leaf] && typeof inventory[leaf] === 'object') {
        ledger[leaf] = initial(inventory[leaf])
        discovered = true
      }
    }
    if (discovered) store.save(ledger)
    return { items: describe(ledger, inventory) }
  }
  async function reconcile(ledger: Ledger, leaf: Leaf, confirmed: readonly string[]) {
    const state = ledger[leaf]!
    for (;;) {
      const before = (await driver.read())[leaf]
      const action = plan(state, before)
      if (action === 'conflict' || action === 'unverified') throw new Error(action)
      if (leaf === 'qwen' && action === 'start' && !voiceReady()) throw new Error('voiceRequired')
      if (action === 'install') {
        if (!confirmed.includes(packageName(leaf))) throw new Error('unverified')
        await driver.install(leaf)
      } else if (action === 'start' || action === 'stop') {
        await driver.select(leaf, action === 'start')
      } else return
      const after = (await driver.read())[leaf]
      if (!after || typeof after === 'string' || after.active !== (action === 'start') || after.rowDisabled
        || (before && typeof before === 'object' && before.source !== after.source)) throw new Error('unverified')
      state.observed = after
      store.save(ledger)
    }
  }
  async function execute(input: unknown): Promise<Result> {
    if (!validCommand(input)) return { error: 'invalid', items: [] }
    const ledger = readLedger(store.read())
    const inventory = await driver.read()
    const current = describe(structuredClone(ledger), inventory)
    const undo = stage(ledger, inventory, input.action === 'retry' ? [] : input.changes)
    if (!undo) return { error: 'stale', items: current }
    const touched = new Set(input.action === 'retry' ? [input.leaf] : undo.map(c => c.leaf))
    const items = describe(ledger, inventory)
    const affected = items.filter(item => touched.has(item.leaf))
    if (affected.some(item => item.leaf === 'qwen' && (item.status === 'install' || item.status === 'start')
      && Object.values(item.requests).includes('run')) && !voiceReady()) return { error: 'voiceRequired', items: current }
    if (affected.some(item => item.status === 'conflict' || item.status === 'unverified')) {
      return { error: affected.some(item => item.status === 'conflict') ? 'conflict' : 'unverified', items: current }
    }
    const installs = affected.filter(item => item.status === 'install').map(item => item.packageName)
    if (input.action === 'preview') return { items, installs }
    const newStop = input.action === 'apply' && affected.some(row => row.status === 'stop' && !input.stops?.includes(row.leaf))
    if (newStop || installs.some(name => !input.installs?.includes(name))) return { error: 'confirmation', items: current, installs }
    // Persist intent first. Any difference from the last verified observation is the pending work.
    // A failed or interrupted batch is resumed only by an explicit retry, never by reading it.
    if (undo.length) store.save(ledger)
    try {
      for (const leaf of touched) if (ledger[leaf]) await reconcile(ledger, leaf, installs)
      return { items: describe(ledger, await driver.read()), undo }
    } catch (error) {
      return { error: failure(error), undo, ...(await snapshot().catch(() => ({ items: [] }))) }
    }
  }
  return { snapshot: () => serial(snapshot), submit: (input: unknown) => serial(() => execute(input)) }
}
