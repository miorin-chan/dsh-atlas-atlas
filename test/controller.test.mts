import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { test, type TestContext } from 'node:test'
import { createController, type Inventory, type Driver } from '../lib/controller.js'
import { profileStore } from '../lib/store.js'
import { catalog, defaults, groups, topicSelection, type Change, type Leaf, type Result, type TopicOwner } from '../lib/requests.js'

const focus = 'scenario:focus', background = 'scenario:background', habits = 'scenario:habits'
const run = (leaf: Leaf, owner: Change['owner'], revision = 0): Change => ({ leaf, owner, demand: 'run', revision })
const names = (leaves: readonly Leaf[]) => leaves.map(leaf => `@miorin/${catalog[leaf]}`)
const item = (result: Result, leaf: Leaf = 'counts') => result.items.find(row => row.leaf === leaf)!
const direct = (active: boolean) => ({ source: 'direct', active, rowDisabled: false })
function fixture(t: TestContext, voiceReady = () => true) {
  const dir = mkdtempSync(join(tmpdir(), 'atlas-request-test-'))
  t.after(() => { assert.match(dir, /atlas-request-test-\w+$/); rmSync(dir, { recursive: true }) })
  const store = profileStore(dir)
  const inventory = Object.fromEntries(Object.keys(catalog).map(key => [key, null])) as Record<Leaf, Inventory>
  const writes: string[] = []
  const driver: Driver = {
    async remove() { throw new Error('unexpected removal') },
    async resolve() { throw new Error('unexpected lookup') },
    async replace() { throw new Error('unexpected replacement') },
    async read() { return structuredClone(inventory) },
    async install(leaf) { assert.equal(inventory[leaf], null); writes.push(`install ${leaf}`); inventory[leaf] = direct(false) },
    async select(leaf, enabled) { writes.push(`${enabled} ${leaf}`); inventory[leaf] = direct(enabled) },
  }
  const host = createController(store, driver, voiceReady)
  const apply = (changes: Change[], installs: string[] = []) => host.submit({ action: 'apply', changes, installs, stops: changes.map(c => c.leaf) })
  return { dir, driver, inventory, writes, store, host, apply, restart: () => createController(profileStore(dir), driver, voiceReady) }
}

test('a missing voice service blocks only recognition, including after preview, without selecting native bundles', async t => {
  let ready = true
  const f = fixture(t, () => ready)
  const changes = [run('dictation', 'topic:voice'), run('qwen', 'topic:voice')]
  const approval = await f.host.submit({ action: 'preview', changes })
  assert.equal(approval.installs?.length, 2)
  ready = false
  assert.equal((await f.apply(changes, approval.installs)).error, 'voiceRequired')
  assert.deepEqual(f.writes, [])
  assert.deepEqual(f.store.read(), { leaves: {}, batches: [] })
  const kept = await f.apply([changes[0], { ...changes[1], owner: 'user', demand: 'keep' }], approval.installs)
  assert.equal(item(kept, 'qwen').needsVoiceInput, true)
  assert.equal(item(kept, 'dictation').actual, 'running')
  assert.equal(item(kept, 'qwen').actual, 'stopped')
  ready = true
  const started = await f.apply([changes[1]])
  assert.equal(item(started, 'qwen').actual, 'running')
  assert.equal(item(started, 'qwen').needsVoiceInput, undefined)
  assert.deepEqual(f.writes, ['install dictation', 'true dictation', 'install qwen', 'true qwen'])
})

test('any combination of voice members can run with only recognition requiring native voice input', async t => {
  const voice = groups['topic:voice']
  assert.deepEqual(voice, ['qwen', 'dictation', 'glossary', 'localModels'])
  for (let mask = 0; mask < (1 << voice.length); mask++) {
    const chosen = voice.filter((_, index) => mask & (1 << index))
    const f = fixture(t, () => chosen.includes('qwen'))
    const saved = chosen.length ? await f.apply(chosen.map(leaf => run(leaf, habits)), names(chosen)) : await f.host.snapshot()
    assert.equal(saved.error, undefined)
    assert.deepEqual(voice.filter(key => item(saved, key).actual === 'running'), chosen)
    assert.deepEqual(voice.filter(key => f.inventory[key] !== null), chosen)
    if (!chosen.includes('glossary')) continue
    const shared = await f.apply([run('glossary', 'topic:voice')])
    const pause = topicSelection(shared.items, 'topic:voice').changes
    assert.deepEqual(pause.map(c => c.leaf), ['glossary'])
    assert.equal(item(await f.apply(pause), 'glossary').actual, 'running')
    const stopped = await f.apply([{ ...run('glossary', habits, 1), demand: 'release' }])
    assert.equal(item(stopped, 'glossary').actual, 'stopped')
    assert.deepEqual(voice.filter(key => item(stopped, key).actual === 'running'), chosen.filter(key => key !== 'glossary'))
  }
})

