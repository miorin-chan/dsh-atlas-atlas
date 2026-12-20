import { createHash } from 'node:crypto'
import { isAbsolute } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import type { Context } from '@deepseek-ai/cordis'
import type { BundleInfo, ChangeResult, PluginInfo } from '@deepseek-ai/dsh-plugin-manager'
import type { Driver, Inventory } from '../lib/controller.js'
import { compareSemver, validVersion } from '../lib/alignment.js'
import { catalog, type Leaf } from '../lib/requests.js'

const packageName = (leaf: Leaf) => `@miorin/${catalog[leaf]}`
const identity = (version: string, spec: string) => `${version}:${createHash('sha256').update(spec).digest('hex')}`
// Standalone patches whose stable row ID differs from the package basename.
const rowIds: Partial<Record<Leaf, string>> = {
  quick: 'workspace-switcher', badge: 'workspace-title-badge', preset: 'workspace-default-preset',
  agentPreset: 'dsh-preset-switch', atelier: 'dsh-vcs-panel', qwen: 'qwen3-asr-1.7b',
}

function inventory(leaf: Leaf, bundles: BundleInfo[], plugins: PluginInfo[]): Inventory {
  const name = packageName(leaf)
  const id = rowIds[leaf] ?? catalog[leaf]
  if (bundles.some(other => other.enabled && other.name !== name &&
    other.rows.some(row => row.rowId === id || row.moduleName === name))) return 'conflict'

  const matches = bundles.filter(item => item.name === name)
  if (matches.length > 1) return 'conflict'
  const [bundle] = matches
  const live = plugins.filter(plugin => plugin.moduleName === name || plugin.patchId === id)
  if (!bundle?.installed) {
    if (bundle?.enabled || bundle?.error || bundle?.availability === 'installation' || live.length) return 'unverified'
    return null
  }
  const [row] = bundle.rows
  // DSH skips the patch of an incompatible dependency. Its exact diagnostic still
  // identifies the installed manifest and selection, but no row is running.
  const incompatible = bundle.error?.incompatible
  if (bundle.error?.code === 'incompatible-version' && incompatible?.length === 1
    && incompatible[0].name === name && incompatible[0].version === bundle.version && bundle.version
    && bundle.availability === 'profile' && !bundle.readOnlyReason && !live.length && !bundle.rows.length
    && bundle.update === 'registry' && bundle.source?.startsWith(`${name}@`)) {
    return { source: identity(bundle.version, bundle.source), active: bundle.enabled, rowDisabled: false,
      version: bundle.version, registry: true, incompatible: true }
  }
  if (bundle.error || bundle.readOnlyReason || !bundle.source || !bundle.version || bundle.availability !== 'profile' ||
    bundle.rows.length !== 1 || row.rowId !== id || row.moduleName !== name) return 'unverified'

  // Selection is persisted separately from runtime activation, especially across a pending restart.
  if (live.length !== Number(bundle.enabled)) return 'unverified'
  const [plugin] = live
  if (bundle.enabled && (!row.entryId || plugin.entryId !== row.entryId || plugin.moduleName !== name ||
    (plugin.enabled && plugin.fiberPhase !== 'active'))) return 'unverified'

  // A dependency spec can contain URL query credentials. Keep only its identity in the ledger.
  const source = identity(bundle.version, bundle.source)
  const registry = bundle.update === 'registry' && bundle.source.startsWith(`${name}@`)
  const local = /^(?:file|link):(.+)$/s.exec(bundle.source)
  const kind = registry ? 'registry' : local && isAbsolute(local[1]) ? 'local' : bundle.update === 'git' ? 'other' : undefined
  const removable = bundle.removable === true && bundle.official === false && bundle.optional === false && bundle.enabled === false
    && !row.entryId && bundle.overrides?.length === 0 && !bundles.some(other => other.enabled && other.overrides?.includes(id))
  return { source, active: bundle.enabled && plugin.enabled, rowDisabled: bundle.enabled && !plugin.enabled,
    version: bundle.version, registry, ...(removable && kind && { removal: kind }) }
}

async function applied(operation: Promise<ChangeResult>): Promise<void> {
  const { application } = await operation
  if (application !== 'applied') throw new Error(application)
}

