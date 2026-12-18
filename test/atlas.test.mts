import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  ATLAS_BUNDLES,
  PACKAGE,
  canUninstallAtlas,
  listAllBundles,
  setAtlasEnabled,
  uninstallAtlas,
  type Manager,
} from '../lib/atlas.js'
import {
  ALIGNMENT_ROUTE,
  buildAlignmentPlan,
  compareSemver,
  deriveDshTrainTag,
  executeAlignmentChanges,
  resolveAtlasInstallTarget,
  resolveRegistryList,
  resolveTargetVersion,
  satisfiesDshRange,
  type AlignmentChangeItem,
  type AlignmentManager,
} from '../lib/alignment.js'
import { discoverInstalledAggregates, readDshRuntimeVersion } from '../lib/discover-aggregates.js'
import { apply as applyHost } from '../index.js'

const workspace = ATLAS_BUNDLES.workspace
const success = <T>(value: T) => ({ ok: true as const, value })
const applied = success({ application: 'applied' as const, changed: true })
const newBundle = (name: string, options: Record<string, unknown> = {}) => ({
  name, installed: true, availability: 'profile', enabled: false, removable: true, optional: false, overrides: [], rows: [], ...options,
})

function fixture(others: Array<Record<string, unknown>> = []) {
  const profile = new Map([newBundle(PACKAGE, { enabled: true }), ...others].map(bundle => [bundle.name as string, bundle]))
  const writes: unknown[][] = []
  const manager = {
    listBundles: async (...args: unknown[]) => {
      if (args.length !== 1) {
        throw new Error(`client api: pluginManager/listBundles expected 1 argument(s), got ${args.length}`)
      }
      assert.deepEqual(args[0], {})
      return success([...profile.values()])
    },
    async installBundle(spec: string, options?: Record<string, unknown>) {
      writes.push(['install', spec, options])
      const name = (options?.expected as { name?: string } | undefined)?.name ?? spec
      profile.set(name, newBundle(name, {
        source: spec,
        rows: [{ rowId: name === workspace ? 'workspace-switcher' : name }],
      }))
      return applied
    },
    async setBundleEnabled(name: string, enabled: boolean) {
      writes.push(['set', name, enabled])
      profile.set(name, { ...profile.get(name)!, enabled })
      return applied
    },
    async removeBundle(name: string) {
      writes.push(['remove', name])
      profile.delete(name)
      return applied
    },
  } as unknown as Manager & { installBundle: (...args: any[]) => Promise<any>; setBundleEnabled: (...args: any[]) => Promise<any>; removeBundle: (...args: any[]) => Promise<any> }
  return { manager, profile, writes }
}

const ignoreProgress = () => {}

test('installs and enables each missing Atlas from the npm registry and reuses it on the next enable', async () => {
  assert.deepEqual(Object.keys(ATLAS_BUNDLES), ['workspace', 'session', 'list', 'continuity', 'visual', 'plugin', 'mobile', 'runtime', 'voice'])
  assert.equal(ATLAS_BUNDLES.list, '@miorin/dsh-atlas-list')
  assert.equal(ATLAS_BUNDLES.runtime, '@miorin/dsh-atlas-runtime')
  assert.equal(ATLAS_BUNDLES.voice, '@miorin/dsh-atlas-voice')
  const { manager, profile, writes } = fixture()
  const registryAtlases = Object.entries(ATLAS_BUNDLES) as Array<[keyof typeof ATLAS_BUNDLES, string]>
  for (const [atlas, name] of registryAtlases) {
    const stages: string[] = []
    assert.equal(await setAtlasEnabled(manager, atlas, true, stage => stages.push(stage)), undefined)
    assert.deepEqual(stages, ['installing', 'enabling'])
    assert.equal(profile.get(name)!.enabled, true)
    assert.equal(await setAtlasEnabled(manager, atlas, false, ignoreProgress), undefined)
    assert.equal(profile.get(name)!.installed, true)
    assert.equal(profile.get(name)!.enabled, false)
    assert.equal(await setAtlasEnabled(manager, atlas, true, ignoreProgress), undefined)
    assert.deepEqual(writes.splice(0), [
      ['install', name, { registry: 'https://registry.npmjs.org/', saveExact: true, enabled: false }],
      ['set', name, true], ['set', name, false], ['set', name, true],
    ])
  }
  assert.equal(profile.get(PACKAGE)!.enabled, true)
  assert.ok(registryAtlases.every(([, name]) => profile.get(name)!.enabled))
})

test('toggles existing locally linked Continuity, Visual, and Voice without changing sources', async () => {
  for (const [atlas, name, dir] of [
    ['continuity', '@miorin/dsh-atlas-continuity', 'dsh-atlas-continuity'],
    ['visual', '@miorin/dsh-atlas-visual', 'dsh-atlas-visual'],
    ['voice', '@miorin/dsh-atlas-voice', 'dsh-atlas-voice'],
  ] as const) {
    const { manager, profile, writes } = fixture()
    assert.equal(ATLAS_BUNDLES[atlas], name)
    const existing = newBundle(name, { source: `link:/atlas/${dir}` })
    profile.set(name, existing)
    assert.equal(await setAtlasEnabled(manager, atlas, true, ignoreProgress), undefined)
    assert.equal(await setAtlasEnabled(manager, atlas, false, ignoreProgress), undefined)
    assert.equal(profile.get(name)!.source, existing.source)
    assert.deepEqual(writes, [['set', name, true], ['set', name, false]])
  }
})

test('reports row conflict when enabling Visual while a standalone member is enabled', async () => {
  const visual = ATLAS_BUNDLES.visual
  const standalone = newBundle('@miorin/dsh-claudelike-ui', { enabled: true, rows: [{ rowId: 'dsh-claudelike-ui' }] })
  const { manager, profile, writes } = fixture([
    newBundle(visual, { rows: [{ rowId: 'dsh-claudelike-ui' }, { rowId: 'dsh-peak-pricing-sidebar' }] }),
    standalone,
  ])
  assert.deepEqual(await setAtlasEnabled(manager, 'visual', true, ignoreProgress), {
    kind: 'conflict',
    bundle: '@miorin/dsh-claudelike-ui',
    row: 'dsh-claudelike-ui',
  })
  assert.equal(profile.get(visual)!.enabled, false)
  assert.deepEqual(writes, [])
})

