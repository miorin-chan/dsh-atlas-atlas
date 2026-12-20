import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import type { ChangeResult } from '@deepseek-ai/dsh-plugin-manager'

// The host build inlines the driver. Exercise that module without exposing it on the plugin entry.
const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('../src/host/driver.ts', import.meta.url))],
  bundle: true, platform: 'node', format: 'esm', write: false,
})
const { createDriver }: typeof import('../src/host/driver.ts') = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
)

const name = '@miorin/dsh-workspace-switcher'
const row = { rowId: 'workspace-switcher', moduleName: name, entryId: 'include/workspace-switcher' }
const direct = {
  name, version: '0.1.4', source: 'link:/example', availability: 'profile',
  installed: true, enabled: true, rows: [row],
}
const active = { moduleName: name, entryId: row.entryId, enabled: true, fiberPhase: 'active' }

function fixture(bundles: object[], plugins: object[], application: ChangeResult['application'] = 'applied') {
  const calls: unknown[][] = []
  const manager = {
    async listBundles(...args: unknown[]) { calls.push(['bundles', ...args]); return bundles },
    async listPlugins() { calls.push(['plugins']); return plugins },
    async removeBundle(...args: unknown[]) { calls.push(['remove', ...args]); return { application } },
    async installBundle(...args: unknown[]) { calls.push(['install', ...args]); return { application } },
    async setBundleEnabled(...args: unknown[]) { calls.push(['select', ...args]); return { application } },
  } as unknown as Parameters<typeof createDriver>[0]
  return { calls, manager, driver: createDriver(manager, pkg => `/local/${pkg}`) }
}

test('one full host inventory resolves all members, including the distinct quick search row', async () => {
  const { calls, driver } = fixture([direct], [active])
  const { quick, ...missing } = await driver.read()
  assert.deepEqual(calls, [['bundles'], ['plugins']])
  assert.equal(Object.keys(missing).length, 53)
  assert.ok(Object.values(missing).every(value => value === null))
  assert.ok(quick && typeof quick === 'object')
  assert.equal(quick.active, true)
  assert.equal(quick.rowDisabled, false)
  for (const replacement of [{ version: '0.1.5' }, { source: 'link:/another' }]) {
    const changed = await fixture([{ ...direct, ...replacement }], [active]).driver.read()
    assert.ok(changed.quick && typeof changed.quick === 'object')
    assert.notEqual(changed.quick.source, quick.source)
  }
})

for (const [leaf, id, rowId] of [
  ['quick', 'dsh-workspace-switcher', 'workspace-switcher'],
  ['badge', 'dsh-workspace-title-badge', 'workspace-title-badge'],
  ['preset', 'dsh-workspace-default-preset', 'workspace-default-preset'],
  ['agentPreset', 'dsh-agent-preset-switch', 'dsh-preset-switch'],
  ['atelier', 'dsh-repo-atelier', 'dsh-vcs-panel'],
  ['qwen', 'dsh-qwen3-asr', 'qwen3-asr-1.7b'],
] as const) test(`${id} requires the standalone ${rowId} row and detects a competing provider`, async () => {
  const name = `@miorin/${id}`
  const row = { rowId, moduleName: name, entryId: `include/${rowId}` }
  const bundle = { ...direct, name, rows: [row] }
  const plugin = { ...active, moduleName: name, entryId: row.entryId }
  const result = (await fixture([bundle], [plugin]).driver.read())[leaf]
  assert.ok(result && typeof result === 'object' && result.active)
  const invalid = { ...bundle, rows: [{ ...row, rowId: id }] }
  assert.equal((await fixture([invalid], [plugin]).driver.read())[leaf], 'unverified')
  const other = { ...bundle, name: 'other', rows: [{ ...row, moduleName: 'other' }] }
  assert.equal((await fixture([bundle, other], [plugin]).driver.read())[leaf], 'conflict')
})

test('bundle off and native row off are distinct and preserve the same install identity', async () => {
  const disabled = await fixture([{ ...direct, enabled: false }], []).driver.read()
  const override = await fixture([direct], [{ ...active, enabled: false, fiberPhase: null }]).driver.read()
  assert.ok(disabled.quick && typeof disabled.quick === 'object')
  assert.equal(disabled.quick.active, false)
  assert.equal(disabled.quick.rowDisabled, false)
  assert.deepEqual(override.quick, { ...disabled.quick, rowDisabled: true })
})

test('only selected other providers conflict, even past 100 packages or with no running row', async () => {
  const others = Array.from({ length: 110 }, (_, i) => ({ name: `other-${i}`, enabled: true, rows: [] }))
  for (const otherRow of [{ ...row, moduleName: 'other' }, { ...row, rowId: 'other' }]) {
    const provider = { name: 'provider', enabled: true, rows: [otherRow] }
    assert.equal((await fixture([...others, provider], []).driver.read()).quick, 'conflict')
    assert.equal((await fixture([{ ...provider, enabled: false }], []).driver.read()).quick, null)
  }
})