export function createDriver(
  manager: Context['pluginManager'],
  installTarget: (name: string) => string | Promise<string | { spec: string; registry: string }>,
): Driver {
  async function read(): Promise<Record<Leaf, Inventory>> {
    // Host listBundles() returns the full inventory. Filtering by name would miss other providers.
    const [bundles, plugins] = await Promise.all([manager.listBundles(), manager.listPlugins()])
    const leaves = Object.keys(catalog) as Leaf[]
    return Object.fromEntries(leaves.map(leaf => [leaf, inventory(leaf, bundles, plugins)])) as Record<Leaf, Inventory>
  }
  return {
    read,
    async remove(leaf, before, authorize) {
      if (!before.removal || before.active || before.rowDisabled || before.incompatible || !validVersion(before.version)
        || !isDeepStrictEqual((await read())[leaf], before)) throw new Error('unverified')
      authorize()
      // Only the profile manager receives a catalog name. No filesystem deletion or implicit stop.
      await applied(manager.removeBundle(packageName(leaf)))
    },
    async resolve(leaf) {
      const name = packageName(leaf)
      const target = await installTarget(name)
      if (typeof target === 'string' || !target.spec.startsWith(`${name}@`)) throw new Error('unverified')
      const version = target.spec.slice(name.length + 1)
      if (!validVersion(version)) throw new Error('unverified')
      return { version, registry: target.registry }
    },
    async replace(leaf, before, { version, registry }, prepared, missing) {
      const name = packageName(leaf)
      const from = before.version
      if (!before.registry || before.rowDisabled || !validVersion(from) || !validVersion(version)
        || !registry || !isDeepStrictEqual((await read())[leaf], missing ? null : before)) throw new Error('unverified')
      const source = (v: string) => identity(v, `${name}@${v}`)
      const install = (v: string) => manager.installBundle(`${name}@${v}`, {
        registry, enabled: before.active, expected: { name, version: v }, saveExact: true,
      })
      if (missing) {
        prepared(source(version), 'install')
        return applied(install(version))
      }
      if (compareSemver(version, from) > 0) {
        // DSH handles hot removal, exact installation and restoration as one update.
        prepared(source(version), 'remove')
        const { result, restore } = await manager.updateBundle(name, version, { registry })
        if (restore) {
          prepared(source(from), 'restore')
          if (restore.application !== 'applied') throw new Error(restore.application)
        }
        if (result.application !== 'applied') throw new Error(result.application)
        return
      }
      // updateBundle rejects downgrades. Startup-only profiles support an in-place
      // exact install. With HMR the native manager refuses it before changing files.
      prepared(source(version), 'install')
      const direct = await install(version)
      if (direct.application !== 'failed' || direct.error?.code !== 'already-installed') {
        if (direct.application !== 'applied') throw new Error(direct.application)
        return
      }
      if (!isDeepStrictEqual((await read())[leaf], before)) throw new Error('unverified')
      prepared(source(version), 'remove')
      await applied(manager.removeBundle(name))
      if ((await read())[leaf] !== null) throw new Error('unverified')
      prepared(source(version), 'install')
      try {
        await applied(install(version))
      } catch (error) {
        // Never replace another provider, or undo a selection awaiting a restart.
        if (error instanceof Error && error.message === 'restart-required') throw error
        if ((await read())[leaf] === null) {
          prepared(source(from), 'restore')
          await applied(install(from))
        }
        throw error
      }
    },
    async install(leaf, prepared) {
      const name = packageName(leaf)
      const target = await installTarget(name)
      // Native operations can add a direct dependency or another provider during registry resolution.
      const current = (await read())[leaf]
      if (current !== null) throw new Error(current === 'conflict' ? 'conflict' : 'unverified')
      if (typeof target === 'string') return applied(manager.installBundle(target, { enabled: false }))
      // An interrupted write can be recognized only if its exact dependency and version match.
      const version = target.spec.slice(name.length + 1)
      if (!version || !target.spec.startsWith(`${name}@`)) throw new Error('unverified')
      prepared?.(identity(version, target.spec))
      await applied(manager.installBundle(target.spec, {
        enabled: false, registry: target.registry, saveExact: true, expected: { name, version },
      }))
    },
    async select(leaf, enabled) {
      await applied(manager.setBundleEnabled(packageName(leaf), enabled))
    },
  }
}