test('losing voice input after a Settings installation leaves Qwen stopped until an explicit retry', async t => {
  let ready = true
  const f = fixture(t, () => ready)
  const install = f.driver.install
  f.driver.install = async leaf => { await install(leaf); ready = false }
  const failed = await f.apply([run('qwen', habits)], names(['qwen']))
  assert.equal(failed.error, 'voiceRequired')
  assert.deepEqual(failed.undo, [{ leaf: 'qwen', owner: habits, demand: 'release', revision: 1 }])
  assert.equal(item(failed, 'qwen').needsVoiceInput, true)
  assert.deepEqual(item(failed, 'qwen').requests, { [habits]: 'run' })
  assert.equal(item(failed, 'qwen').status, 'start')
  const host = f.restart()
  const retry = { action: 'retry', leaf: 'qwen' }
  assert.equal((await host.submit(retry)).error, 'voiceRequired')
  ready = true
  assert.equal(item(await host.snapshot(), 'qwen').actual, 'stopped')
  assert.deepEqual(f.writes, ['install qwen'])
  assert.equal(item(await host.submit(retry), 'qwen').actual, 'running')
  assert.deepEqual(f.writes, ['install qwen', 'true qwen'])
})

test('the original two owners including startup layout still support preview, confirmation and undo', async t => {
  const f = fixture(t)
  const changes = [...groups[focus].map(leaf => run(leaf, focus)), run('jobs', background), run('counts', background)]
  const preview = await f.host.submit({ action: 'preview', changes })
  assert.equal(preview.installs!.length, 5)
  assert.equal(item(preview).status, 'install')
  assert.equal((await f.apply(changes, names(['counts']))).error, 'confirmation')
  assert.deepEqual(f.writes, [])
  assert.deepEqual(f.store.read(), { leaves: {}, batches: [] })
  const saved = await f.apply(changes, preview.installs)
  assert.equal(saved.undo!.length, 6)
  assert.deepEqual(item(saved).requests, { [focus]: 'run', [background]: 'run' })
  const snapshot = await f.restart().snapshot()
  assert.deepEqual(item(snapshot, 'jobs').requests, { [background]: 'run' })
  assert.deepEqual(item(snapshot, 'activity').requests, {})
  assert.equal(item(snapshot, 'activity').actual, 'absent')
  assert.equal(f.writes.length, 10)
  const restore = await f.apply(saved.undo!)
  assert.ok(restore.items.filter(row => row.status === 'cleanup-candidate').length === 5)
  assert.ok(f.inventory.counts)
})