test('reports row conflict when enabling Voice while a standalone member is enabled', async () => {
  const voice = ATLAS_BUNDLES.voice
  const standalone = newBundle('@miorin/dsh-qwen3-asr', { enabled: true, rows: [{ rowId: 'qwen3-asr-1.7b' }] })
  const { manager, profile, writes } = fixture([
    newBundle(voice, { rows: [{ rowId: 'qwen3-asr-1.7b' }, { rowId: 'dsh-dictation-refine' }] }),
    standalone,
  ])
  assert.deepEqual(await setAtlasEnabled(manager, 'voice', true, ignoreProgress), {
    kind: 'conflict',
    bundle: '@miorin/dsh-qwen3-asr',
    row: 'qwen3-asr-1.7b',
  })
  assert.equal(profile.get(voice)!.enabled, false)
  assert.deepEqual(writes, [])
})

test('keeps standalone Continuity members untouched until their bundle selections are off', async () => {
  const continuity = ATLAS_BUNDLES.continuity
  const rows = [{ rowId: 'dsh-vcs-panel' }, { rowId: 'dsh-sideby-note' }, { rowId: 'dsh-resonance' }]
  const standalone = [
    newBundle('@miorin/dsh-repo-atelier', { enabled: true, rows: [rows[0]] }),
    newBundle('@miorin/dsh-vcs-panel', { enabled: true, rows: [rows[0]] }),
    newBundle('@miorin/dsh-sideby-note', { enabled: true, rows: [rows[1]] }),
    newBundle('@miorin/dsh-resonance', { enabled: true, rows: [rows[2]] }),
  ]
  const { manager, profile, writes } = fixture([newBundle(continuity, { rows }), ...standalone])
  for (const member of standalone) {
    assert.deepEqual(await setAtlasEnabled(manager, 'continuity', true, ignoreProgress), { kind: 'continuityConflict' })
    assert.equal(profile.get(member.name as string), member)
    assert.equal(profile.get(continuity)!.enabled, false)
    assert.deepEqual(writes, [])
    profile.set(member.name as string, { ...member, enabled: false })
  }
  assert.equal(await setAtlasEnabled(manager, 'continuity', true, ignoreProgress), undefined)
  assert.deepEqual(writes, [['set', continuity, true]])
})

test('toggles a locally linked List Atlas without installing from npm', async () => {
  const list = ATLAS_BUNDLES.list
  const { manager, profile, writes } = fixture([newBundle(list, { source: 'link:/atlas/dsh-atlas-list' })])
  assert.equal(await setAtlasEnabled(manager, 'list', true, ignoreProgress), undefined)
  assert.equal(profile.get(list)!.enabled, true)
  assert.equal(await setAtlasEnabled(manager, 'list', false, ignoreProgress), undefined)
  assert.equal(profile.get(list)!.enabled, false)
  assert.deepEqual(writes, [['set', list, true], ['set', list, false]])
})

test('only uninstalls the requested installed, disabled, removable Atlas', async () => {
  const entry = newBundle(workspace, { removable: true, source: 'link:/work/dsh-atlas-workspace' })
  const unrelated = newBundle(ATLAS_BUNDLES.list, { enabled: true })
  const { manager, profile, writes } = fixture([entry, unrelated])
  assert.equal(canUninstallAtlas(entry as never), true)
  for (const invalid of [
    { ...entry, enabled: true }, { ...entry, installed: false },
    { ...entry, removable: false }, { ...entry, readOnlyReason: 'management-required' }, undefined,
  ]) {
    if (invalid === undefined) profile.delete(workspace)
    else profile.set(workspace, invalid)
    assert.equal(canUninstallAtlas(invalid as never), false)
    assert.deepEqual(await uninstallAtlas(manager, 'workspace'), { kind: 'uninstallUnavailable' })
    assert.equal(profile.get(workspace), invalid)
    assert.deepEqual(writes, [])
  }
  profile.set(workspace, entry)
  assert.equal(await uninstallAtlas(manager, 'workspace'), undefined)
  assert.deepEqual(writes, [['remove', workspace]])
  assert.equal(profile.has(workspace), false)
  assert.equal(profile.get(ATLAS_BUNDLES.list), unrelated)
  assert.equal(profile.get(PACKAGE)!.enabled, true)
})

test('reports the DSH diagnosis when uninstalling fails', async () => {
  const entry = newBundle(workspace, { removable: true })
  const { manager, profile } = fixture([entry])
  manager.removeBundle = async () => success({ application: 'failed', error: { code: 'bundle-in-use' } })
  assert.deepEqual(await uninstallAtlas(manager, 'workspace'), { kind: 'uninstallFailed', detail: 'bundle-in-use' })
  assert.equal(profile.get(workspace), entry)
})

test('reports missing files for a declared dependency without replacing it', async () => {
  const entry = newBundle(workspace, { availability: 'missing' })
  const { manager, profile, writes } = fixture([entry])
  assert.deepEqual(await setAtlasEnabled(manager, 'workspace', true, ignoreProgress), { kind: 'bundleMissing' })
  assert.deepEqual(writes, [])
  assert.deepEqual(profile.get(workspace), entry)
})

test('reuses the bundle installed by a concurrent operation', async () => {
  const { manager, profile, writes } = fixture()
  manager.installBundle = async () => {
    profile.set(workspace, newBundle(workspace))
    return success({ application: 'failed', changed: false, error: { code: 'already-installed' } })
  }
  assert.equal(await setAtlasEnabled(manager, 'workspace', true, ignoreProgress), undefined)
  assert.deepEqual(writes, [['set', workspace, true]])
})

