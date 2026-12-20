import { createHash } from 'node:crypto'
import type { Context } from '@deepseek-ai/cordis'
import type { BundleInfo, ChangeResult, PluginInfo } from '@deepseek-ai/dsh-plugin-manager'
import type { Driver, Inventory } from '../lib/controller.js'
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

  const bundle = bundles.find(item => item.name === name)
  const live = plugins.filter(plugin => plugin.moduleName === name || plugin.patchId === id)
  if (!bundle?.installed) {
    if (bundle?.enabled || bundle?.error || bundle?.availability === 'installation' || live.length) return 'unverified'
    return null
  }
  const [row] = bundle.rows
  if (bundle.error || bundle.readOnlyReason || !bundle.source || !bundle.version || bundle.availability !== 'profile' ||
    bundle.rows.length !== 1 || row.rowId !== id || row.moduleName !== name) return 'unverified'

  // Selection is persisted separately from runtime activation, especially across a pending restart.
  if (live.length !== Number(bundle.enabled)) return 'unverified'
  const [plugin] = live
  if (bundle.enabled && (!row.entryId || plugin.entryId !== row.entryId || plugin.moduleName !== name ||
    (plugin.enabled && plugin.fiberPhase !== 'active'))) return 'unverified'

  // A dependency spec can contain URL query credentials. Keep only its identity in the ledger.
  const source = identity(bundle.version, bundle.source)
  return { source, active: bundle.enabled && plugin.enabled, rowDisabled: bundle.enabled && !plugin.enabled }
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