test('protocol 2 Settings requests round-trip alongside existing startup and background choices', async t => {
  const f = fixture(t)
  const file = join(f.dir, 'atlas-requests.json')
  const legacy = {
    collapsed: { observed: direct(true), requests: { [focus]: 'run' }, revisions: { [focus]: 5 } },
    counts: { observed: direct(true), requests: { [background]: 'run' }, revisions: { [focus]: 2, [background]: 3 } },
  }
  f.inventory.collapsed = f.inventory.counts = direct(true)
  writeFileSync(file, JSON.stringify({ version: 1, leaves: legacy }))
  assert.deepEqual(groups[focus], ['collapsed', 'quick', 'history', 'counts'])
  assert.deepEqual(groups[background], ['jobs', 'counts', 'activity'])
  const additions = {
    'scenario:projects': ['badge', 'workspaceLabel', 'views'],
    'scenario:files': ['preview', 'atelier'],
    'scenario:habits': ['drafts', 'notes', 'caesura', 'watched', 'sounds', 'queue', 'rewind', 'translate', 'agentPreset',
      'nextActions', 'preset', 'resonance', 'clock', 'quiet', 'swipe', 'clearance', 'brand', 'hideAccount', 'skin', 'autoPin', 'aggressive',
      'archive', 'afterArchive', 'approvals', 'questions', 'whale', 'unread', 'mobileFocus', 'mention', 'distill', 'iceberg',
      'modelPresets', 'acp', 'byo', 'qwen', 'dictation', 'glossary', 'localModels', 'panel', 'entry', 'tabOrder', 'pluginSearch', 'audit', 'activity', 'jobs', 'quick'],
  } as const
  const changes = (Object.keys(additions) as (keyof typeof additions)[]).flatMap(owner => {
    assert.deepEqual(groups[owner], additions[owner])
    return additions[owner].map(leaf => run(leaf, owner))
  })
  const preview = await f.host.submit({ action: 'preview', changes })
  assert.deepEqual(preview.installs, names(changes.map(change => change.leaf)))
  const saved = await f.apply(changes, preview.installs)
  assert.equal(saved.error, undefined)
  const host = f.restart()
  const snapshot = await host.snapshot()
  for (const { leaf, owner } of changes) {
    assert.deepEqual(item(snapshot, leaf).requests, { [owner]: 'run' })
    assert.equal(item(snapshot, leaf).revisions[owner], 1)
  }
  const undone = await host.submit({ action: 'apply', changes: saved.undo, stops: changes.map(change => change.leaf) })
  assert.equal(undone.error, undefined)
  const restored = await f.restart().snapshot()
  for (const { leaf, owner } of changes) {
    assert.equal(item(restored, leaf).status, 'cleanup-candidate')
    assert.deepEqual(item(restored, leaf).revisions, { [owner]: 2 })
  }
  const { version, leaves } = JSON.parse(readFileSync(file, 'utf8'))
  assert.equal(version, 1)
  assert.deepEqual({ collapsed: leaves.collapsed, counts: leaves.counts }, legacy)
})

test('shared Settings choices keep independent revisions and do not stop a scene when withdrawn', async t => {
  const f = fixture(t)
  const shared = [run('quick', focus), run('activity', background), run('jobs', background)]
  const packages = names(shared.map(change => change.leaf))
  const choices = shared.map(({ leaf }) => run(leaf, habits))
  const changes = [...shared, ...choices]
  const preview = await f.host.submit({ action: 'preview', changes })
  assert.deepEqual(preview.installs, packages)
  const saved = await f.apply(changes, packages)
  assert.equal(saved.undo?.length, 6)
  const host = f.restart()
  const withdraw = { action: 'apply', changes: saved.undo!.filter(change => change.owner === habits) }
  const result = await host.submit(withdraw)
  assert.equal(result.error, undefined)
  for (const { leaf, owner } of shared) {
    assert.equal(item(result, leaf).actual, 'running')
    assert.deepEqual(item(result, leaf).requests, { [owner]: 'run' })
    assert.deepEqual(item(result, leaf).revisions, { [owner]: 1, [habits]: 2 })
  }
  assert.equal((await host.submit(withdraw)).error, 'stale')
  assert.deepEqual(f.writes, shared.flatMap(({ leaf }) => [`install ${leaf}`, `true ${leaf}`]))
})