test('leaves an installed dependency off when an active bundle already owns one of its row IDs', async () => {
  const member = newBundle('some-other-bundle', { enabled: true, rows: [{ rowId: 'workspace-switcher' }] })
  const { manager, profile, writes } = fixture([member])
  const notice = await setAtlasEnabled(manager, 'workspace', true, ignoreProgress)
  assert.deepEqual(notice, { kind: 'conflict', bundle: member.name, row: 'workspace-switcher' })
  assert.equal(profile.get(workspace)!.installed, true)
  assert.equal(profile.get(workspace)!.enabled, false)
  assert.equal(profile.get(member.name as string)!.enabled, true)
  assert.deepEqual(writes.map(([operation]) => operation), ['install'])
})

test('surfaces npm installation failure and skips enablement', async () => {
  const { manager, profile, writes } = fixture()
  manager.installBundle = async () => success({ application: 'failed', error: { diagnostic: 'registry unavailable' } })
  const notice = await setAtlasEnabled(manager, 'workspace', true, ignoreProgress)
  assert.deepEqual(notice, { kind: 'installFailed', detail: 'registry unavailable' })
  assert.deepEqual(writes, [])
  assert.equal(profile.has(workspace), false)
})

test('restores selection when enablement fails after saving and keeps the package installed', async () => {
  const { manager, profile, writes } = fixture([newBundle(workspace)])
  const set = manager.setBundleEnabled.bind(manager)
  manager.setBundleEnabled = async (name: string, enabled: boolean) => {
    const result = await set(name, enabled)
    return enabled ? success({ application: 'failed', changed: true, error: { diagnostic: 'duplicate row' } }) : result
  }
  const notice = await setAtlasEnabled(manager, 'workspace', true, ignoreProgress)
  assert.deepEqual(notice, { kind: 'enableFailed', detail: 'duplicate row' })
  assert.equal(profile.get(workspace)!.installed, true)
  assert.equal(profile.get(workspace)!.enabled, false)
  assert.deepEqual(writes, [['set', workspace, true], ['set', workspace, false]])
})

test('reports when a saved selection needs restart', async () => {
  const { manager } = fixture([newBundle(workspace)])
  manager.setBundleEnabled = async () => success({ application: 'restart-required', changed: true })
  assert.deepEqual(await setAtlasEnabled(manager, 'workspace', true, ignoreProgress), { kind: 'restart' })
})

test('preserves existing npm registry source when toggling an installed Atlas', async () => {
  const existing = newBundle(workspace, { source: `${workspace}@0.1.0`, update: 'registry', version: '0.1.0', enabled: false })
  const { manager, profile, writes } = fixture([existing])
  assert.equal(await setAtlasEnabled(manager, 'workspace', true, ignoreProgress), undefined)
  assert.equal(await setAtlasEnabled(manager, 'workspace', false, ignoreProgress), undefined)
  assert.equal(profile.get(workspace)!.source, `${workspace}@0.1.0`)
  assert.deepEqual(writes, [['set', workspace, true], ['set', workspace, false]])
})

test('discovers installed enabled and disabled dsh.aggregate bundles from profile and link paths', async t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'atlas-discover-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))

  const profileDir = join(root, 'profile')
  const linkedCustom = join(root, 'local-custom')
  const registryCustom = join(profileDir, 'node_modules', '@third', 'reg-agg')
  const standaloneDir = join(profileDir, 'node_modules', '@third', 'plain-plugin')
  const emptyAggDir = join(profileDir, 'node_modules', '@third', 'empty-agg')
  const managerDir = join(profileDir, 'node_modules', '@miorin', 'dsh-atlas-atlas')

  mkdirSync(linkedCustom, { recursive: true })
  mkdirSync(registryCustom, { recursive: true })
  mkdirSync(standaloneDir, { recursive: true })
  mkdirSync(emptyAggDir, { recursive: true })
  mkdirSync(managerDir, { recursive: true })

  writeFileSync(join(linkedCustom, 'package.json'), JSON.stringify({
    name: '@local/custom-bundle',
    version: '0.1.0',
    dsh: { aggregate: { version: 1, plugins: ['@local/a', '@local/b'] } },
  }))
  writeFileSync(join(registryCustom, 'package.json'), JSON.stringify({
    name: '@third/reg-agg',
    version: '0.2.0',
    dsh: { aggregate: { version: 1, plugins: ['@third/x', '@third/y', '@third/z'] } },
  }))
  writeFileSync(join(standaloneDir, 'package.json'), JSON.stringify({
    name: '@third/plain-plugin',
    version: '0.1.0',
    dsh: { client: { platform: 'web' } },
  }))
  writeFileSync(join(emptyAggDir, 'package.json'), JSON.stringify({
    name: '@third/empty-agg',
    version: '0.1.0',
    dsh: { aggregate: { version: 1, plugins: [] } },
  }))
  writeFileSync(join(managerDir, 'package.json'), JSON.stringify({
    name: '@miorin/dsh-atlas-atlas',
    version: '0.2.1',
    dsh: { aggregate: { version: 1, plugins: ['@miorin/fake'] } },
  }))

  const discovered = await discoverInstalledAggregates({
    async listBundles() {
      return [
        { name: PACKAGE, installed: true, availability: 'profile', enabled: true, source: `${PACKAGE}@0.2.1`, rows: [] },
        { name: '@local/custom-bundle', installed: true, availability: 'profile', enabled: false, source: `link:${linkedCustom}`, rows: [] },
        { name: '@third/reg-agg', installed: true, availability: 'profile', enabled: true, source: '@third/reg-agg@0.2.0', rows: [] },
        { name: '@third/plain-plugin', installed: true, availability: 'profile', enabled: true, source: '@third/plain-plugin@0.1.0', rows: [] },
        { name: '@third/empty-agg', installed: true, availability: 'profile', enabled: true, source: '@third/empty-agg@0.1.0', rows: [] },
        { name: '@third/relative-link', installed: true, availability: 'profile', enabled: true, source: 'link:../rel', rows: [] },
        { name: '@third/missing-files', installed: true, availability: 'missing', enabled: false, source: '@third/missing-files@0.1.0', rows: [] },
      ] as never
    },
  }, profileDir)

  assert.deepEqual(discovered, [
    { packageName: '@local/custom-bundle', memberCount: 2 },
    { packageName: '@third/reg-agg', memberCount: 3 },
  ])
})

