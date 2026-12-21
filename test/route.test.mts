import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { apply } from '../index.js'
import { ATLAS_REQUEST_PROTOCOL, ROUTE } from '../lib/requests.js'

test('owner route validates JSON and resolves only the approved catalog entry against the host installation', async t => {
  const parent = realpathSync(tmpdir())
  const dir = mkdtempSync(join(parent, 'atlas-route-'))
  t.after(() => {
    assert.equal(realpathSync(dir), dir)
    assert.equal(dirname(dir), parent)
    assert.match(dir, /\/atlas-route-\w+$/)
    rmSync(dir, { recursive: true })
  })
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ version: '0.3.0-rc.4' }))
  const registry = 'https://fixture.invalid/'
  const name = '@miorin/dsh-acp-agents'
  const calls: unknown[] = []
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(url)
    return Response.json({ 'dist-tags': { latest: '1.2.3' }, versions: { '1.2.3': { name, version: '1.2.3', dsh: { bundle: {} }, engines: { dsh: '>=0.3.0-rc.4' } } } })
  })
  let route: { path: string; methods: string[]; fetch(request: Request): Promise<Response> }
  const scope = {
    on(event: string) { assert.equal(event, 'plugin-manager/operation') },
    get(service: string) { assert.equal(service, 'speechToText'); return undefined },
    profileContext: { dir, installAnchor: dir },
    connection: { fetch: { register(value: typeof route) { route = value } } },
    effect: (run: () => void) => run(),
    pluginManager: {
      listBundles: () => [], listPlugins: () => [], registries: () => ({ registry }),
      installBundle(...args: unknown[]) { calls.push(args); return { application: 'restart-required' } },
    },
  }
  apply({ inject: (_services: string[], run: (scope: object) => void) => run(scope) })
  assert.equal(route!.path, ROUTE)
  assert.deepEqual(route!.methods, ['GET', 'POST'])
  assert.equal(ATLAS_REQUEST_PROTOCOL, 2)
  const url = `https://fixture.invalid${ROUTE}`
  async function request(init?: RequestInit) {
    const response = await route.fetch(new Request(url, init))
    assert.equal(response.headers.get('Cache-Control'), 'no-store')
    const data = await response.json()
    assert.equal(data.protocol, ATLAS_REQUEST_PROTOCOL)
    return { status: response.status, data }
  }
  const post = (body: string, type = 'application/json') => request({ method: 'POST', body, headers: { 'Content-Type': type } })
  const submit = (command: object) => post(JSON.stringify({ protocol: ATLAS_REQUEST_PROTOCOL, ...command }))
  const initial = await request()
  assert.equal(initial.status, 200)
  assert.deepEqual(initial.data.items.filter(item => item.needsVoiceInput).map(item => item.leaf), ['qwen'])
  const voice = [{ leaf: 'qwen', owner: 'scenario:habits', demand: 'run', revision: 0 }]
  for (const action of ['preview', 'apply']) {
    const missing = await submit({ action, changes: voice, installs: ['@miorin/dsh-qwen3-asr'] })
    assert.equal(missing.status, 409)
    assert.equal(missing.data.error, 'voiceRequired')
    assert.deepEqual(missing.data.items, initial.data.items)
    assert.equal(missing.data.undo, undefined)
  }
  const changes = [{ leaf: 'acp', owner: 'topic:runtime', demand: 'run', revision: 0 }]
  const applyCommand = { action: 'apply', changes, installs: [name] }
  const invalid = { status: 400, data: { protocol: 2, items: [], error: 'invalid' } }
  for (const protocol of [undefined, null, false, 0, 1, 3, '2', { protocol: 2 }]) {
    assert.deepEqual(await post(JSON.stringify({ ...applyCommand, protocol })), invalid)
  }
  assert.deepEqual(await post(JSON.stringify({ ...applyCommand, protocol: 2 }), 'text/plain'), invalid)
  for (const body of ['{', 'null', '[]', ' '.repeat(17000), '{"protocol":2,"action":"remove"}']) {
    assert.deepEqual(await post(body), invalid)
  }
  assert.equal((await submit({ action: 'preview', changes })).status, 200)
  assert.equal((await submit({ action: 'apply', changes })).status, 409)
  assert.deepEqual(calls, [])
  const ledger = join(dir, 'atlas-requests.json')
  assert.equal(existsSync(ledger), false)
  assert.deepEqual(await request(), initial)
  const response = await submit({ ...applyCommand, registry: 'https://wrong.invalid/' })
  assert.equal(response.data.error, 'restart-required')
  assert.equal(existsSync(ledger), true)
  assert.deepEqual(calls, [registry + encodeURIComponent(name), [`${name}@1.2.3`, {
    enabled: false, registry, saveExact: true, expected: { name, version: '1.2.3' },
  }]])
  const [batch] = (await request()).data.batches
  assert.equal(batch.state, 'restart-required')
  assert.deepEqual(batch.steps, [{ leaf: 'acp', state: 'restart-required' }])
  assert.ok(!('write' in batch))
  const retry = await submit({ action: 'resume', id: batch.id, installs: [name], stops: [] })
  assert.equal(retry.data.error, 'restart-required')
  assert.equal(calls.length, 2)
  writeFileSync(ledger, '{')
  assert.deepEqual(await request(), { status: 409, data: { protocol: 2, items: [], error: 'unverified' } })
})

