import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createController, type Driver, type Installed, type Inventory } from '../lib/controller.js'
import { catalog, type Leaf, type Result } from '../lib/requests.js'
import type { Saved } from '../lib/progress.js'

const registry = 'https://fixture.invalid/?token=private'
const installed = (version: string, active = true): Installed => ({ version, source: `exact-${version}`, registry: true, active, rowDisabled: false })
function fixture() {
  const rows = Object.fromEntries(Object.keys(catalog).map(key => [key, null])) as Record<Leaf, Inventory>
  rows.quick = installed('1.0.0')
  rows.preview = installed('3.0.0', false)
  rows.badge = installed('2.0.0')
  let data: Saved = { leaves: {}, batches: [] }
  const store = { read: () => structuredClone(data), save: (next: Saved) => { data = structuredClone(next) } }
  const queries: Leaf[] = [], writes: Leaf[] = []
  const driver: Driver = {
    async remove() { throw new Error('unexpected removal') },
    async read() { return structuredClone(rows) },
    async install() { assert.fail('version review never installs a new member') },
    async select() { assert.fail('version changes never amend requests') },
    async resolve(leaf) {
      queries.push(leaf)
      if (leaf === 'counts') throw new Error('conflict')
      if (leaf === 'jobs') throw new Error('timeout')
      return { version: '2.0.0', registry }
    },
    async replace(leaf, before, target, prepared, missing) {
      assert.equal(target.registry, registry)
      assert.deepEqual(rows[leaf], missing ? null : before)
      const after = installed(target.version, before.active)
      prepared(after.source, 'install')
      writes.push(leaf)
      rows[leaf] = after
    },
  }
  const start = (boot?: string) => createController(store, driver, () => true, boot)
  return { rows, store, queries, writes, driver, start, host: start('one') }
}
type Host = ReturnType<typeof createController>
async function check(host: Host, id?: string) {
  const response = await host.submit({ action: 'versions', id })
  assert.equal(response.error, undefined)
  assert.ok(response.review)
  assert.equal(response.review.id, id)
  assert.ok(!JSON.stringify(response).includes('private'))
  return response.review
}
const confirm = (host: Host, token: string) => host.submit({ action: 'align', token })
function batch(result: Result) {
  assert.ok(result.batches?.length)
  return result.batches[0]
}

test('only explicit version review resolves eligible registry members, no writes or raw sources', async () => {
  const { rows, host, queries, writes, store } = fixture()
  rows.acp = installed('1.0.0')
  rows.localModels = installed('1.0.0')
  rows.byo = { ...installed('1.0.0'), registry: false }
  rows.history = 'conflict'
  rows.counts = installed('1.0.0')
  rows.jobs = installed('1.0.0')
  rows.whale = { ...installed('1.0.0', false), rowDisabled: true }
  await host.snapshot()
  await host.submit({ action: 'preview', changes: [] })
  assert.deepEqual(queries, [])
  const before = store.read()
  const { token, rows: list } = await check(host)
  assert.deepEqual(list.map(r => [r.leaf, r.kind === 'skip' ? r.reason : r.kind]), [
    ['acp', 'service'], ['byo', 'local'], ['quick', 'upgrade'], ['history', 'unverified'], ['counts', 'incompatible'],
    ['jobs', 'lookup'], ['whale', 'override'], ['preview', 'downgrade'], ['badge', 'current'], ['localModels', 'service'],
  ])
  assert.deepEqual(queries, ['quick', 'counts', 'jobs', 'preview', 'badge'])
  assert.deepEqual(store.read(), before)
  for (const command of [{ action: 'versions', changes: [] }, { action: 'align', token, registry },
    { action: 'align', token, rows: list }, { action: 'align' }, { action: 'versions', id: 'wrong' }]) {
    assert.equal((await host.submit(command)).error, 'invalid')
  }
  assert.deepEqual(writes, [])
  const results = await Promise.all([confirm(host, token), confirm(host, token)])
  assert.deepEqual(results.map(r => r.error), [undefined, 'stale'])
  assert.deepEqual(writes, ['quick', 'preview'])
  assert.equal(batch(results[0]).state, 'completed')
  assert.deepEqual(rows.preview, installed('2.0.0', false))
  assert.deepEqual(rows.quick, installed('2.0.0'))
  assert.ok(!JSON.stringify(store.read()).includes('private'))
  for (const leaf of ['quick', 'preview'] as const) {
    const entry = store.read().leaves[leaf]!
    assert.deepEqual(entry.revisions, before.leaves[leaf]!.revisions)
    assert.deepEqual(entry.requests, before.leaves[leaf]!.requests)
  }
  assert.equal((await confirm(host, (await check(host)).token)).error, 'stale')
})