test('bundles companion @miorin/dsh-atlas-profile in cordis.patch.yml without adding third-party runtime deps', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    dependencies?: Record<string, string>
  }
  const patch = readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
  assert.deepEqual(Object.keys(pkg.dependencies ?? {}), ['@miorin/dsh-atlas-profile'])
  assert.match(patch, /- id:\s*dsh-atlas-atlas\b/)
  assert.match(patch, /- id:\s*dsh-atlas-profile\b/)
  assert.match(patch, /name:\s*['"]@miorin\/dsh-atlas-profile['"]/)
})

test('evaluates SemVer prerelease ordering, DSH release train tags, and engines.dsh ranges', () => {
  assert.ok(compareSemver('0.2.3-0', '0.2.3-alpha.4') < 0)
  assert.ok(compareSemver('0.2.3-alpha.4', '0.2.3-rc.1') < 0)
  assert.ok(compareSemver('0.2.3-rc.1', '0.2.3') < 0)
  assert.equal(compareSemver('0.2.2-rc.5', '0.2.2-rc.5'), 0)

  assert.equal(deriveDshTrainTag('0.2.2-rc.5'), 'dsh-0.2.2')
  assert.equal(deriveDshTrainTag('0.2.3-alpha.4'), 'dsh-0.2.3')
  assert.equal(deriveDshTrainTag('0.2.3'), 'dsh-0.2.3')
  assert.equal(deriveDshTrainTag('1.2.4'), 'dsh-1.2')
  assert.equal(deriveDshTrainTag('invalid'), undefined)

  assert.equal(satisfiesDshRange('0.2.2-rc.5', '>=0.2.2-rc.5 <0.2.3-0'), true)
  assert.equal(satisfiesDshRange('0.2.3-alpha.4', '>=0.2.2-rc.5 <0.2.3-0'), false)
  assert.equal(satisfiesDshRange('0.2.3-alpha.4', '>=0.2.3-alpha.4 <0.2.4-0'), true)
  assert.equal(satisfiesDshRange('0.2.4-alpha.1', '>=0.2.3-alpha.4 <0.2.4-0'), false)
  assert.equal(satisfiesDshRange('0.2.3', '>=0.2.2-rc.5 <0.2.3-0 || >=0.2.3-alpha.4 <0.2.4-0'), true)
  assert.equal(satisfiesDshRange('0.2.3', ''), false)
  assert.equal(satisfiesDshRange('0.2.3', '>=bad'), false)
})

