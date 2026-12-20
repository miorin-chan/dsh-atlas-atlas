import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { createController, type Driver, type Installed, type Inventory } from '../lib/controller.js'
import { catalog, type Leaf, type Result } from '../lib/requests.js'
import type { Saved } from '../lib/progress.js'

const pkg = (leaf: Leaf) => `@miorin/${catalog[leaf]}`
const installed = (leaf: Leaf): Installed => ({
  source: `private-${leaf}`, active: false, rowDisabled: false, version: '1.2.3', registry: false, removal: 'local',
})
function fixture() {
  const rows = Object.fromEntries(Object.keys(catalog).map(key => [key, null])) as Record<Leaf, Inventory>
  const native = new Map<Leaf, number | undefined>()
  let data: Saved = { leaves: {}, batches: [] }
  const store = { read: () => structuredClone(data), save: (next: Saved) => { data = structuredClone(next) } }
  const removed: Leaf[] = []
  const driver: Driver = {
    async read() { return structuredClone(rows) },
    async install() { assert.fail('unexpected install') },
    async select() { assert.fail('unexpected switch') },
    async resolve() { assert.fail('unexpected version query') },
    async replace() { assert.fail('unexpected replacement') },
    async remove(leaf, before, authorize) {
      assert.deepEqual(rows[leaf], before)
      assert.equal(before.active, false)
      authorize()
      removed.push(leaf)
      rows[leaf] = null
    },
  }
  function seed(leaf: Leaf, before = installed(leaf)) {
    rows[leaf] = before
    data.leaves[leaf] = { observed: structuredClone(before), requests: {}, revisions: { user: 2 } }
  }
  seed('quick')
  seed('preview', { ...installed('preview'), removal: 'registry', registry: true })
  seed('badge')
  const start = (boot?: string) => createController(store, driver, () => true, boot, leaf => native.has(leaf) ? native.get(leaf) : 0)
  return { seed, rows, native, store, driver, removed, start, host: start('first') }
}
type Host = ReturnType<typeof createController>
async function review(host: Host, id?: string) {
  const result = await host.submit({ action: 'cleanup', id })
  assert.equal(result.error, undefined)
  assert.ok(result.cleanup?.token)
  assert.equal(result.cleanup.id, id)
  assert.ok(!JSON.stringify(result).includes('private-'))
  return result.cleanup
}
const remove = (host: Host, token: string, ...leaves: Leaf[]) => host.submit({ action: 'remove', token, leaves })
function batch(result: Result) {
  assert.ok(result.batches?.length)
  return result.batches[0]
}

test('a cleanup preview reads all installed members but can never adopt a direct installation or stop a service', async () => {
  const { rows, seed, host, native, store, removed } = fixture()
  rows.counts = installed('counts') // not yet observed by GET, implicitly held by the user
  seed('acp'); rows.acp = { ...installed('acp'), active: true }
  seed('byo'); rows.byo = { ...installed('byo'), rowDisabled: true }
  seed('history'); rows.history = { ...installed('history'), source: 'private-replacement' }
  rows.jobs = 'conflict'
  rows.whale = 'unverified'
  seed('drafts', { ...installed('drafts'), removal: undefined })
  seed('queue', { ...installed('queue'), version: 'not-semver' })
  native.set('badge', undefined)
  const before = store.read()
  const { rows: list, token } = await review(host)
  assert.deepEqual(Object.fromEntries(list.map(row => [row.leaf, row.reason])), {
    acp: 'running', byo: 'changed', counts: 'requested', history: 'changed', quick: 'ready', preview: 'ready',
    badge: 'busy', jobs: 'unverified', whale: 'unverified', drafts: 'unverified', queue: 'unverified',
  })
  assert.deepEqual(list.filter(row => row.reason === 'ready'), [
    { leaf: 'quick', reason: 'ready', source: 'local', version: '1.2.3' },
    { leaf: 'preview', reason: 'ready', source: 'registry', version: '1.2.3' },
  ])
  assert.equal((await remove(host, token, 'quick', 'counts')).error, 'confirmation')
  assert.equal((await remove(host, token, 'quick')).error, 'stale')
  assert.deepEqual(store.read(), before)
  assert.deepEqual(removed, [])
})