test('native selection, source, ABA revisions, restart and target drift invalidate prior approvals', async () => {
  for (const change of ['switch', 'source', 'owner', 'boot', 'target', 'registry']) {
    const { host, rows, start, driver, writes } = fixture()
    const { token } = await check(host)
    if (change === 'switch') rows.preview = installed('3.0.0', true)
    if (change === 'source') rows.preview = { ...installed('3.0.0', false), source: 'foreign' }
    if (change === 'owner') {
      for (const [revision, demand] of ['run', 'release'].entries()) {
        const result = await host.submit({ action: 'apply', changes: [{ leaf: 'quick', owner: 'scenario:focus', demand, revision }] })
        assert.equal(result.error, undefined)
      }
    }
    if (change === 'target') driver.resolve = async () => ({ version: '4.0.0', registry })
    if (change === 'registry') driver.resolve = async () => ({ version: '2.0.0', registry: 'https://new.invalid/' })
    const result = await confirm(change === 'boot' ? start() : host, token)
    assert.equal(result.error, ['target', 'registry'].includes(change) ? 'unverified' : 'stale', change)
    assert.deepEqual(writes, [])
  }
})

test('a cross-window cancellation finishes one replacement, resumes only after a new version review', async () => {
  const { host, driver, start, queries, writes } = fixture()
  const { token } = await check(host)
  const entered = Promise.withResolvers<void>(), release = Promise.withResolvers<void>()
  const replace = driver.replace
  driver.replace = async (...args) => { await replace(...args); entered.resolve(); await release.promise }
  const applying = confirm(host, token)
  await entered.promise
  const running = batch(await host.snapshot())
  assert.deepEqual(running.steps.map(step => step.state), ['align', 'pending'])
  assert.equal(batch(await host.submit({ action: 'cancel', id: running.id })).state, 'cancelling')
  assert.equal((await host.submit({ action: 'versions', id: running.id })).error, 'conflict')
  release.resolve()
  const paused = batch(await applying)
  assert.equal(paused.state, 'cancelled')
  assert.deepEqual(writes, ['quick'])
  queries.length = 0
  const restarted = start()
  assert.deepEqual(batch(await restarted.snapshot()).steps.map(s => s.state), ['done', 'pending'])
  assert.equal((await restarted.submit({ action: 'resume', id: paused.id, installs: [], stops: [] })).error, 'stale')
  assert.deepEqual(queries, [])
  const remaining = await check(restarted, paused.id)
  assert.deepEqual(remaining.rows, [{ leaf: 'preview', from: '3.0.0', to: '2.0.0', kind: 'downgrade' }])
  const complete = batch(await confirm(restarted, remaining.token))
  assert.equal(complete.state, 'completed')
  assert.equal(complete.steps.length, 2)
  assert.deepEqual(queries, ['preview', 'preview'])
  assert.deepEqual(writes, ['quick', 'preview'])
  assert.equal((await restarted.submit({ action: 'versions', id: paused.id })).error, 'stale')
})

test('a real boot boundary verifies exact replacement and selection without reissuing the write', async () => {
  for (const outcome of ['exact', 'source', 'switch', 'unloaded']) {
    const { host, driver, rows, start, writes, queries } = fixture()
    const replace = driver.replace
    driver.replace = async (...args) => {
      await replace(...args)
      if (outcome === 'source') rows.quick = { ...installed('2.0.0'), source: 'other' }
      if (outcome === 'switch') rows.quick = installed('2.0.0', false)
      if (outcome === 'unloaded') host.dispose()
      else throw new Error('restart-required')
    }
    const result = await confirm(host, (await check(host)).token)
    if (outcome !== 'unloaded') {
      const pending = batch(await start('one').snapshot())
      assert.equal(pending.state, 'restart-required')
      assert.equal((await host.submit({ action: 'versions', id: pending.id })).error, 'restart-required')
      assert.equal(result.error, 'restart-required')
    }
    queries.length = 0
    const latest = batch(await start().snapshot())
    assert.equal(latest.state, 'interrupted')
    assert.deepEqual(latest.steps.map(step => step.state), [['source', 'switch'].includes(outcome) ? 'blocked' : 'done', 'pending'])
    assert.deepEqual(queries, [])
    assert.deepEqual(writes, ['quick'])
  }
})