test('broken declarations, missing runtime entries and stale activations cannot authorize changes', async () => {
  for (const [bundles, plugins] of [
    [[direct], []], [[], [active]], [[{ ...direct, enabled: false }], [active]],
    [[direct], [active, active]], [[direct], [{ ...active, entryId: 'wrong' }]],
    [[direct], [{ ...active, fiberPhase: 'failed' }]], [[direct], [{ ...active, fiberPhase: null }]],
    [[{ ...direct, error: { code: 'incompatible-version' } }], [active]],
    [[{ ...direct, source: undefined }], [active]], [[{ ...direct, version: undefined }], [active]],
    [[{ ...direct, rows: [] }], [active]], [[{ ...direct, rows: [row, row] }], [active]],
    [[{ ...direct, rows: [{ ...row, rowId: 'dsh-workspace-switcher' }] }], [active]],
  ]) {
    const { calls, driver } = fixture(bundles, plugins)
    assert.equal((await driver.read()).quick, 'unverified')
    assert.deepEqual(calls, [['bundles'], ['plugins']])
  }
})

const stopped = { ...direct, enabled: false, official: false, optional: false, removable: true, overrides: [],
  rows: [{ rowId: row.rowId, moduleName: name }] }

test('cleanup passes only a confirmed catalog package to the native profile manager', async () => {
  for (const spec of [{ source: 'link:/example' }, { source: 'file:/example' }, { source: `${name}@0.1.4`, update: 'registry' }]) {
    const { calls, driver } = fixture([{ ...stopped, ...spec }], [])
    const { quick } = await driver.read()
    assert.ok(quick && typeof quick === 'object')
    assert.equal(quick.removal, 'update' in spec ? 'registry' : 'local')
    await driver.remove('quick', quick, () => { calls.push(['authorize']) })
    assert.deepEqual(calls, [['bundles'], ['plugins'], ['bundles'], ['plugins'], ['authorize'], ['remove', name]])
  }
})

test('cleanup refuses new providers, live entries, foreign patches, unsupported sources and protected dependencies', async () => {
  const { quick } = await fixture([stopped], []).driver.read()
  assert.ok(quick && typeof quick === 'object' && quick.removal)
  for (const bundles of [
    [stopped, stopped], [stopped, { name: 'other', rows: [], enabled: true, overrides: [row.rowId] }],
    ...[{ enabled: true }, { removable: false }, { official: true }, { optional: true }, { readOnlyReason: 'management-required' },
      { availability: 'installation' }, { source: 'file:../other' }, { source: `${name}@npm:other` }, { source: 'link:/another' },
      { version: '1.0.0' }, { rows: [row] }, { overrides: ['other'] }, { installed: false }].map(change => [{ ...stopped, ...change }]),
  ]) {
    const { driver, calls } = fixture(bundles, [])
    await assert.rejects(driver.remove('quick', quick, () => assert.fail()), { message: 'unverified' })
    assert.deepEqual(calls, [['bundles'], ['plugins']])
  }
  const { driver, calls } = fixture([stopped], [active])
  await assert.rejects(driver.remove('quick', quick, () => assert.fail()), { message: 'unverified' })
  assert.deepEqual(calls, [['bundles'], ['plugins']])
})

test('install uses the host target and compatibility checks without activation, exemptions or removal', async () => {
  const { calls, driver } = fixture([], [])
  await driver.install('quick')
  assert.deepEqual(calls.splice(0), [['bundles'], ['plugins'], ['install', `/local/${name}`, { enabled: false }]])
  await driver.select('quick', true)
  await driver.select('quick', false)
  assert.deepEqual(calls, [['select', name, true], ['select', name, false]])
})

test('the resolved registry and version travel together and a rejected lookup never installs', async () => {
  const { calls, manager } = fixture([], [])
  const registry = 'https://registry.example.org/'
  const driver = createDriver(manager, async pkg => {
    if (pkg !== name) throw new Error('no-compatible-version')
    return { spec: `${pkg}@0.1.4`, registry }
  })
  const prepared: string[] = []
  await driver.install('quick', source => prepared.push(source))
  await assert.rejects(driver.install('jobs'), { message: 'no-compatible-version' })
  assert.deepEqual(calls, [['bundles'], ['plugins'], ['install', `${name}@0.1.4`, {
    enabled: false, registry, saveExact: true, expected: { name, version: '0.1.4' },
  }]])
  const { quick } = await fixture([{ ...direct, source: `${name}@0.1.4` }], [active]).driver.read()
  assert.ok(quick && typeof quick === 'object')
  assert.deepEqual(prepared, [quick.source])
  const wrong = createDriver(manager, async () => ({ spec: 'other@0.1.4', registry }))
  await assert.rejects(wrong.install('quick'), { message: 'unverified' })
  assert.equal(calls.filter(([name]) => name === 'install').length, 1)
})