test('missing or inconsistent observations cannot establish version ownership', async () => {
  const { store, host, removed } = fixture()
  const original = store.read()
  const data = structuredClone(original)
  delete data.leaves.quick!.observed!.version
  data.leaves.preview!.observed!.version = '1.0.0'
  data.leaves.badge!.revisions = {}
  store.save(data)
  assert.ok((await review(host)).rows.every(row => row.reason === 'unverified'))
  assert.deepEqual(store.read(), data)
  assert.deepEqual(removed, [])
})

test('all request owners protect a member until released, a paused selection survives explicit removal', async () => {
  const { store, host, removed, rows } = fixture()
  const data = store.read()
  data.leaves.quick = { observed: installed('quick'), requests: { user: 'keep' }, revisions: { user: 1, 'topic:workspace': 2 }, paused: true }
  rows.counts = { ...installed('counts'), active: true }
  const owners = ['topic:list', 'scenario:focus', 'scenario:background'] as const
  data.leaves.counts = { observed: rows.counts, requests: Object.fromEntries(owners.map(key => [key, 'run'])),
    revisions: Object.fromEntries(owners.map(key => [key, 1])) }
  store.save(data)
  for (const owner of owners.slice(0, 2)) {
    const result = await host.submit({ action: 'apply', changes: [{ leaf: 'counts', owner, demand: 'release', revision: 1 }] })
    assert.equal(result.error, undefined)
    assert.deepEqual((await review(host)).rows.filter(row => row.reason === 'requested').map(row => row.leaf), ['quick', 'counts'])
  }
  const release = { leaf: 'quick', owner: 'user', revision: 1, demand: 'release' }
  await host.submit({ action: 'apply', changes: [release] })
  await host.snapshot()
  assert.deepEqual(removed, [])
  const { token } = await review(host)
  const results = await Promise.all([remove(host, token, 'quick'), remove(host, token, 'quick')])
  assert.deepEqual(results.map(result => result.error), [undefined, 'stale'])
  assert.equal(batch(results[0]).state, 'completed')
  assert.deepEqual(removed, ['quick'])
  assert.equal(rows.quick, null)
  assert.deepEqual(store.read().leaves.quick, { ...data.leaves.quick, observed: null, requests: {}, revisions: { user: 2, 'topic:workspace': 2 } })
  assert.equal((await host.submit({ action: 'apply', changes: [release] })).error, 'stale')
  const preview = await host.submit({ action: 'preview', changes: [{ ...release, demand: 'keep', revision: 2 }] })
  assert.deepEqual(preview.installs, [pkg('quick')])
})

test('a cleanup token cannot name paths, unknown packages, duplicates or unreviewed rows, or cross into version alignment', async () => {
  const { host, start, removed } = fixture()
  const { token } = await review(host)
  const command = { action: 'remove', token, leaves: ['quick'] }
  for (const input of [{ action: 'cleanup', leaves: ['quick'] }, { action: 'cleanup', id: '../other' },
    { ...command, path: '/private' }, { ...command, token: undefined }, ...[[], ['quick', 'quick'], ['../quick'], [pkg('quick')], ['toString']]
      .map(leaves => ({ ...command, leaves }))]) assert.equal((await host.submit(input)).error, 'invalid')
  assert.equal((await host.submit({ action: 'align', token })).error, 'stale')
  assert.equal((await start().submit(command)).error, 'stale')
  assert.equal((await remove(host, token, 'acp')).error, 'confirmation')
  assert.deepEqual(removed, [])
})