test('resolves target version via authoritative DSH dist-tag first, then compatible engines.dsh fallback', () => {
  const packument = {
    'dist-tags': {
      latest: '0.2.1',
      'dsh-0.2.2': '0.2.1',
      'dsh-0.2.3': '0.3.0-alpha.1',
    },
    versions: {
      '0.2.1': { engines: { dsh: '>=0.2.2-rc.5 <0.2.3-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } },
      '0.2.2': { deprecated: 'broken', engines: { dsh: '>=0.2.2-rc.5 <0.2.3-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } },
      '0.3.0-alpha.1': { engines: { dsh: '>=0.2.3-alpha.4 <0.2.4-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } },
      '0.3.0-alpha.2': { engines: { dsh: '>=0.2.3-alpha.4 <0.2.4-0' }, dsh: { client: {} } },
    },
  }
  assert.equal(resolveTargetVersion(packument, '0.2.3-alpha.4'), '0.3.0-alpha.1')
  assert.equal(resolveTargetVersion(packument, '0.2.2-rc.5'), '0.2.1')

  const noTagPackument = {
    'dist-tags': {
      latest: '0.3.0',
      'dsh-0.2.2': '0.2.1',
      'dsh-preview': '0.3.1-beta.1',
    },
    versions: {
      '0.2.0': { engines: { dsh: '>=0.2.2-rc.5' }, dsh: { bundle: { patch: './cordis.patch.yml' } } },
      '0.2.1': { engines: { dsh: '>=0.2.2-rc.5 <0.2.3-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } },
      '0.3.0-alpha.1': { engines: { dsh: '>=0.2.3-alpha.4 <0.2.4-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } },
      '0.3.0': { engines: { dsh: '>=0.2.3-alpha.4 <0.2.4-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } },
      '0.3.1-beta.1': { engines: { dsh: '>=0.2.3-alpha.4 <0.2.4-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } },
    },
  }
  // Stable DSH prefers highest stable compatible active dist-tag over prerelease.
  assert.equal(resolveTargetVersion(noTagPackument, '0.2.3'), '0.3.0')
  // Prerelease DSH picks highest compatible active dist-tag overall.
  assert.equal(resolveTargetVersion(noTagPackument, '0.2.3-alpha.4'), '0.3.1-beta.1')
  assert.equal(resolveTargetVersion(noTagPackument, '0.2.1'), undefined)

  // Regression: never fall back to superseded untagged historical versions lacking upper bounds.
  const boundedLatestPackument = {
    'dist-tags': { latest: '0.2.1' },
    versions: {
      '0.2.0': { engines: { dsh: '>=0.2.2-rc.5' }, dsh: { bundle: { patch: './cordis.patch.yml' } } },
      '0.2.1': { engines: { dsh: '>=0.2.2-rc.5 <0.2.3-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } },
    },
  }
  assert.equal(resolveTargetVersion(boundedLatestPackument, '0.2.3-alpha.4'), undefined)
  assert.equal(resolveTargetVersion(boundedLatestPackument, '0.2.2-rc.5'), '0.2.1')
})

test('builds alignment plan skipping uninstalled and local bundles, falling back across registries, and ordering self last', async () => {
  const fetchedUrls: string[] = []
  const packuments: Record<string, Record<string, unknown>> = {
    '@miorin/dsh-atlas-workspace': {
      'dist-tags': { 'dsh-0.2.3': '0.3.0' },
      versions: { '0.3.0': { engines: { dsh: '>=0.2.3-alpha.4 <0.2.4-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } } },
    },
    '@miorin/dsh-atlas-session': {
      'dist-tags': { 'dsh-0.2.3': '0.2.0' },
      versions: { '0.2.0': { engines: { dsh: '>=0.2.3-alpha.4 <0.2.4-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } } },
    },
    '@miorin/dsh-atlas-list': {
      'dist-tags': { 'dsh-0.2.3': '0.2.5' },
      versions: { '0.2.5': { engines: { dsh: '>=0.2.3-alpha.4 <0.2.4-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } } },
    },
    '@miorin/dsh-atlas-voice': {
      'dist-tags': { 'dsh-0.2.3': '0.3.0' },
      versions: { '0.3.0': { engines: { dsh: '>=0.2.3-alpha.4 <0.2.4-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } } },
    },
    '@miorin/dsh-atlas-atlas': {
      'dist-tags': { 'dsh-0.2.3': '0.3.0' },
      versions: { '0.3.0': { engines: { dsh: '>=0.2.2-rc.5' }, dsh: { bundle: { patch: './cordis.patch.yml' } } } },
    },
  }

  const fakeFetch = (async (url: string) => {
    fetchedUrls.push(url)
    if (url.startsWith('https://mirror.example/')) {
      return { ok: false, status: 503, async json() { return {} } } as unknown as Response
    }
    const pkg = decodeURIComponent(url.slice('https://registry.npmjs.org/'.length))
    if (pkg in packuments) {
      return { ok: true, status: 200, async json() { return packuments[pkg] } } as unknown as Response
    }
    return { ok: false, status: 404, async json() { return {} } } as unknown as Response
  }) as unknown as typeof fetch

  const bundles = [
    newBundle(PACKAGE, { version: '0.2.1', enabled: true, update: 'registry', source: `${PACKAGE}@0.2.1` }),
    newBundle(ATLAS_BUNDLES.workspace, { version: '0.2.0', enabled: true, update: 'registry', source: `${ATLAS_BUNDLES.workspace}@0.2.0` }),
    newBundle(ATLAS_BUNDLES.session, { version: '0.2.5', enabled: false, update: 'registry', source: `${ATLAS_BUNDLES.session}@0.2.5` }),
    newBundle(ATLAS_BUNDLES.list, { version: '0.2.5', enabled: true, update: 'registry', source: `${ATLAS_BUNDLES.list}@0.2.5` }),
    newBundle(ATLAS_BUNDLES.visual, { version: '0.2.0', enabled: true, source: 'link:/local/dsh-atlas-visual' }),
    newBundle(ATLAS_BUNDLES.plugin, { version: '0.2.0', enabled: true, update: 'git', source: 'github:miorin-chan/dsh-atlas-plugin#0123456789abcdef0123456789abcdef01234567' }),
  ]

  const registries = resolveRegistryList({
    registry: 'https://mirror.example',
    fallbackRegistries: ['https://registry.npmjs.org/'],
    resolved: null,
  })
  assert.deepEqual(registries, ['https://mirror.example/', 'https://registry.npmjs.org/'])

  const plan = await buildAlignmentPlan({
    dshVersion: '0.2.3-alpha.4',
    bundles: bundles as never,
    registries,
    fetchImpl: fakeFetch,
  })

  assert.equal(plan.dshVersion, '0.2.3-alpha.4')
  assert.equal(plan.trainTag, 'dsh-0.2.3')
  // Topic bundles come first, manager self comes last.
  assert.deepEqual(plan.changes, [
    {
      packageName: ATLAS_BUNDLES.workspace,
      atlas: 'workspace',
      action: 'upgrade',
      from: '0.2.0',
      to: '0.3.0',
      enabled: true,
      registry: 'https://registry.npmjs.org/',
    },
    {
      packageName: ATLAS_BUNDLES.session,
      atlas: 'session',
      action: 'downgrade',
      from: '0.2.5',
      to: '0.2.0',
      enabled: false,
      registry: 'https://registry.npmjs.org/',
    },
    {
      packageName: PACKAGE,
      atlas: 'self',
      action: 'upgrade',
      from: '0.2.1',
      to: '0.3.0',
      enabled: true,
      registry: 'https://registry.npmjs.org/',
    },
  ])

  const skippedByPkg = new Map(plan.skipped.map(item => [item.packageName, item]))
  assert.equal(skippedByPkg.get(ATLAS_BUNDLES.list)?.reason, 'aligned')
  assert.equal(skippedByPkg.get(ATLAS_BUNDLES.continuity)?.reason, 'not-installed')
  assert.equal(skippedByPkg.get(ATLAS_BUNDLES.visual)?.reason, 'local-source')
  assert.equal(skippedByPkg.get(ATLAS_BUNDLES.plugin)?.reason, 'non-registry-source')
  assert.equal(skippedByPkg.get(ATLAS_BUNDLES.mobile)?.reason, 'not-installed')
  assert.equal(skippedByPkg.get(ATLAS_BUNDLES.runtime)?.reason, 'not-installed')
  assert.equal(skippedByPkg.get(ATLAS_BUNDLES.voice)?.reason, 'not-installed')
  assert.deepEqual(plan.skipped.map(item => item.atlas), [
    'list', 'continuity', 'visual', 'plugin', 'mobile', 'runtime', 'voice',
  ])
  // Must NOT fetch npm for uninstalled, local-source, or git-source bundles.
  assert.equal(fetchedUrls.some(url => url.includes('dsh-atlas-continuity') || url.includes('dsh-atlas-visual') || url.includes('dsh-atlas-plugin') || url.includes('dsh-atlas-voice')), false)

  // Self downgrade is explicitly classified as manual rather than queued for removeBundle.
  const selfDowngradePlan = await buildAlignmentPlan({
    dshVersion: '0.2.3-alpha.4',
    bundles: [newBundle(PACKAGE, { version: '0.4.0', enabled: true, update: 'registry', source: `${PACKAGE}@0.4.0` })] as never,
    registries: ['https://registry.npmjs.org/'],
    fetchImpl: fakeFetch,
  })
  assert.deepEqual(selfDowngradePlan.changes, [])
  assert.equal(selfDowngradePlan.skipped.find(item => item.packageName === PACKAGE)?.reason, 'self-downgrade-manual')

  const voicePlan = await buildAlignmentPlan({
    dshVersion: '0.2.3-alpha.4',
    bundles: [
      newBundle(ATLAS_BUNDLES.voice, { version: '0.2.0', enabled: true, update: 'registry', source: `${ATLAS_BUNDLES.voice}@0.2.0` }),
      newBundle(PACKAGE, { version: '0.2.1', enabled: true, update: 'registry', source: `${PACKAGE}@0.2.1` }),
    ] as never,
    registries: ['https://registry.npmjs.org/'],
    fetchImpl: fakeFetch,
  })
  assert.deepEqual(voicePlan.changes.map(item => item.atlas), ['voice', 'self'])
})

test('executes alignment upgrades and downgrades sequentially and restores on downgrade failure', async () => {
  const calls: unknown[][] = []
  const steps: string[] = []
  const manager: AlignmentManager = {
    async updateBundle(name: string, version: string, options?: Record<string, unknown>) {
      calls.push(['update', name, version, options])
      return success({
        from: '0.2.0',
        to: version,
        step: 'install' as const,
        result: {
          changed: true,
          application: name === PACKAGE ? ('restart-required' as const) : ('applied' as const),
          stage: 'install' as const,
          target: name,
        },
      })
    },
    async removeBundle(name: string) {
      calls.push(['remove', name])
      return success({ changed: true, application: 'applied' as const, stage: 'remove' as const, target: name })
    },
    async installBundle(spec: string, options?: Record<string, unknown>) {
      calls.push(['install', spec, options])
      return success({ changed: true, application: 'applied' as const, stage: 'install' as const, target: spec })
    },
  }

  const changes: AlignmentChangeItem[] = [
    {
      packageName: ATLAS_BUNDLES.workspace,
      atlas: 'workspace',
      action: 'upgrade',
      from: '0.2.0',
      to: '0.3.0',
      enabled: true,
      registry: 'https://registry.npmjs.org/',
    },
    {
      packageName: ATLAS_BUNDLES.session,
      atlas: 'session',
      action: 'downgrade',
      from: '0.3.0',
      to: '0.2.0',
      enabled: false,
      registry: 'https://registry.npmjs.org/',
    },
    {
      packageName: PACKAGE,
      atlas: 'self',
      action: 'upgrade',
      from: '0.2.1',
      to: '0.3.0',
      enabled: true,
      registry: 'https://registry.npmjs.org/',
    },
  ]

  const result = await executeAlignmentChanges(manager, changes, step => {
    steps.push(`${step.index + 1}/${step.total}:${step.item.packageName}`)
  })
  assert.deepEqual(result, { ok: true, completedCount: 3, restartRequired: true })
  assert.deepEqual(steps, [
    `1/3:${ATLAS_BUNDLES.workspace}`,
    `2/3:${ATLAS_BUNDLES.session}`,
    `3/3:${PACKAGE}`,
  ])
  assert.deepEqual(calls, [
    ['update', ATLAS_BUNDLES.workspace, '0.3.0', { registry: 'https://registry.npmjs.org/' }],
    ['remove', ATLAS_BUNDLES.session],
    [
      'install',
      `${ATLAS_BUNDLES.session}@0.2.0`,
      {
        registry: 'https://registry.npmjs.org/',
        saveExact: true,
        enabled: false,
        expected: { name: ATLAS_BUNDLES.session, version: '0.2.0' },
      },
    ],
    ['update', PACKAGE, '0.3.0', { registry: 'https://registry.npmjs.org/' }],
  ])

  // Downgrade install failure triggers best-effort restore of previous version and stops before subsequent items.
  const restoreCalls: unknown[][] = []
  const failingManager: AlignmentManager = {
    async updateBundle(name: string, version: string) {
      restoreCalls.push(['update', name, version])
      return success({
        from: '0.2.0',
        to: version,
        step: 'install' as const,
        result: { changed: true, application: 'applied' as const, stage: 'install' as const, target: name },
      })
    },
    async removeBundle(name: string) {
      restoreCalls.push(['remove', name])
      return success({ changed: true, application: 'applied' as const, stage: 'remove' as const, target: name })
    },
    async installBundle(spec: string, options?: Record<string, unknown>) {
      restoreCalls.push(['install', spec, options])
      if (spec.endsWith('@0.2.0')) {
        return success({
          changed: false,
          application: 'failed' as const,
          stage: 'install' as const,
          target: spec,
          error: { code: 'incompatible-version' as const, diagnostic: 'rejected by runtime' },
        })
      }
      return success({ changed: true, application: 'applied' as const, stage: 'install' as const, target: spec })
    },
  }
  const failed = await executeAlignmentChanges(failingManager, changes.slice(1), () => {})
  assert.equal(failed.ok, false)
  assert.equal(failed.completedCount, 0)
  assert.equal(failed.failedPackage, ATLAS_BUNDLES.session)
  assert.equal(failed.detail, 'rejected by runtime')
  assert.deepEqual(restoreCalls.map(entry => [entry[0], entry[1]]), [
    ['remove', ATLAS_BUNDLES.session],
    ['install', `${ATLAS_BUNDLES.session}@0.2.0`],
    ['install', `${ATLAS_BUNDLES.session}@0.3.0`],
  ])
})

test('host routes return dshVersion on aggregates read and serve alignment plan without calling connection.admit', async t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'atlas-host-align-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const installAnchor = join(root, 'package.json')
  writeFileSync(installAnchor, JSON.stringify({ name: '@deepseek-ai/dsh', version: '0.2.3-alpha.4' }))
  assert.equal(await readDshRuntimeVersion(installAnchor), '0.2.3-alpha.4')
  assert.equal(await readDshRuntimeVersion(join(root, 'missing.json')), undefined)

  const routes = new Map<string, { methods: readonly string[]; requestBody: string; fetch: (req: Request) => Promise<Response> }>()
  const originalFetch = globalThis.fetch
  t.after(() => { globalThis.fetch = originalFetch })
  globalThis.fetch = (async () => ({
    ok: true,
    status: 200,
    async json() {
      return {
        'dist-tags': { 'dsh-0.2.3': '0.3.0' },
        versions: {
          '0.3.0': { engines: { dsh: '>=0.2.3-alpha.4 <0.2.4-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } },
        },
      }
    },
  })) as unknown as typeof fetch

  applyHost({
    inject(_deps: string[], callback: (scope: Record<string, unknown>) => void) {
      callback({
        profileContext: { dir: root, installAnchor },
        pluginManager: {
          async listBundles() {
            return [
              newBundle(ATLAS_BUNDLES.workspace, {
                version: '0.2.0',
                enabled: true,
                update: 'registry',
                source: `${ATLAS_BUNDLES.workspace}@0.2.0`,
              }),
            ]
          },
          async registries() {
            return { registry: 'https://registry.npmjs.org/', fallbackRegistries: [], resolved: null }
          },
        },
        connection: {
          admit() {
            throw new Error('must not call connection.admit inside connection.fetch.register')
          },
          fetch: {
            register(entry: { path: string; methods: readonly string[]; requestBody: string; fetch: (req: Request) => Promise<Response> }) {
              routes.set(entry.path, entry)
              return () => routes.delete(entry.path)
            },
          },
        },
        effect(fn: () => () => void) { fn() },
      })
    },
  } as never)

  const aggRoute = routes.get('/api/dsh-atlas-aggregates')!
  assert.deepEqual(aggRoute.methods, ['GET'])
  assert.equal(aggRoute.requestBody, 'buffered')
  const aggRes = await aggRoute.fetch(new Request('http://127.0.0.1/api/dsh-atlas-aggregates'))
  assert.equal(aggRes.status, 200)
  const aggJson = await aggRes.json() as { ok: boolean; dshVersion?: string; value: unknown[] }
  assert.equal(aggJson.ok, true)
  assert.equal(aggJson.dshVersion, '0.2.3-alpha.4')

  const alignRoute = routes.get(ALIGNMENT_ROUTE)!
  assert.deepEqual(alignRoute.methods, ['GET'])
  assert.equal(alignRoute.requestBody, 'buffered')
  const alignRes = await alignRoute.fetch(new Request(`http://127.0.0.1${ALIGNMENT_ROUTE}`))
  assert.equal(alignRes.status, 200)
  const alignJson = await alignRes.json() as { ok: boolean; value: { dshVersion: string; changes: AlignmentChangeItem[] } }
  assert.equal(alignJson.ok, true)
  assert.equal(alignJson.value.dshVersion, '0.2.3-alpha.4')
  assert.equal(alignJson.value.changes.length, 1)
  assert.equal(alignJson.value.changes[0]?.packageName, ATLAS_BUNDLES.workspace)

  const installTargetRes = await alignRoute.fetch(new Request(`http://127.0.0.1${ALIGNMENT_ROUTE}?atlas=workspace`))
  assert.equal(installTargetRes.status, 200)
  const installTargetJson = await installTargetRes.json() as { ok: boolean; value: { spec: string; registry: string } }
  assert.equal(installTargetJson.ok, true)
  assert.deepEqual(installTargetJson.value, {
    spec: `${ATLAS_BUNDLES.workspace}@0.3.0`,
    registry: 'https://registry.npmjs.org/',
  })

  const invalidAtlasRes = await alignRoute.fetch(new Request(`http://127.0.0.1${ALIGNMENT_ROUTE}?atlas=invalid`))
  assert.equal(invalidAtlasRes.status, 400)
  const invalidAtlasJson = await invalidAtlasRes.json() as { ok: boolean; error: string }
  assert.equal(invalidAtlasJson.ok, false)
  assert.equal(invalidAtlasJson.error, 'invalid-atlas')
})

test('resolveAtlasInstallTarget and setAtlasEnabled install the DSH-compatible release-train version', async () => {
  const customRegistry = 'https://mirror.example.test/'
  const resolved = await resolveAtlasInstallTarget({
    atlas: 'session',
    dshVersion: '0.2.3-alpha.4',
    registries: [customRegistry],
    fetchImpl: (async () => ({
      ok: true,
      status: 200,
      async json() {
        return {
          'dist-tags': { latest: '0.2.1', 'dsh-0.2.3': '0.2.2' },
          versions: {
            '0.2.1': { engines: { dsh: '>=0.2.2-rc.5 <0.2.3-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } },
            '0.2.2': { engines: { dsh: '>=0.2.3-alpha.4 <0.2.4-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } },
          },
        }
      },
    })) as unknown as typeof fetch,
  })
  assert.deepEqual(resolved, {
    spec: `${ATLAS_BUNDLES.session}@0.2.2`,
    registry: customRegistry,
  })

  const fallbackMissingVersion = await resolveAtlasInstallTarget({
    atlas: 'session',
    registries: [customRegistry],
  })
  assert.deepEqual(fallbackMissingVersion, {
    spec: ATLAS_BUNDLES.session,
    registry: customRegistry,
  })

  const fallbackOnError = await resolveAtlasInstallTarget({
    atlas: 'session',
    dshVersion: '0.2.3-alpha.4',
    registries: [customRegistry],
    fetchImpl: (async () => { throw new Error('offline') }) as unknown as typeof fetch,
  })
  assert.deepEqual(fallbackOnError, {
    spec: ATLAS_BUNDLES.session,
    registry: customRegistry,
  })

  const installCalls: Array<{ spec: string; options?: Record<string, unknown> }> = []
  let installed = false
  let enabled = false
  const manager: Manager = {
    async listBundles() {
      return success(installed ? [newBundle(ATLAS_BUNDLES.session, { enabled, version: '0.2.2' })] : [])
    },
    async installBundle(spec: string, options?: Record<string, unknown>) {
      installCalls.push({ spec, options })
      installed = true
      return success({ changed: true, application: 'applied' as const, stage: 'install' as const, target: spec })
    },
    async setBundleEnabled(name: string, next: boolean) {
      enabled = next
      return success({ changed: true, application: 'applied' as const, stage: 'selection' as const, target: name })
    },
    async removeBundle() {
      throw new Error('unexpected removeBundle')
    },
  }

  if ('incompatible' in resolved) assert.fail('expected compatible install target')
  const notice = await setAtlasEnabled(manager, 'session', true, () => {}, async () => resolved)
  assert.equal(notice, undefined)
  assert.equal(enabled, true)
  assert.deepEqual(installCalls, [
    {
      spec: `${ATLAS_BUNDLES.session}@0.2.2`,
      options: { registry: customRegistry, saveExact: true, enabled: false },
    },
  ])
})

test('blocks installing deprecated-only runtime release from npm while allowing locally linked toggles', async t => {
  const customRegistry = 'https://mirror.example.test/'
  const deprecatedPackument = {
    'dist-tags': { latest: '0.1.0' },
    versions: {
      '0.1.0': {
        deprecated: 'Superseded by 0.2.0',
        engines: { dsh: '>=0.2.2-rc.5' },
        dsh: { bundle: { patch: './cordis.patch.yml' } },
      },
    },
  }
  const deprecatedFetch = (async () => ({
    ok: true,
    status: 200,
    async json() { return deprecatedPackument },
  })) as unknown as typeof fetch

  const resolution = await resolveAtlasInstallTarget({
    atlas: 'runtime',
    dshVersion: '0.2.3-alpha.4',
    registries: [customRegistry],
    fetchImpl: deprecatedFetch,
  })
  assert.deepEqual(resolution, { incompatible: true })

  // Host alignment route surfaces HTTP 409 no-compatible-version instead of unpinned fallback.
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'atlas-host-runtime-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const installAnchor = join(root, 'package.json')
  writeFileSync(installAnchor, JSON.stringify({ name: '@deepseek-ai/dsh', version: '0.2.3-alpha.4' }))
  const originalFetch = globalThis.fetch
  t.after(() => { globalThis.fetch = originalFetch })
  globalThis.fetch = deprecatedFetch

  const routes = new Map<string, { fetch: (req: Request) => Promise<Response> }>()
  applyHost({
    inject(_deps: string[], callback: (scope: Record<string, unknown>) => void) {
      callback({
        profileContext: { dir: root, installAnchor },
        pluginManager: {
          async listBundles() { return [] },
          async registries() { return { registry: customRegistry, fallbackRegistries: [], resolved: null } },
        },
        connection: {
          fetch: {
            register(entry: { path: string; fetch: (req: Request) => Promise<Response> }) {
              routes.set(entry.path, entry)
              return () => routes.delete(entry.path)
            },
          },
        },
        effect(fn: () => () => void) { fn() },
      })
    },
  } as never)

  const alignRoute = routes.get(ALIGNMENT_ROUTE)!
  const runtimeRes = await alignRoute.fetch(new Request(`http://127.0.0.1${ALIGNMENT_ROUTE}?atlas=runtime`))
  assert.equal(runtimeRes.status, 409)
  assert.deepEqual(await runtimeRes.json(), { ok: false, error: 'no-compatible-version' })

  // Client helper fails closed without calling installBundle when resolver rejects incompatible release.
  const { manager, profile, writes } = fixture()
  const blockedNotice = await setAtlasEnabled(manager, 'runtime', true, ignoreProgress, async () => {
    throw new Error('No compatible published version for this DSH')
  })
  assert.deepEqual(blockedNotice, {
    kind: 'installFailed',
    detail: 'No compatible published version for this DSH',
  })
  assert.deepEqual(writes, [])
  assert.equal(profile.has(ATLAS_BUNDLES.runtime), false)

  // Locally linked @miorin/dsh-atlas-runtime toggles cleanly without invoking installBundle or resolver.
  const runtime = ATLAS_BUNDLES.runtime
  const linked = fixture([newBundle(runtime, { source: 'link:/atlas/dsh-atlas-runtime' })])
  let resolverCalls = 0
  assert.equal(
    await setAtlasEnabled(linked.manager, 'runtime', true, ignoreProgress, async () => {
      resolverCalls += 1
      throw new Error('should not query registry for installed bundle')
    }),
    undefined,
  )
  assert.equal(linked.profile.get(runtime)!.enabled, true)
  assert.equal(await setAtlasEnabled(linked.manager, 'runtime', false, ignoreProgress), undefined)
  assert.equal(linked.profile.get(runtime)!.enabled, false)
  assert.equal(resolverCalls, 0)
  assert.deepEqual(linked.writes, [['set', runtime, true], ['set', runtime, false]])
})

test('listAllBundles falls back on legacy 0-arg gateway and propagates non-arity errors', async () => {
  const legacyCalls: unknown[][] = []
  const legacyRes = await listAllBundles({
    async listBundles(...args: unknown[]) {
      legacyCalls.push(args)
      if (args.length !== 0) {
        throw new Error(`client api: pluginManager/listBundles expected 0 argument(s), got ${args.length}`)
      }
      return success([])
    },
  })
  assert.equal(legacyRes.ok, true)
  assert.deepEqual(legacyCalls, [[{}], []])

  let errorCalls = 0
  await assert.rejects(
    () => listAllBundles({
      async listBundles() {
        errorCalls += 1
        throw new Error('gateway/internal')
      },
    }),
    /gateway\/internal/,
  )
  assert.equal(errorCalls, 1)
})