test('a direct install or competing provider during registry resolution blocks the package write', async () => {
  for (const [bundle, message] of [
    [{ ...direct, enabled: false }, 'unverified'],
    [{ ...direct, name: 'other' }, 'conflict'],
  ] as const) {
    const bundles: object[] = []
    const { calls, manager } = fixture(bundles, [])
    const driver = createDriver(manager, async pkg => {
      bundles.push(bundle)
      return { spec: `${pkg}@0.1.4`, registry: 'https://registry.example.org/' }
    })
    await assert.rejects(driver.install('quick'), { message })
    assert.deepEqual(calls, [['bundles'], ['plugins']])
  }
})

test('saved changes that were not applied surface the exact host outcome', async () => {
  for (const application of ['failed', 'restart-required', 'overridden', 'cancelled'] as const) {
    const { calls, driver } = fixture([], [], application)
    await assert.rejects(driver.install('quick'), { message: application })
    await assert.rejects(driver.select('quick', true), { message: application })
    assert.deepEqual(calls, [['bundles'], ['plugins'], ['install', `/local/${name}`, { enabled: false }], ['select', name, true]])
  }
})

const registry = 'https://fixture.invalid/'
const remote = { ...direct, source: `${name}@0.1.4`, update: 'registry' }

test('an incompatible manifest is identifiable only by its own registry diagnostic and no live row', async () => {
  const error = { code: 'incompatible-version', incompatible: [{ name, version: remote.version }] }
  const skipped = { ...remote, error, rows: [] }
  const { quick } = await fixture([skipped], []).driver.read()
  assert.ok(quick && typeof quick === 'object' && quick.registry && quick.incompatible && quick.active)
  assert.equal((await fixture([skipped], [active]).driver.read()).quick, 'unverified')
  assert.equal((await fixture([{ ...skipped, version: '3.0.0' }], []).driver.read()).quick, 'unverified')
})

test('upgrades use the native registry operation, exact restoration and restart reporting', async () => {
  const { manager } = fixture([remote], [active])
  const driver = createDriver(manager, async () => ({ spec: `${name}@1.0.0`, registry }))
  const { quick } = await driver.read()
  assert.ok(quick && typeof quick === 'object')
  const target = await driver.resolve('quick')
  assert.deepEqual(target, { version: '1.0.0', registry })
  const steps: string[] = []
  manager.updateBundle = async (...args) => {
    assert.deepEqual(args, [name, '1.0.0', { registry }])
    return { result: { application: 'failed' }, restore: { application: 'restart-required' } }
  }
  await assert.rejects(driver.replace('quick', quick, target, (_, phase) => steps.push(phase)), /restart-required/)
  assert.deepEqual(steps, ['remove', 'restore'])
  await assert.rejects(driver.replace('quick', { ...quick, source: 'changed' }, target, assert.fail), /unverified/)
})

test('downgrades preserve selection and never remove on general refusal or overwrite a newcomer', async () => {
  for (const outcome of ['startup', 'refused', 'applied', 'failed', 'foreign']) {
    const bundles = [{ ...remote, enabled: false }]
    const { driver, manager } = fixture(bundles, [])
    const { quick } = await driver.read()
    assert.ok(quick && typeof quick === 'object')
    const writes: string[] = []
    manager.installBundle = async (spec, options) => {
      const version = spec.slice(name.length + 1)
      assert.deepEqual(options, { enabled: false, expected: { name, version }, saveExact: true, registry })
      writes.push(version)
      if (writes.length === 1) {
        if (outcome === 'startup') return { application: 'restart-required' }
        return { application: 'failed', error: { code: outcome === 'refused' ? 'operation-error' : 'already-installed' } }
      }
      if (outcome === 'foreign') bundles.push({ ...remote, source: 'link:/other', enabled: false })
      if (version === '0.1.3' && outcome !== 'applied') return { application: 'failed' }
      return { application: 'applied' }
    }
    manager.removeBundle = async pkg => {
      assert.equal(pkg, name)
      writes.push('remove')
      bundles.pop()
      return { application: 'applied' }
    }
    const task = driver.replace('quick', quick, { version: '0.1.3', registry }, () => {})
    if (outcome === 'applied') await task
    else await assert.rejects(task, outcome === 'startup' ? /restart-required/ : /failed/)
    assert.deepEqual(writes, ['startup', 'refused'].includes(outcome) ? ['0.1.3'] :
      ['0.1.3', 'remove', '0.1.3', ...outcome === 'failed' ? ['0.1.4'] : []])
  }
})