test('native management activity invalidates confirmations even when the bundle looks unchanged', async t => {
  const parent = realpathSync(tmpdir())
  const dir = mkdtempSync(join(parent, 'atlas-route-'))
  t.after(() => {
    assert.equal(realpathSync(dir), dir)
    assert.equal(dirname(dir), parent)
    assert.match(dir, /\/atlas-route-\w+$/)
    rmSync(dir, { recursive: true })
  })
  const name = '@miorin/dsh-workspace-switcher'
  const bundle = { name, version: '0.1.0', availability: 'profile', installed: true, enabled: false, official: false,
    optional: false, removable: true, source: 'link:/local', rows: [{ rowId: 'workspace-switcher', moduleName: name }], overrides: [] }
  let route: { fetch(request: Request): Promise<Response> }
  let notify: (operation: object) => void
  let calls = 0
  const scope = {
    on(event: string, callback: typeof notify) { assert.equal(event, 'plugin-manager/operation'); notify = callback },
    get() { return undefined }, profileContext: { dir }, effect: (run: () => void) => run(),
    connection: { fetch: { register(value: typeof route) { route = value } } },
    pluginManager: { listBundles: () => [bundle], listPlugins: () => [], removeBundle() { calls++ } },
  }
  apply({ inject: (_services: string[], run: (scope: object) => void) => run(scope) })
  const post = async (command: object) => (await route.fetch(new Request(`https://fixture.invalid${ROUTE}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ protocol: ATLAS_REQUEST_PROTOCOL, ...command }),
  }))).json()
  const preview = async () => (await post({ action: 'cleanup' })).cleanup
  assert.equal((await preview()).rows[0].reason, 'requested')
  await post({ action: 'apply', changes: [{ leaf: 'quick', owner: 'user', demand: 'release', revision: 1 }] })
  const { token } = await preview()
  assert.deepEqual(await post({ protocol: 1, action: 'remove', token, leaves: ['quick'] }),
    { protocol: 2, error: 'invalid', items: [] })
  assert.equal(calls, 0)
  const change = { id: 'first', reason: 'bundle', target: name }
  notify!({ ...change, phase: 'started' })
  assert.equal((await preview()).rows[0].reason, 'busy')
  notify!({ ...change, phase: 'settled', application: 'applied' })
  assert.equal((await post({ action: 'remove', token, leaves: ['quick'] })).error, 'stale')
  assert.equal((await preview()).rows[0].reason, 'ready')
  notify!({ ...change, id: 'second', target: '@miorin/dsh-session-unread', phase: 'unknown' })
  assert.equal((await preview()).rows[0].reason, 'ready')
  notify!({ ...change, id: 'third', phase: 'settled', application: 'restart-required' })
  assert.equal((await preview()).rows[0].reason, 'busy')
  const badge = { ...bundle, name: '@miorin/dsh-workspace-title-badge' }
  badge.rows = [{ rowId: 'workspace-title-badge', moduleName: badge.name }]
  scope.pluginManager.listBundles = () => [bundle, badge]
  await post({ action: 'apply', changes: [{ leaf: 'badge', owner: 'user', demand: 'release', revision: 1 }] })
  assert.equal((await preview()).rows[1].reason, 'ready')
  notify!({ ...change, id: 'fourth', target: null, phase: 'unknown' })
  assert.equal((await preview()).rows[1].reason, 'busy')
  assert.equal(calls, 0)
})
