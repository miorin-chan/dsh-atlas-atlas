import assert from 'node:assert/strict'
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { apply } from '../index.js'
import { ROUTE } from '../lib/requests.js'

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
  const url = `https://fixture.invalid${ROUTE}`
  const post = (body: string, type = 'application/json') => route.fetch(new Request(url, { method: 'POST', body, headers: { 'Content-Type': type } }))
  assert.equal((await route!.fetch(new Request(url))).headers.get('Cache-Control'), 'no-store')
  const voice = [{ leaf: 'qwen', owner: 'topic:voice', demand: 'run', revision: 0 }]
  const missing = await post(JSON.stringify({ action: 'apply', changes: voice, installs: ['@miorin/dsh-qwen3-asr'] }))
  assert.equal((await missing.json()).error, 'voiceRequired')
  for (const response of [await post('{}', 'text/plain'), await post('{'), await post(' '.repeat(17000)), await post('{"action":"remove"}')]) {
    assert.equal(response.status, 400)
  }
  const changes = [{ leaf: 'acp', owner: 'topic:runtime', demand: 'run', revision: 0 }]
  assert.equal((await post(JSON.stringify({ action: 'preview', changes }))).status, 200)
  assert.equal((await post(JSON.stringify({ action: 'apply', changes }))).status, 409)
  assert.deepEqual(calls, [])
  const response = await post(JSON.stringify({ action: 'apply', changes, installs: [name], registry: 'https://wrong.invalid/' }))
  assert.equal((await response.json()).error, 'restart-required')
  assert.deepEqual(calls, [registry + encodeURIComponent(name), [`${name}@1.2.3`, {
    enabled: false, registry, saveExact: true, expected: { name, version: '1.2.3' },
  }]])
  const responseBody = await (await route!.fetch(new Request(url))).json()
  const [batch] = responseBody.batches
  assert.equal(batch.state, 'restart-required')
  assert.deepEqual(batch.steps, [{ leaf: 'acp', state: 'restart-required' }])
  assert.ok(!('write' in batch))
  const retry = await post(JSON.stringify({ action: 'resume', id: batch.id, installs: [name], stops: [] }))
  assert.equal((await retry.json()).error, 'restart-required')
  assert.equal(calls.length, 2)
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
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(command),
  }))).json()
  const preview = async () => (await post({ action: 'cleanup' })).cleanup
  assert.equal((await preview()).rows[0].reason, 'requested')
  await post({ action: 'apply', changes: [{ leaf: 'quick', owner: 'user', demand: 'release', revision: 1 }] })
  const { token } = await preview()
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
