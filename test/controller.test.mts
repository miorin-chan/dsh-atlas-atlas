import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { test, type TestContext } from 'node:test'
import { createController, type Inventory, type Driver } from '../lib/controller.js'
import { profileStore } from '../lib/store.js'
import { catalog, groups, type Change, type Leaf, type Result } from '../lib/requests.js'

const focus = 'scenario:focus', background = 'scenario:background'
const run = (leaf: Leaf, owner: Change['owner'], revision = 0): Change => ({ leaf, owner, demand: 'run', revision })
const names = (leaves: readonly Leaf[]) => leaves.map(leaf => `@miorin/${catalog[leaf]}`)
const item = (result: Result, leaf: Leaf = 'counts') => result.items.find(row => row.leaf === leaf)!
const direct = (active: boolean) => ({ source: 'direct', active, rowDisabled: false })
function fixture(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'atlas-request-test-'))
  t.after(() => { assert.match(dir, /atlas-request-test-\w+$/); rmSync(dir, { recursive: true }) })
  const store = profileStore(dir)
  const inventory = Object.fromEntries(Object.keys(catalog).map(key => [key, null])) as Record<Leaf, Inventory>
  const writes: string[] = []
  const driver: Driver = {
    async read() { return structuredClone(inventory) },
    async install(leaf) { assert.equal(inventory[leaf], null); writes.push(`install ${leaf}`); inventory[leaf] = direct(false) },
    async select(leaf, enabled) { writes.push(`${enabled} ${leaf}`); inventory[leaf] = direct(enabled) },
  }
  const host = createController(store, driver)
  const apply = (changes: Change[], installs: string[] = []) => host.submit({ action: 'apply', changes, installs, stops: changes.map(c => c.leaf) })
  return { dir, driver, inventory, writes, store, host, apply, restart: () => createController(profileStore(dir), driver) }
}

test('full scenes: read-only preview, deduplicated confirmation, two source edits and inverse only', async t => {
  const f = fixture(t)
  const changes = [focus, background].flatMap(owner => groups[owner].map(leaf => run(leaf, owner)))
  const preview = await f.host.submit({ action: 'preview', changes })
  assert.equal(preview.installs!.length, 5)
  assert.equal(item(preview).status, 'install')
  assert.equal((await f.apply(changes, names(['counts']))).error, 'confirmation')
  assert.deepEqual(f.writes, [])
  assert.deepEqual(f.store.read(), {})
  const saved = await f.apply(changes, preview.installs)
  assert.equal(saved.undo!.length, 6)
  assert.deepEqual(item(saved).requests, { [focus]: 'run', [background]: 'run' })
  assert.equal(f.writes.length, 10)
  const restore = await f.apply(saved.undo!)
  assert.ok(restore.items.filter(row => row.status === 'cleanup-candidate').length === 5)
  assert.ok(f.inventory.counts)
})

test('concurrent windows merge different owners, including an already enabled member, in either order', async t => {
  for (const [a, b] of [[focus, background], [background, focus]] as const) {
    const f = fixture(t)
    const [one, two] = await Promise.all([a, b].map(owner => f.apply([run('counts', owner)], names(['counts']))))
    assert.deepEqual(item(two).requests, { [a]: 'run', [b]: 'run' })
    const restarted = f.restart()
    const inverse = { action: 'apply', changes: one.undo }
    assert.deepEqual(item(await restarted.submit(inverse)).requests, { [b]: 'run' })
    assert.deepEqual(f.writes, ['install counts', 'true counts'])
    assert.equal((await restarted.submit(inverse)).error, 'stale')
    assert.equal((await restarted.submit({ action: 'apply', changes: two.undo, stops: [] })).error, 'confirmation')
    assert.equal(item(await restarted.snapshot()).actual, 'running')
    assert.equal(item(await restarted.submit({ action: 'apply', changes: two.undo, stops: ['counts'] })).status, 'cleanup-candidate')
    assert.deepEqual(f.writes, ['install counts', 'true counts', 'false counts'])
  }
})

test('ABA changes and conflicting batches reject stale preview, apply and recovery before any other edit', async t => {
  const f = fixture(t)
  const change = run('counts', focus)
  const first = await f.apply([change], names(['counts']))
  const second = await f.apply(first.undo!)
  await f.apply(second.undo!)
  const before = f.store.read()
  const changes = [run('jobs', background), ...first.undo!]
  assert.equal((await f.host.submit({ action: 'preview', changes })).error, 'stale')
  assert.equal((await f.apply(changes, names(['jobs']))).error, 'stale')
  assert.equal((await f.apply([change])).error, 'stale')
  assert.deepEqual(f.store.read(), before)
  assert.equal(f.inventory.jobs, null)
})