test('preflight rejects the entire selection if the last candidate changed or native work overlapped', async () => {
  for (const change of ['source', 'switch', 'missing', 'request', 'aba', 'busy', 'native', 'removable', 'conflict']) {
    const { host, rows, native, removed, store } = fixture()
    const { token } = await review(host)
    if (change === 'source') rows.badge = { ...installed('badge'), source: 'new' }
    if (change === 'switch') rows.badge = { ...installed('badge'), active: true }
    if (change === 'missing') rows.badge = null
    if (change === 'conflict') rows.badge = 'conflict'
    if (change === 'busy') native.set('badge', undefined)
    if (change === 'native') native.set('badge', 2)
    if (change === 'removable') rows.badge = { ...installed('badge'), removal: undefined }
    if (change === 'request' || change === 'aba') {
      const keep = { leaf: 'badge', owner: 'user', demand: 'keep', revision: 2 }
      assert.equal((await host.submit({ action: 'apply', changes: [keep] })).error, undefined)
      if (change === 'aba') await host.submit({ action: 'apply', changes: [{ ...keep, demand: 'release', revision: 3 }] })
    }
    const before = store.read()
    assert.equal((await remove(host, token, 'quick', 'badge')).error, 'stale', change)
    assert.deepEqual(store.read(), before)
    assert.deepEqual(removed, [])
  }
})

test('a pending restart or interrupted version change cannot be superseded by cleanup', async () => {
  const { store, host, removed } = fixture()
  const data = store.read()
  data.batches.push({ id: randomUUID(), state: 'restart-required', restartFrom: 'first', error: 'restart-required',
    steps: [{ leaf: 'quick', state: 'restart-required' }] }, { id: randomUUID(), state: 'interrupted',
    steps: [{ leaf: 'preview', state: 'pending', version: { kind: 'upgrade', from: '1.2.3', to: '1.3.0' } }] })
  store.save(data)
  const { rows, token } = await review(host)
  assert.deepEqual(rows.map(row => row.reason), ['busy', 'busy', 'ready'])
  assert.equal((await remove(host, token, 'preview')).error, 'confirmation')
  assert.equal((await host.submit({ action: 'cleanup', id: data.batches[1].id })).error, 'stale')
  assert.deepEqual(removed, [])
  assert.deepEqual(store.read(), data)
})

test('cancellation finishes one member, then restart requires a new review and explicit subset', async () => {
  const { driver, host, start, removed } = fixture()
  const entered = Promise.withResolvers<void>(), release = Promise.withResolvers<void>()
  const original = driver.remove
  driver.remove = async (...args) => { entered.resolve(); await release.promise; return original(...args) }
  const applying = remove(host, (await review(host)).token, 'badge', 'preview', 'quick')
  await entered.promise
  const running = batch(await host.snapshot())
  assert.deepEqual(running.steps.map(s => s.state), ['remove', 'pending', 'pending'])
  assert.equal((await host.submit({ action: 'cleanup' })).error, 'conflict')
  assert.equal(batch(await host.submit({ action: 'cancel', id: running.id })).state, 'cancelling')
  release.resolve()
  assert.equal(batch(await applying).state, 'cancelled')
  const next = start()
  const paused = batch(await next.snapshot())
  assert.deepEqual(removed, ['quick'])
  assert.equal((await next.submit({ action: 'resume', id: paused.id, installs: [], stops: [] })).error, 'stale')
  assert.equal((await next.submit({ action: 'versions', id: paused.id })).error, 'stale')
  assert.ok((await review(next)).rows.every(row => row.reason === 'busy'))
  const pending = await review(next, paused.id)
  assert.deepEqual(pending.rows.map(row => row.leaf), ['preview', 'badge'])
  const subset = await remove(next, pending.token, 'badge')
  assert.deepEqual(removed, ['quick', 'badge'])
  assert.deepEqual(batch(subset).steps.map(s => s.leaf), ['quick', 'badge'])
  assert.equal((await next.submit({ action: 'cleanup', id: paused.id })).error, 'stale')
  const rest = batch(await next.snapshot())
  assert.deepEqual(rest.steps.map(s => s.leaf), ['preview'])
  assert.equal(batch(await remove(next, (await review(next, rest.id)).token, 'preview')).state, 'completed')
  assert.deepEqual(removed, ['quick', 'badge', 'preview'])
})