test('foreign Settings requests and released revisions fail before any write', async t => {
  const f = fixture(t)
  const file = join(f.dir, 'atlas-requests.json')
  for (const { leaf, owner } of [run('preview', 'scenario:projects'), run('badge', 'scenario:files'),
    run('collapsed', habits), run('aggressive', focus), run('swap', habits),
    run('quick', background), run('activity', focus), run('jobs', focus)]) {
    const changes = [run('jobs', background), run(leaf, owner)]
    for (const action of ['preview', 'apply']) assert.equal((await f.host.submit({ action, changes })).error, 'invalid')
    for (const requests of [{ [owner]: 'run' }, {}]) {
      const damaged = JSON.stringify({ version: 1, leaves: { [leaf]: { observed: null, requests, revisions: { [owner]: 1 } } } })
      writeFileSync(file, damaged)
      assert.equal((await f.restart().snapshot()).error, 'unverified')
      assert.equal(readFileSync(file, 'utf8'), damaged)
    }
  }
  assert.deepEqual(f.writes, [])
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

test('all nine topics partition the independent packages and only request their explicit defaults', async t => {
  const leaves = Object.values(catalog)
  assert.equal(new Set(leaves).size, 55)
  assert.ok(leaves.every(id => !id.startsWith('dsh-atlas-')))
  const topics = Object.keys(defaults) as TopicOwner[]
  const members = topics.flatMap(owner => groups[owner])
  assert.deepEqual([...members].sort(), Object.keys(catalog).sort())
  const optional = new Set<Leaf>(['iceberg', 'whale', 'resonance', 'skin', 'brand', 'collapsed', 'swap', 'hideAccount',
    'acp', 'byo', 'qwen', 'glossary', 'localModels'])
  assert.deepEqual(topics.map(owner => groups[owner].length), [6, 14, 10, 3, 8, 5, 3, 2, 4])
  assert.equal(groups['topic:visual'].at(-1), 'collapsed')
  const f = fixture(t)
  const { items } = await f.host.snapshot()
  assert.deepEqual(topicSelection(items, 'topic:runtime').changes, [])
  assert.deepEqual(topicSelection(items.filter(row => row.leaf !== 'history'), 'topic:session').changes, [])
  for (const owner of topics) {
    const { checked, changes } = topicSelection(items, owner)
    assert.equal(checked, false)
    const chosen = changes.map(change => change.leaf)
    assert.deepEqual(chosen, groups[owner].filter(leaf => !optional.has(leaf)))
    if (owner === 'topic:runtime') continue
    assert.equal((await f.apply(changes, names(chosen.slice(1)))).error, 'confirmation')
    assert.ok(chosen.every(key => !f.inventory[key]))
    const result = await f.apply(changes, names(chosen))
    assert.equal(result.undo!.length, changes.length)
    assert.ok(chosen.every(key => item(result, key).actual === 'running'))
  }
  for (const key of optional) assert.equal(f.inventory[key], null)
  assert.equal(f.writes.length, 2 * (leaves.length - optional.size))
})

test('every topic and scenario can coexist across restart and withdraw without duplicate installs or early stops', async t => {
  const f = fixture(t)
  const owners = Object.keys(groups) as (keyof typeof groups)[]
  const all = owners.flatMap(owner => groups[owner].map(leaf => run(leaf, owner)))
  const required = names(Object.keys(catalog) as Leaf[])
  const first = await f.apply(all, required)
  assert.equal(first.error, undefined)
  assert.equal(first.undo?.length, all.length)
  assert.equal(first.items.filter(row => row.actual === 'running').length, required.length)
  assert.equal(f.writes.length, required.length * 2)
  const host = f.restart()
  const pause = (Object.keys(defaults) as TopicOwner[]).flatMap(key => topicSelection(first.items, key).changes)
  const shared = new Set(owners.filter(owner => owner.startsWith('scenario:')).flatMap(owner => groups[owner]))
  const standalone = first.items.filter(row => !shared.has(row.leaf)).map(row => row.leaf)
  assert.equal(shared.size, 54)
  assert.deepEqual(standalone, ['swap'])
  const release = { action: 'apply', changes: pause, stops: standalone } as const
  assert.equal((await host.submit({ ...release, stops: standalone.slice(1) })).error, 'confirmation')
  assert.equal(f.writes.length, required.length * 2)
  const held = await host.submit(release)
  assert.equal(held.items.filter(row => row.paused).length, required.length)
  assert.deepEqual(new Set(held.items.filter(row => row.actual === 'running').map(row => row.leaf)), shared)
  const resume = (Object.keys(defaults) as TopicOwner[]).flatMap(key => topicSelection(held.items, key).changes)
  const resumed = await host.submit({ action: 'apply', changes: resume })
  assert.ok(resumed.items.every(row => row.actual === 'running' && !row.paused))
  assert.equal(f.writes.length, (required.length + standalone.length) * 2)
})

test('both withdrawal orders keep startup layout and the full background selection until the last requester leaves', async t => {
  for (const topicsFirst of [false, true]) {
    const f = fixture(t)
    const topics = [run('quick', 'topic:workspace'), run('collapsed', 'topic:visual'), run('history', 'topic:session'),
      run('counts', 'topic:list'), run('jobs', 'topic:list'), run('activity', 'topic:list')]
    const scenes = [focus, background].flatMap(owner => groups[owner].map(leaf => run(leaf, owner)))
    const installed = names(topics.map(change => change.leaf))
    const [first, second] = topicsFirst ? [topics, scenes] : [scenes, topics]
    const saved = await f.apply(first, installed)
    const shared = await f.apply(second)
    assert.equal(f.writes.length, 12)
    assert.deepEqual(item(shared, 'activity').requests, { 'topic:list': 'run', [background]: 'run' })
    assert.deepEqual(item(shared, 'quick').requests, { 'topic:workspace': 'run', [focus]: 'run' })
    assert.deepEqual(item(shared, 'collapsed').requests, { 'topic:visual': 'run', [focus]: 'run' })
    assert.deepEqual(item(shared).requests, { 'topic:list': 'run', [focus]: 'run', [background]: 'run' })
    const held = await f.apply(saved.undo!)
    assert.ok(topics.every(({ leaf }) => item(held, leaf).actual === 'running'))
    assert.equal(f.writes.length, 12)
    const end = await f.apply(shared.undo!)
    assert.equal(end.items.filter(row => row.status === 'cleanup-candidate').length, 6)
    assert.equal(f.writes.length, 18)
  }
})

test('custom list pause restores only its own selection after restart, including the optional member', async t => {
  const f = fixture(t)
  const list = 'topic:list'
  const initial = await f.apply([run('whale', list), run('counts', list), run('counts', background),
    run('history', 'topic:session')], names(['counts', 'whale', 'history']))
  const pause = topicSelection(initial.items, list)
  assert.ok(pause.checked)
  const paused = await f.apply(pause.changes)
  assert.equal(item(paused, 'whale').actual, 'stopped')
  assert.equal(item(paused).actual, 'running')
  assert.equal(item(paused, 'history').paused, undefined)
  const restarted = f.restart()
  const resume = topicSelection((await restarted.snapshot()).items, list)
  assert.deepEqual(resume.changes.map(change => change.leaf), ['counts', 'whale'])
  const resumed = await restarted.submit({ action: 'apply', changes: resume.changes })
  assert.equal(item(resumed, 'whale').actual, 'running')
  assert.equal(item(resumed, 'jobs').actual, 'absent')
  assert.equal((await restarted.submit({ action: 'apply', changes: pause.changes })).error, 'stale')
  assert.deepEqual(item(resumed).requests, { [background]: 'run', [list]: 'run' })
})

test('a stale shared member or a foreign topic blocks the entire batch without changing other leaves', async t => {
  const f = fixture(t)
  const { items } = await f.host.snapshot()
  const { changes } = topicSelection(items, 'topic:list')
  const first = await f.apply([run('counts', 'topic:list')], names(['counts']))
  await f.apply(first.undo!)
  const before = f.store.read()
  assert.equal((await f.apply(changes, names(defaults['topic:list']))).error, 'stale')
  assert.equal((await f.apply([run('counts', 'topic:session')])).error, 'invalid')
  assert.equal((await f.apply([run('history', 'topic:list')])).error, 'invalid')
  assert.deepEqual(f.store.read(), before)
  assert.deepEqual(f.writes, ['install counts', 'true counts', 'false counts'])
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

const batchOf = (result: Result) => result.batches![0]
const resume = (id: string, missing: readonly Leaf[] = []) => ({ action: 'resume', id, installs: names(missing), stops: [] })

test('all nine topics expose progress, stop after one native write and resume without reinstalling', { timeout: 15000 }, async t => {
  for (const owner of Object.keys(defaults) as TopicOwner[]) {
    const f = fixture(t)
    const members = groups[owner]
    const entered = Promise.withResolvers<void>(), finish = Promise.withResolvers<void>()
    const install = f.driver.install
    f.driver.install = async leaf => { entered.resolve(); await finish.promise; await install(leaf) }
    const applying = f.apply(members.map(leaf => run(leaf, owner)), names(members))
    const early = f.host.snapshot()
    await entered.promise
    const first = batchOf(await early)
    const { id, steps } = batchOf(await f.host.snapshot())
    assert.equal(first.id, id)
    assert.equal(first.state, 'running')
    assert.deepEqual(steps.map(s => s.leaf), members)
    assert.deepEqual(steps.map(s => s.state), members.map((_, index) => index ? 'pending' : 'install'))
    const cancel = { action: 'cancel', id }
    assert.equal((await f.host.submit({ ...cancel, id: 'wrong' })).error, 'invalid')
    assert.equal((await f.host.submit({ ...cancel, id: '0'.repeat(36) })).error, 'stale')
    assert.equal(batchOf(await f.host.submit(cancel)).state, 'cancelling')
    assert.equal(batchOf(await f.host.submit(cancel)).state, 'cancelling')
    assert.equal((await f.host.submit(resume(id, members.slice(1)))).error, 'stale')
    finish.resolve()
    const stopped = await applying
    assert.equal(batchOf(stopped).state, 'cancelled')
    assert.equal(item(stopped, members[0]).status, 'start')
    assert.equal(steps[0].state, 'install') // previously returned snapshots are immutable across transitions
    assert.equal((await f.host.submit(cancel)).error, 'stale')
    const host = f.restart()
    assert.equal(batchOf(await host.snapshot()).state, 'cancelled')
    const remaining = members.slice(1)
    assert.equal((await host.submit(resume(id))).error, 'confirmation')
    assert.equal((await host.submit(resume(id, members))).error, 'confirmation')
    assert.equal((await host.submit({ ...resume(id, remaining), changes: [run('acp', 'user')] })).error, 'invalid')
    assert.deepEqual(f.writes, [`install ${members[0]}`])
    const [done, duplicate] = await Promise.all([host.submit(resume(id, remaining)), host.submit(resume(id, remaining))])
    assert.equal(duplicate.error, 'stale')
    assert.equal(batchOf(done).state, 'completed')
    assert.notEqual(batchOf(done).id, id)
    assert.ok(batchOf(done).steps.every(s => s.state === 'done'))
    assert.deepEqual(f.writes, members.flatMap(leaf => [`install ${leaf}`, `true ${leaf}`]))
    assert.deepEqual((await host.snapshot()).batches, [])
    assert.ok(members.every(leaf => item(done, leaf).revisions[owner] === 1))
  }
})

test('cancel during activation verifies the current leaf and preserves unrelated batches and overrides', async t => {
  const f = fixture(t)
  const select = f.driver.select
  f.driver.select = async (leaf, enabled) => {
    const { id, steps } = batchOf(await f.host.snapshot())
    assert.equal(steps[0].state, 'start')
    await f.host.submit({ action: 'cancel', id })
    await select(leaf, enabled)
  }
  const a = batchOf(await f.apply([run('quick', focus), run('counts', focus), run('counts', background)], names(['quick', 'counts'])))
  assert.deepEqual(a.steps.map(s => s.state), ['done', 'pending'])
  const b = batchOf(await f.apply([run('acp', 'topic:runtime'), run('byo', 'topic:runtime')], names(['acp', 'byo'])))
  f.driver.select = select
  f.inventory.quick = direct(false)
  const host = f.restart()
  assert.equal((await host.snapshot()).batches?.length, 2)
  const result = await host.submit(resume(a.id, ['counts']))
  assert.equal(item(result, 'quick').status, 'external-stop')
  assert.equal(item(result).actual, 'running')
  assert.deepEqual(item(result).requests, { [focus]: 'run', [background]: 'run' })
  assert.equal(batchOf(await host.snapshot()).id, b.id)
  assert.equal(f.inventory.byo, null)
  assert.deepEqual(f.writes, ['install quick', 'true quick', 'install acp', 'true acp', 'install counts', 'true counts'])
})

test('a failed member and its unstarted siblings survive, with stale authorizations invalidated by later edits', async t => {
  const f = fixture(t)
  const members = defaults['topic:workspace']
  const original = f.driver.install
  f.driver.install = async leaf => {
    if (leaf === 'preview') throw new Error('network')
    await original(leaf)
  }
  const failed = await f.apply(members.map(leaf => run(leaf, 'topic:workspace')), names(members))
  const { id, steps } = batchOf(failed)
  assert.equal(failed.error, 'failed')
  assert.deepEqual(steps.map(s => s.state), ['done', 'failed', 'pending', 'pending', 'pending'])
  f.driver.install = original
  const host = f.restart()
  assert.deepEqual(batchOf(await host.snapshot()), batchOf(failed))
  const edited = await host.submit({ action: 'apply', changes: [{ ...run('preview', 'topic:workspace', 1), demand: 'release' }] })
  assert.notEqual(batchOf(edited).id, id)
  assert.equal((await host.submit(resume(id, members.slice(1)))).error, 'stale')
  const result = await host.submit(resume(batchOf(edited).id, members.slice(2)))
  assert.equal(item(result, 'preview').status, 'idle')
  assert.deepEqual(f.writes, members.filter(leaf => leaf !== 'preview').flatMap(leaf => [`install ${leaf}`, `true ${leaf}`]))
})

test('recovery reconciles a lost checkpoint only for the expected provider and never writes through native overrides', async t => {
  for (const action of ['install', 'start'] as const) {
    for (const match of [true, false]) {
      const f = fixture(t)
      const file = join(f.dir, 'atlas-requests.json')
      const install = f.driver.install, select = f.driver.select
      let checkpoint = ''
      f.driver.install = async (leaf, prepare) => {
        prepare?.('direct')
        if (action === 'install') checkpoint = readFileSync(file, 'utf8')
        await install(leaf)
      }
      f.driver.select = async (leaf, enabled) => {
        if (action === 'start') checkpoint = readFileSync(file, 'utf8')
        await select(leaf, enabled)
      }
      await f.apply([run('counts', focus)], names(['counts']))
      writeFileSync(file, checkpoint)
      f.inventory.counts = { ...direct(action === 'start'), source: match ? 'direct' : 'changed' }
      const host = f.restart()
      const result = await host.snapshot()
      assert.deepEqual(f.writes, ['install counts', 'true counts'])
      if (!match) {
        assert.equal(item(result).status, 'source-changed')
        assert.equal(batchOf(result).steps[0].state, 'blocked')
        assert.equal((await host.submit(resume(batchOf(result).id))).error, 'stale')
      } else if (action === 'install') {
        assert.equal(batchOf(result).state, 'interrupted')
        assert.equal(item(result).status, 'start')
        assert.equal(item(await host.submit(resume(batchOf(result).id))).status, 'satisfied')
        assert.deepEqual(f.writes, ['install counts', 'true counts', 'true counts'])
      } else {
        assert.equal(item(result).status, 'satisfied')
        assert.deepEqual(result.batches, [])
      }
    }
  }
})

test('unloading the controller leaves a real interrupted checkpoint and prevents queued writes', async t => {
  const f = fixture(t)
  const install = f.driver.install
  f.driver.install = async (leaf, prepared) => {
    prepared?.('direct')
    await install(leaf)
    f.host.dispose()
  }
  const pending = f.apply([run('counts', focus), run('quick', focus)], names(['counts', 'quick']))
  const queued = f.apply([run('acp', 'topic:runtime')], names(['acp']))
  assert.equal((await pending).error, 'read-only')
  assert.equal((await queued).error, 'read-only')
  const host = f.restart()
  const recovered = await host.snapshot()
  assert.equal(batchOf(recovered).state, 'interrupted')
  assert.equal(item(recovered).status, 'start')
  assert.deepEqual(f.writes, ['install counts'])
  f.driver.install = install
  const result = await host.submit(resume(batchOf(recovered).id, ['quick']))
  assert.equal(batchOf(result).state, 'completed')
  assert.deepEqual(f.writes, ['install counts', 'true counts', 'install quick', 'true quick'])
})

test('restart requirement gates the entire batch until restart, including retry and changed stop approvals', async t => {
  const f = fixture(t)
  const first = await f.apply([run('counts', focus)], names(['counts']))
  const select = f.driver.select
  f.driver.select = async () => { throw new Error('restart-required') }
  const stopped = await f.apply([...first.undo!, run('quick', focus)], names(['quick']))
  const batch = batchOf(stopped)
  assert.equal(batch.state, 'restart-required')
  assert.deepEqual(batch.steps.map(s => s.state), ['restart-required', 'pending'])
  const command = resume(batch.id, ['quick'])
  assert.equal((await f.host.submit(command)).error, 'restart-required')
  assert.equal((await f.host.submit({ action: 'retry', leaf: 'quick', installs: command.installs })).error, 'restart-required')
  const boot = JSON.parse(readFileSync(join(f.dir, 'atlas-requests.json'), 'utf8')).batches[0].restartFrom
  const reloaded = createController(f.store, f.driver, () => true, boot)
  assert.equal((await reloaded.submit(command)).error, 'restart-required')
  f.driver.select = select
  const host = f.restart()
  assert.equal(batchOf(await host.snapshot()).state, 'interrupted')
  assert.equal((await host.submit(command)).error, 'confirmation')
  assert.deepEqual(f.writes, ['install counts', 'true counts'])
  assert.equal(batchOf(await host.submit({ ...command, stops: ['counts'] })).state, 'completed')
  assert.deepEqual(f.writes, ['install counts', 'true counts', 'false counts', 'install quick', 'true quick'])
})

test('malformed, overlapping and unknown journal entries never authorize operations or repair the file', async t => {
  const f = fixture(t)
  await f.apply([run('counts', focus)], names(['counts']))
  const file = join(f.dir, 'atlas-requests.json')
  const data = JSON.parse(readFileSync(file, 'utf8'))
  const step = { leaf: 'counts', state: 'pending' }
  const batch = { id: '1'.repeat(36), state: 'cancelled', steps: [step] }
  for (const batches of [null, [null], [{ ...batch, state: 'x' }], [{ ...batch, steps: [] }], [batch, batch],
    [{ ...batch, steps: [step, step] }], [{ ...batch, steps: [{ ...step, leaf: 'jobs' }] }],
    [{ ...batch, steps: [{ ...step, state: 'install' }] }], [{ ...batch, write: { leaf: 'jobs', action: 'install' } }]]) {
    const damaged = JSON.stringify({ ...data, batches })
    writeFileSync(file, damaged)
    assert.equal((await f.host.snapshot()).error, 'unverified')
    assert.equal((await f.host.submit(resume(batch.id))).error, 'unverified')
    assert.equal(readFileSync(file, 'utf8'), damaged)
  }
  assert.deepEqual(f.writes, ['install counts', 'true counts'])
})

test('requests left by the retired local reload member are dropped without touching other members', async t => {
  const f = fixture(t)
  await f.apply([run('counts', focus)], names(['counts']))
  const file = join(f.dir, 'atlas-requests.json')
  const data = JSON.parse(readFileSync(file, 'utf8'))
  const reload = { observed: { source: 'direct', active: true, rowDisabled: false }, requests: { 'topic:plugin': 'run' },
    revisions: { user: 2, 'topic:plugin': 1 } }
  const batch = { id: '1'.repeat(36), state: 'cancelled', steps: [{ leaf: 'reload', state: 'pending' }] }
  writeFileSync(file, JSON.stringify({ ...data, leaves: { ...data.leaves, reload }, batches: [batch] }))
  const host = f.restart()
  const result = await host.snapshot()
  assert.equal(result.error, undefined)
  assert.deepEqual(result.batches, [])
  assert.deepEqual(item(result).requests, { [focus]: 'run' })
  assert.ok(result.items.every(row => row.packageName !== '@miorin/dsh-local-plugin-reload'))
  const next = await host.submit({ action: 'apply', changes: [run('jobs', background)], installs: names(['jobs']) })
  assert.equal(next.error, undefined)
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(file, 'utf8')).leaves).sort(), ['counts', 'jobs'])
  assert.equal((await host.submit({ action: 'apply', changes: [{ ...run('jobs', background, 1), leaf: 'reload' }] })).error, 'invalid')
  // Only the retired member is dropped. Any other unknown member still protects the file.
  const damaged = JSON.stringify({ ...data, leaves: { ...data.leaves, reload, reloaded: reload } })
  writeFileSync(file, damaged)
  assert.equal((await f.restart().snapshot()).error, 'unverified')
  assert.equal(readFileSync(file, 'utf8'), damaged)
})

test('unknown owners, unrelated members, duplicate edits, invalid revisions and damaged data fail closed', async t => {
  const f = fixture(t)
  const c = run('counts', focus)
  for (const changes of [[{ ...c, owner: '__proto__' }], [{ ...c, leaf: 'acp' }], [{ ...c, demand: 'keep' }],
    [{ ...c, demand: 'release', revision: 1, paused: true }],
    [{ ...c, owner: 'topic:list', demand: 'release', paused: true }],
    [{ ...c, owner: 'topic:list', revision: 1, paused: true }],
    [c, c], [{ ...c, revision: -1 }], [{ ...c, revision: 0.5 }], [{ ...c, leaf: ['counts'] }]]) {
    assert.equal((await f.host.submit({ action: 'apply', changes })).error, 'invalid')
  }
  f.inventory.counts = 'conflict'
  assert.equal((await f.apply([c])).error, 'conflict')
  const file = join(f.dir, 'atlas-requests.json')
  const records = [
    { observed: null, requests: { user: 'run' }, revisions: {} },
    { observed: null, requests: {}, paused: true, revisions: { [focus]: 1 } },
    { observed: null, requests: { 'topic:list': 'run' }, paused: true, revisions: { 'topic:list': 1 } },
  ]
  for (const damaged of ['{', ...records.map(counts => JSON.stringify({ version: 1, leaves: { counts } }))]) {
    writeFileSync(file, damaged)
    assert.equal((await f.apply([c])).error, 'unverified')
    assert.equal(readFileSync(file, 'utf8'), damaged)
  }
  assert.deepEqual(f.writes, [])
})
