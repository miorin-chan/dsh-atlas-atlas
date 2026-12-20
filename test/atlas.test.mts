import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  compareSemver, deriveDshTrainTag, resolveTargetVersion, satisfiesDshRange, resolveInstallSpec,
} from '../lib/alignment.js'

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

test('pin a compatible leaf from the answering registry and reject incompatible releases', async () => {
  const name = '@miorin/dsh-acp-agents'
  const fetchImpl = async (url: string) => url.startsWith('https://first/') ? new Response(null, { status: 404 })
    : Response.json({ 'dist-tags': { latest: '1.0.0' }, versions: { '1.0.0': { name, version: '1.0.0', dsh: { bundle: {} }, engines: { dsh: '>=0.3.0-rc.4' } } } })
  const registries = ['https://first/', 'https://second/']
  assert.deepEqual(await resolveInstallSpec(name, '0.3.0-rc.4', registries, fetchImpl), {
    spec: `${name}@1.0.0`, registry: registries[1],
  })
  await assert.rejects(resolveInstallSpec(name, '0.2.2', registries, fetchImpl), /conflict/)
})

test('registry identities, active DSH peers and release heads constrain version changes', () => {
  const name = '@miorin/dsh-workspace-switcher'
  const resolve = (fields: object) => resolveTargetVersion({ 'dist-tags': { 'dsh-0.3.0': '1.0.0' }, versions: {
    '1.0.0': { name, version: '1.0.0', dsh: { bundle: {} }, ...fields },
  } }, '0.3.0-rc.4', name)
  const peerDependencies = { '@deepseek-ai/dsh-api': '^0.3.0-rc.1', '@deepseek-ai/dsh': '~0.3.0-rc.4' }
  assert.equal(resolve({ peerDependencies }), '1.0.0')
  const wrong = { ...peerDependencies, '@deepseek-ai/dsh': '^0.2.0' }
  for (const fields of [{ peerDependencies: wrong }, { name: 'other' }, { version: '2.0.0' }, { dsh: {} },
    { deprecated: 'broken' }, { engines: { dsh: '>=0.3.0' } }]) assert.equal(resolve(fields), undefined)
  assert.equal(resolve({ peerDependencies: wrong, engines: { dsh: '>=0.3.0-rc.1' } }), '1.0.0')
})