test('recheck before each removal protects changed providers and leaves other members alone', async () => {
  const { host, driver, rows, removed } = fixture()
  const original = driver.remove
  driver.remove = async (...args) => { await original(...args); rows.preview = { ...installed('preview'), source: 'foreign' } }
  const result = await remove(host, (await review(host)).token, 'quick', 'preview', 'badge')
  assert.equal(result.error, 'unverified')
  assert.deepEqual(removed, ['quick'])
  assert.deepEqual(batch(result).steps.map(step => step.state), ['done', 'blocked', 'pending'])
  assert.deepEqual((await review(host, batch(result).id)).rows.map(row => row.reason), ['changed', 'ready'])
})

test('unload, pending restart and failed native removal recover only verified absence without repeating work', async () => {
  for (const outcome of ['unload', 'restart-required', 'failed', 'no-effect']) {
    const { host, driver, store, removed, start } = fixture()
    const original = driver.remove
    driver.remove = async (...args) => {
      if (outcome === 'failed') throw new Error('failed')
      if (outcome === 'no-effect') return
      await original(...args)
      if (outcome === 'unload') host.dispose()
      else throw new Error('restart-required')
    }
    const result = await remove(host, (await review(host)).token, 'quick', 'badge')
    if (outcome === 'restart-required') {
      const pending = batch(await start('first').snapshot())
      assert.equal(pending.state, 'restart-required')
      assert.equal((await host.submit({ action: 'cleanup', id: pending.id })).error, 'restart-required')
    }
    if (outcome === 'no-effect') assert.equal(result.error, 'unverified')
    const next = start()
    const pending = batch(await next.snapshot())
    const gone = outcome === 'unload' || outcome === 'restart-required'
    assert.equal(pending.steps[0].state, gone ? 'done' : 'failed')
    assert.equal(store.read().leaves.quick!.observed === null, gone)
    assert.deepEqual(removed, gone ? ['quick'] : [])
    const reviewAgain = await review(next, pending.id)
    driver.remove = original
    await remove(next, reviewAgain.token, ...reviewAgain.rows.map(r => r.leaf))
    assert.deepEqual(removed, ['quick', 'badge'])
  }
})

test('a changed ledger or pending native operation at the final boundary cannot authorize removal', async () => {
  for (const reason of ['ledger', 'native', 'dispose']) {
    const { host, driver, native, store, removed } = fixture()
    const original = driver.remove
    const external = store.read()
    external.leaves.quick!.requests.user = 'keep'
    external.leaves.quick!.revisions.user = 3
    driver.remove = async (...args) => {
      if (reason === 'ledger') store.save(external)
      if (reason === 'native') native.set('quick', undefined)
      if (reason === 'dispose') host.dispose()
      return original(...args)
    }
    const result = await remove(host, (await review(host)).token, 'quick')
    assert.equal(result.error, reason === 'dispose' ? 'read-only' : 'unverified')
    assert.deepEqual(removed, [])
    if (reason === 'ledger') assert.deepEqual(store.read(), external)
  }
})

test('corrupt or mixed cleanup journals are not trusted, repaired or replayed', async () => {
  const { host, store, removed } = fixture()
  for (const edit of ['requested', 'mixed', 'source', 'action', 'active', 'done']) {
    const data = store.read()
    const original = structuredClone(data)
    data.batches.push({ id: randomUUID(), state: 'running', steps: [
      { leaf: 'quick', state: 'remove', cleanup: true }, { leaf: 'preview', state: 'pending', cleanup: true },
    ], write: { leaf: 'quick', source: installed('quick').source, action: 'remove' } })
    const journal = data.batches[0]
    if (edit === 'requested') data.leaves.preview!.requests.user = 'keep'
    if (edit === 'mixed') delete journal.steps[1].cleanup
    if (edit === 'source') journal.write!.source = 'foreign'
    if (edit === 'action') journal.write!.action = 'stop'
    if (edit === 'active') data.leaves.quick!.observed!.active = true
    if (edit === 'done') journal.steps[1].state = 'done'
    store.save(data)
    assert.equal((await host.snapshot()).error, 'unverified', edit)
    assert.equal((await host.submit({ action: 'cleanup' })).error, 'unverified')
    assert.deepEqual(store.read(), data)
    store.save(original)
  }
  assert.deepEqual(removed, [])
})