test('direct install retains original state, and pinning survives the last scene release', async t => {
  for (const active of [false, true]) {
    const f = fixture(t)
    f.inventory.counts = direct(active)
    const started = await f.apply([run('counts', focus)])
    const end = item(await f.apply(started.undo!))
    assert.equal(end.requests.user, active ? 'run' : 'keep')
    assert.equal(end.actual, active ? 'running' : 'stopped')
  }
  const f = fixture(t)
  const first = await f.apply([run('counts', background)], names(['counts']))
  const pin = await f.apply([{ ...run('counts', 'user'), demand: 'keep' }])
  assert.equal(item(await f.apply(first.undo!)).status, 'satisfied')
  assert.equal(item(await f.apply(pin.undo!)).status, 'cleanup-candidate')
})

test('native stop, row disable, removal, replacement and start survive restart, another request and undo', async t => {
  const variants = { 'external-stop': direct(false), removed: null, 'source-changed': { ...direct(true), source: 'other' },
    row: { ...direct(false), rowDisabled: true }, 'external-start': direct(true) }
  for (const [kind, actual] of Object.entries(variants)) {
    const f = fixture(t)
    const first = await f.apply([run('counts', focus)], names(['counts']))
    if (kind === 'external-start') await f.apply(first.undo!)
    f.inventory.counts = actual
    const before = f.writes.slice()
    const host = f.restart()
    const expected = kind === 'row' ? 'external-stop' : kind
    assert.equal(item(await host.snapshot()).status, expected)
    const added = await host.submit({ action: 'apply', changes: [run('counts', background)] })
    assert.equal(item(added).status, expected)
    assert.equal(item(await host.submit({ action: 'apply', changes: added.undo })).status, expected)
    await host.submit({ action: 'retry', leaf: 'counts', installs: names(['counts']) })
    assert.deepEqual(f.writes, before)
  }
})

test('pausing the runtime theme remembers only chosen members across restart and keeps independent requests', async t => {
  const f = fixture(t)
  await f.apply([run('acp', 'topic:runtime'), run('acp', 'user')], names(['acp']))
  const paused = await f.apply([{ ...run('acp', 'topic:runtime', 1), demand: 'release', paused: true }])
  const host = f.restart()
  const state = item(await host.snapshot(), 'acp')
  assert.equal(state.paused, true)
  assert.deepEqual(state.requests, { user: 'run' })
  assert.equal(state.actual, 'running')
  const resumed = await host.submit({ action: 'apply', changes: paused.undo })
  assert.equal(item(resumed, 'acp').paused, undefined)
  assert.equal(item(resumed, 'acp').requests['topic:runtime'], 'run')
  assert.equal(item(resumed, 'byo').actual, 'absent')
  assert.equal((await f.apply([{ ...run('counts', focus), paused: true }])).error, 'invalid')
})

test('failure after installation stops the batch, survives restart, and requires explicit retry', async t => {
  const f = fixture(t)
  const select = f.driver.select
  f.driver.select = async () => { throw new Error('restart-required') }
  const runtime = groups['topic:runtime']
  const failed = await f.apply(runtime.map(key => run(key, 'topic:runtime')), names(runtime))
  assert.equal(failed.error, 'restart-required')
  assert.equal(failed.undo!.length, 2)
  f.driver.select = select
  const host = f.restart()
  assert.equal(item(await host.snapshot(), 'acp').status, 'start')
  assert.deepEqual(f.writes, ['install acp'])
  assert.equal((await host.submit({ action: 'retry', leaf: 'byo' })).error, 'confirmation')
  assert.equal(item(await host.submit({ action: 'retry', leaf: 'acp' }), 'acp').actual, 'running')
  assert.equal(f.inventory.byo, null)
})

test('unknown owners, unrelated members, duplicate edits, invalid revisions and damaged data fail closed', async t => {
  const f = fixture(t)
  const c = run('counts', focus)
  for (const changes of [[{ ...c, owner: '__proto__' }], [{ ...c, leaf: 'acp' }], [{ ...c, demand: 'keep' }],
    [c, c], [{ ...c, revision: -1 }], [{ ...c, revision: 0.5 }], [{ ...c, leaf: ['counts'] }]]) {
    assert.equal((await f.host.submit({ action: 'apply', changes })).error, 'invalid')
  }
  f.inventory.counts = 'conflict'
  assert.equal((await f.apply([c])).error, 'conflict')
  const file = join(f.dir, 'atlas-requests.json')
  for (const damaged of ['{', JSON.stringify({ version: 1, leaves: { counts: { observed: null, requests: { user: 'run' }, revisions: {} } } })]) {
    writeFileSync(file, damaged)
    assert.equal((await f.apply([c])).error, 'unverified')
    assert.equal(readFileSync(file, 'utf8'), damaged)
  }
  assert.deepEqual(f.writes, [])
})