test('unload during native hot removal requires explicit reinstall review, never silent repair', async () => {
  const { host, driver, rows, start, writes, queries } = fixture()
  const replace = driver.replace
  driver.replace = async (leaf, _before, target, prepared) => {
    prepared(installed(target.version).source, 'remove')
    rows[leaf] = null
    host.dispose()
  }
  await confirm(host, (await check(host)).token)
  driver.replace = replace
  const next = start()
  queries.length = 0
  const pending = batch(await next.snapshot())
  assert.equal(pending.steps[0].version?.missing, true)
  assert.deepEqual(queries, [])
  const review = await check(next, pending.id)
  assert.equal(review.rows[0].missing, true)
  assert.deepEqual(writes, [])
  assert.equal(batch(await confirm(next, review.token)).state, 'completed')
  assert.deepEqual(writes, ['quick', 'preview'])
})

test('a missing plugin is still a reinstall when the train changes back to the original version', async () => {
  const { host, driver, rows, start, writes } = fixture()
  const replace = driver.replace
  driver.replace = async (leaf, _before, target, prepared) => {
    prepared(installed(target.version).source, 'install')
    rows[leaf] = null
    throw new Error('failed')
  }
  const paused = batch(await confirm(host, (await check(host)).token))
  assert.equal(paused.state, 'failed')
  driver.replace = replace
  driver.resolve = async leaf => ({ version: leaf === 'quick' ? '1.0.0' : '2.0.0', registry })
  const next = start()
  const review = await check(next, paused.id)
  assert.deepEqual(review.rows[0], { leaf: 'quick', kind: 'reinstall', from: '1.0.0', to: '1.0.0', missing: true })
  assert.deepEqual(writes, [])
  assert.equal(batch(await confirm(next, review.token)).state, 'completed')
  assert.deepEqual(rows.quick, installed('1.0.0'))
  assert.deepEqual(writes, ['quick', 'preview'])
  assert.deepEqual((await start().snapshot()).batches, [])
})

test('cancelling during a slow registry recheck writes nothing and preserves both pending members', async () => {
  const { host, driver, writes, start } = fixture()
  const { token } = await check(host)
  const entered = Promise.withResolvers<void>(), release = Promise.withResolvers<void>()
  driver.resolve = async () => { entered.resolve(); await release.promise; return { version: '2.0.0', registry } }
  const applying = confirm(host, token)
  await entered.promise
  const running = batch(await host.snapshot())
  assert.deepEqual(running.steps.map(s => s.state), ['align', 'pending'])
  await host.submit({ action: 'cancel', id: running.id })
  release.resolve()
  assert.equal(batch(await applying).state, 'cancelled')
  assert.deepEqual(batch(await start().snapshot()).steps.map(s => s.state), ['pending', 'pending'])
  assert.deepEqual(writes, [])
})

test('invalid direction and mixed journal steps fail closed without touching installed versions', async () => {
  const { host, driver, store, start, writes } = fixture()
  driver.replace = async () => { throw new Error('failed') }
  await confirm(host, (await check(host)).token)
  const original = store.read()
  for (const version of [undefined, { from: '1.0.0', to: '2.0.0', kind: 'downgrade' }, { from: '1.0.0', to: 'next', kind: 'upgrade' },
    { from: '1.0.0', to: '1.0.0', kind: 'reinstall' }, { from: '1.0.0', to: '2.0.0', kind: 'upgrade', registry }]) {
    const broken = structuredClone(original)
    broken.batches[0].steps[0].version = version
    store.save(broken)
    assert.equal((await start().snapshot()).error, 'unverified')
    assert.deepEqual(store.read(), broken)
  }
  assert.deepEqual(writes, [])
})
