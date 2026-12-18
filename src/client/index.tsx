import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remote-access/client'
import type { BundleInfo, ClientRemote } from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-connection/client'
import type { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import type { PluginTabProps } from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import {
  Button,
  IconChevronRightOutlineRegular,
  IconChevronsUpDownOutlineMedium,
  IconRightUpOutlineRegular,
  IconTrashOutlineRegular,
  Modal,
  StateDot,
  Switch,
  Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import type { PropsRenderFactories, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-plugin-manager/remote'
import type {} from '@deepseek-ai/dsh-plugin-manager/types'
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import {
  renderDynamicFactorySlot,
  useAggregateSettingsMap,
} from './aggregate-settings.js'
import {
  ALIGNMENT_ROUTE,
  deriveDshTrainTag,
  executeAlignmentChanges,
  type AlignmentChangeItem,
  type AlignmentPlan,
  type AlignmentSkipItem,
  type AlignmentTargetId,
} from '../lib/alignment.js'
import {
  AGGREGATES_ROUTE,
  ATLAS_BUNDLES,
  canUninstallAtlas,
  listAllBundles,
  NPM_REGISTRY,
  PACKAGE,
  setAtlasEnabled,
  uninstallAtlas,
  type Atlas,
  type DiscoveredAggregate,
  type InstallSpec,
  type Notice,
  type Progress,
} from '../lib/atlas.js'
import { LABELS, type AtlasLabelKey } from './labels.js'
import type { MemberStates } from '../lib/search.js'
import { describeMatch } from '../lib/search-match.js'
import { marked, MatchReasons, useReasonLabel } from './search-evidence.js'
import { MemberFilter, MemberPreview, MemberSearch, useMemberSearch } from './member-search.js'
import { registerPluginTab } from './plugin-tab.js'
import { ATLAS_ICONS } from './published-icons.js'
import { CSS } from './styles.js'

const NS = 'dsh-atlas-atlas'
const CONFIG_SLOT = 'plugins.bundle.config'
const DEV_SHORTCUT_FACTORY = 'dsh-atlas-dev.manager-shortcut'
const ATLASES = Object.keys(ATLAS_BUNDLES) as Atlas[]
const OFFICIAL_ATLAS_SET = new Set<string>(Object.values(ATLAS_BUNDLES))
export const inject = ['locale', 'slots', 'remote', 'remote.pluginManager']

type ClientContext = Pick<Context, 'effect' | 'on'> & Partial<Pick<Context, 'get'>> & {
  locale: LocaleRuntime
  slots: SlotRegistry
  remote: ClientRemote
}
type TabNavigation = Pick<PluginTabProps, 'openPackage'>
type PanelProps = Pick<PropsRuntime<typeof CONFIG_SLOT>, 'useRemoteAccess'>
  & Partial<PropsRenderFactories>
  & Partial<TabNavigation>
type Inventory = readonly BundleInfo[] | 'failed' | undefined
type AlignmentStage =
  | { readonly kind: 'checking' }
  | { readonly kind: 'applying'; readonly current: number; readonly total: number; readonly atlas: AlignmentTargetId }

type AlignmentNotice =
  | { readonly kind: 'upToDate'; readonly version: string }
  | { readonly kind: 'skippedOnly'; readonly count: number; readonly version: string }
  | { readonly kind: 'completed'; readonly count: number; readonly version: string; readonly restart: boolean }
  | { readonly kind: 'checkFailed'; readonly detail?: string }
  | { readonly kind: 'applyFailed'; readonly completed: number; readonly name: string; readonly detail?: string }

function countUnalignedSkips(plan: AlignmentPlan): number {
  return plan.skipped.filter(item => item.reason !== 'aligned' && item.reason !== 'not-installed').length
}

interface Snapshot {
  readonly inventory: Inventory
  readonly discovered: readonly DiscoveredAggregate[]
  readonly dshVersion?: string
  readonly activity?: { atlas: Atlas; stage: Progress }
  readonly notices: Partial<Record<Atlas, { enabled: boolean; notice: Notice }>>
  readonly alignStage?: AlignmentStage
  readonly alignPlan?: AlignmentPlan
  readonly alignNotice?: AlignmentNotice
}

type TransportFetch = (input: string, init?: RequestInit) => Promise<Response>

function resolveFetch(): TransportFetch | undefined {
  const hostWindow = globalThis as { __DSH_TRANSPORT__?: { fetch?: TransportFetch }; fetch?: TransportFetch }
  if (typeof hostWindow.__DSH_TRANSPORT__?.fetch === 'function') return hostWindow.__DSH_TRANSPORT__.fetch
  if (typeof hostWindow.fetch === 'function') return hostWindow.fetch.bind(globalThis)
  return undefined
}

async function parseResponseJson(response: Response): Promise<unknown> {
  if (typeof response.text === 'function') {
    const rawText = await response.text()
    if (rawText.trim() === '') return undefined
    try {
      return JSON.parse(rawText)
    } catch {
      return undefined
    }
  }
  return await response.json()
}

async function fetchDiscoveredAggregates(signal?: AbortSignal): Promise<{
  readonly aggregates: readonly DiscoveredAggregate[]
  readonly dshVersion?: string
}> {
  const fetchImpl = resolveFetch()
  if (fetchImpl === undefined) return { aggregates: [] }
  try {
    const response = await fetchImpl(AGGREGATES_ROUTE, {
      method: 'GET',
      ...(signal !== undefined ? { signal } : {}),
    })
    const payload = await parseResponseJson(response) as { ok?: boolean; value?: unknown; dshVersion?: unknown } | undefined
    if (!payload?.ok || !Array.isArray(payload.value)) return { aggregates: [] }
    const aggregates = payload.value.filter(
      (item): item is DiscoveredAggregate => item !== null
        && typeof item === 'object'
        && typeof (item as DiscoveredAggregate).packageName === 'string'
        && typeof (item as DiscoveredAggregate).memberCount === 'number',
    )
    const dshVersion = typeof payload.dshVersion === 'string' && payload.dshVersion.trim() !== ''
      ? payload.dshVersion.trim()
      : undefined
    return { aggregates, ...(dshVersion !== undefined ? { dshVersion } : {}) }
  } catch {
    return { aggregates: [] }
  }
}

async function fetchAlignmentPlan(signal?: AbortSignal): Promise<
  { readonly ok: true; readonly plan: AlignmentPlan }
  | { readonly ok: false; readonly detail?: string }
> {
  const fetchImpl = resolveFetch()
  if (fetchImpl === undefined) return { ok: false, detail: 'fetch unavailable' }
  try {
    const response = await fetchImpl(ALIGNMENT_ROUTE, {
      method: 'GET',
      ...(signal !== undefined ? { signal } : {}),
    })
    const payload = await parseResponseJson(response) as { ok?: boolean; value?: unknown; error?: unknown; detail?: unknown } | undefined
    if (!payload?.ok || payload.value === null || typeof payload.value !== 'object') {
      const detail = typeof payload?.detail === 'string'
        ? payload.detail
        : typeof payload?.error === 'string'
          ? payload.error
          : typeof response.status === 'number' && response.status > 0
            ? `HTTP ${response.status}`
            : undefined
      return { ok: false, ...(detail !== undefined ? { detail } : {}) }
    }
    const plan = payload.value as AlignmentPlan
    if (typeof plan.dshVersion !== 'string' || typeof plan.trainTag !== 'string'
      || !Array.isArray(plan.changes) || !Array.isArray(plan.skipped)) {
      return { ok: false, detail: 'invalid alignment plan' }
    }
    return { ok: true, plan }
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : String(error) }
  }
}

async function fetchAtlasInstallSpec(atlas: Atlas, noMatchMessage: string): Promise<InstallSpec> {
  const fallback: InstallSpec = { spec: ATLAS_BUNDLES[atlas], registry: NPM_REGISTRY }
  const fetchImpl = resolveFetch()
  if (fetchImpl === undefined) return fallback
  let payload: { ok?: boolean; value?: unknown; error?: unknown } | undefined
  try {
    const response = await fetchImpl(`${ALIGNMENT_ROUTE}?atlas=${encodeURIComponent(atlas)}`, {
      method: 'GET',
    })
    payload = await parseResponseJson(response) as { ok?: boolean; value?: unknown; error?: unknown } | undefined
  } catch {
    return fallback
  }
  if (payload?.ok === false && payload.error === 'no-compatible-version') {
    throw new Error(noMatchMessage)
  }
  if (!payload?.ok || payload.value === null || typeof payload.value !== 'object') return fallback
  const { spec, registry } = payload.value as { spec?: unknown; registry?: unknown }
  if (typeof spec !== 'string' || spec === '' || typeof registry !== 'string' || registry === '') {
    return fallback
  }
  return { spec, registry }
}

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface SlotFactoryMap {
    'dsh-atlas-dev.manager-shortcut': { scope: 'root'; props: Partial<TabNavigation> }
  }
  interface LocaleNamespaceMap {
    'dsh-atlas-atlas': AtlasLabelKey
  }
}

export function apply(ctx: ClientContext): void {
  const manager = ctx.remote.pluginManager
  const t = ctx.locale.bind(NS)
  const listeners = new Set<() => void>()
  let snapshot: Snapshot = { inventory: undefined, discovered: [], notices: {} }
  let refreshId = 0
  let observers = 0
  let disposed = false

  function update(change: Partial<Snapshot>): void {
    if (disposed) return
    snapshot = { ...snapshot, ...change }
    for (const listener of listeners) listener()
  }

  function subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }

  async function readMemberStates(): Promise<MemberStates> {
    const plugins = await manager.listPlugins()
    if (!plugins.ok) throw new Error(plugins.error.code)
    return new Map(plugins.value.map(plugin => [plugin.entryId, plugin.enabled]))
  }

  async function refresh(): Promise<void> {
    const id = ++refreshId
    let inventory: Inventory = 'failed'
    let discovered: readonly DiscoveredAggregate[] = []
    let dshVersion: string | undefined = snapshot.dshVersion
    try {
      const [bundleResult, discovery] = await Promise.all([
        listAllBundles(manager),
        fetchDiscoveredAggregates(),
      ])
      if (bundleResult.ok) inventory = bundleResult.value
      discovered = discovery.aggregates
      if (discovery.dshVersion !== undefined) dshVersion = discovery.dshVersion
    } catch {
      // A failed or disconnected read is retried on request or reconnection.
    }
    if (id !== refreshId) return
    const notices = { ...snapshot.notices }
    if (inventory !== 'failed') {
      for (const atlas of ATLASES) {
        const action = notices[atlas]
        if (action === undefined || action.notice.kind === 'restart' || action.notice.kind === 'rollbackFailed'
          || action.notice.kind === 'enableFailed'
          || action.notice.kind === 'uninstallFailed' || action.notice.kind === 'uninstallUnavailable') continue
        const bundle = inventory.find(item => item.name === ATLAS_BUNDLES[atlas])
        const selected = bundle?.enabled === true
        if (selected === action.enabled && (!selected || (bundle.availability !== 'missing' && bundle.error === undefined))) {
          delete notices[atlas]
        }
      }
    }
    update({ inventory, discovered, dshVersion, notices })
  }

  async function toggle(atlas: Atlas, enabled: boolean): Promise<void> {
    if (snapshot.activity !== undefined || snapshot.alignStage !== undefined || disposed) return
    const progress = (stage: Progress) => update({ activity: { atlas, stage } })
    progress(enabled ? 'enabling' : 'disabling')
    update({ notices: { ...snapshot.notices, [atlas]: undefined } })
    const notice = await setAtlasEnabled(
      manager,
      atlas,
      enabled,
      progress,
      targetAtlas => fetchAtlasInstallSpec(targetAtlas, t('alignSkipNoMatch')),
    )
    update({ notices: { ...snapshot.notices, [atlas]: notice && { enabled, notice } } })
    await refresh()
    update({ activity: undefined })
  }

  async function uninstall(atlas: Atlas): Promise<void> {
    if (snapshot.activity !== undefined || snapshot.alignStage !== undefined || disposed) return
    update({ activity: { atlas, stage: 'uninstalling' }, notices: { ...snapshot.notices, [atlas]: undefined } })
    const notice = await uninstallAtlas(manager, atlas)
    update({ notices: { ...snapshot.notices, [atlas]: notice && { enabled: false, notice } } })
    await refresh()
    update({ activity: undefined })
  }

  async function checkAlignment(): Promise<AlignmentPlan | undefined> {
    if (snapshot.activity !== undefined || snapshot.alignStage !== undefined || disposed) return undefined
    update({ alignStage: { kind: 'checking' }, alignNotice: undefined })
    const answer = await fetchAlignmentPlan()
    if (disposed) return undefined
    if (!answer.ok) {
      update({
        alignStage: undefined,
        alignNotice: { kind: 'checkFailed', ...(answer.detail !== undefined ? { detail: answer.detail } : {}) },
      })
      return undefined
    }
    const { plan } = answer
    const skippedCount = countUnalignedSkips(plan)
    update({
      dshVersion: plan.dshVersion,
      alignStage: undefined,
      alignPlan: plan,
      alignNotice: plan.changes.length === 0
        ? skippedCount > 0
          ? { kind: 'skippedOnly', count: skippedCount, version: plan.dshVersion }
          : { kind: 'upToDate', version: plan.dshVersion }
        : undefined,
    })
    return plan
  }

  async function applyAlignment(plan: AlignmentPlan): Promise<void> {
    if (snapshot.activity !== undefined || snapshot.alignStage !== undefined || disposed || plan.changes.length === 0) return
    const first = plan.changes[0]!
    update({
      alignStage: { kind: 'applying', current: 1, total: plan.changes.length, atlas: first.atlas },
      alignNotice: undefined,
    })
    const outcome = await executeAlignmentChanges(manager, plan.changes, step => {
      update({
        alignStage: {
          kind: 'applying',
          current: step.index + 1,
          total: step.total,
          atlas: step.item.atlas,
        },
      })
    })
    if (disposed) return
    if (outcome.ok) {
      update({
        alignPlan: undefined,
        alignNotice: {
          kind: 'completed',
          count: outcome.completedCount,
          version: plan.dshVersion,
          restart: outcome.restartRequired,
        },
      })
    } else {
      update({
        alignPlan: undefined,
        alignNotice: {
          kind: 'applyFailed',
          completed: outcome.completedCount,
          name: outcome.failedPackage ?? '',
          ...(outcome.detail !== undefined ? { detail: outcome.detail } : {}),
        },
      })
    }
    await refresh()
    update({ alignStage: undefined })
  }

  const subscribeLocale = (listener: () => void) => ctx.locale.subscribe(listener)
  const localeSnapshot = () => ctx.locale.getSnapshot()
  const getPluginNavigation = () => (typeof ctx.get === 'function' ? ctx.get('pluginNavigation') : undefined)

  function NoticeLine({ notice }: { notice: Notice }) {
    const { kind } = notice
    const error = kind.endsWith('Failed') || kind === 'bundleMissing'
      || kind === 'conflict' || kind === 'continuityConflict' || kind === 'uninstallUnavailable'
    const message = notice.kind === 'conflict'
      ? t('conflict', { bundle: notice.bundle, row: notice.row })
      : t(kind)
    return <p className="dsh-atlas-manager-status" data-atlas-status={kind} data-error={error ? '' : undefined}>{message}</p>
  }

  function Diagnostic({ detail }: { detail?: string }) {
    return detail ? (
      <details className="dsh-atlas-manager-status dsh-atlas-manager-detail">
        <summary>{t('details')}</summary>
        <code>{detail}</code>
      </details>
    ) : null
  }

  function BundleRowIcon({
    src,
    size,
    className,
    onPress,
  }: {
    src: string
    size: number
    className?: string
    onPress?: () => void
  }) {
    const img = <img src={src} width={size} height={size} alt="" />
    const iconClass = className ? `dsh-atlas-manager-icon ${className}` : 'dsh-atlas-manager-icon'
    if (!onPress) {
      return <span className={iconClass} aria-hidden="true">{img}</span>
    }
    return (
      <button
        type="button"
        className={`${iconClass} dsh-atlas-manager-icon-btn`}
        tabIndex={-1}
        aria-hidden="true"
        onClick={onPress}
      >
        {img}
      </button>
    )
  }

  function ChevronArrow({ className }: { className: string }) {
    return <IconChevronRightOutlineRegular size={12} className={className} aria-hidden />
  }

  function CollapseAllIcon() {
    // Inward chevron mirror of IconChevronsUpDownOutlineMedium in @deepseek-ai/dsh-client-ui-primitives@0.2.2-rc.5.
    return (
      <svg
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m5.1 3.5 2.9 2.9 2.9-2.9" />
        <path d="m5.1 12.5 2.9-2.9 2.9 2.9" />
      </svg>
    )
  }

  function ExpandAllIcon({ expanded }: { expanded: boolean }) {
    return expanded ? <CollapseAllIcon /> : <IconChevronsUpDownOutlineMedium size={14} aria-hidden />
  }

  function OpenDetailsButton({ packageName, displayName, openPackage }: TabNavigation & {
    packageName: string
    displayName: string
  }) {
    const label = t('openBundleDetails', { name: displayName })
    return (
      <Tooltip label={label} side="top" portal delayMs={200}>
        <Button
          variant="ghost"
          size="sm"
          className="dsh-atlas-detail-open"
          data-atlas-open={packageName}
          aria-label={label}
          icon={<IconRightUpOutlineRegular size={12} aria-hidden />}
          onClick={() => openPackage(packageName)}
        />
      </Tooltip>
    )
  }

  function AtlasPage(props: PanelProps) {
    useSyncExternalStore(subscribeLocale, localeSnapshot)
    return (
      <div>
        <style>{CSS}</style>
        <AtlasPanel {...props} />
      </div>
    )
  }

  function AtlasPanel({ useRemoteAccess, renderFactorySlot, openPackage }: PanelProps) {
    const canList = useRemoteAccess('pluginManager/listBundles')
    const canListPlugins = useRemoteAccess('pluginManager/listPlugins')
    const canToggle = useRemoteAccess('pluginManager/setBundleEnabled')
    const canToggleMembers = useRemoteAccess('pluginManager/setPluginEnabled')
    const canInstall = useRemoteAccess('pluginManager/installBundle')
    const canRemove = useRemoteAccess('pluginManager/removeBundle')
    const canUpdate = useRemoteAccess('pluginManager/updateBundle')
    const [uninstallTarget, setUninstallTarget] = useState<Atlas>()
    const [alignModalOpen, setAlignModalOpen] = useState(false)
    const memberStatus = useRef<Partial<Record<Atlas, HTMLDivElement | null>>>({})
    const [expandedBundles, setExpandedBundles] = useState<Readonly<Record<string, true>>>({})
    const [expandCommand, setExpandCommand] = useState<{ readonly action: 'expand' | 'collapse'; readonly seq: number }>()
    const {
      inventory,
      discovered,
      dshVersion,
      activity,
      notices,
      alignStage,
      alignPlan,
      alignNotice,
    } = useSyncExternalStore(subscribe, () => snapshot)
    const listId = useId()
    const search = useMemberSearch(canList ? inventory : undefined, discovered, canListPlugins ? readMemberStates : undefined)
    const reasonLabel = useReasonLabel(ctx.locale.getSnapshot().active, t)

    const otherAggregates = discovered.filter(item => !OFFICIAL_ATLAS_SET.has(item.packageName))
    const trackedPackages = [
      ...Object.values(ATLAS_BUNDLES),
      ...otherAggregates.map(item => item.packageName),
    ]
    const settingsByPackage = useAggregateSettingsMap(ctx.slots, trackedPackages)
    const canNavigate = openPackage !== undefined || typeof getPluginNavigation()?.openBundle === 'function'

    useEffect(() => {
      if (!canList) return
      if (++observers === 1) void refresh()
      return () => { observers -= 1 }
    }, [canList])

    if (!canList) return <p className="dsh-atlas-manager-status">{t('readDenied')}</p>
    if (inventory === undefined) return <p className="dsh-atlas-manager-status" role="status">{t('loading')}</p>
    if (inventory === 'failed') return (
      <div>
        <div role="status">
          <p className="dsh-atlas-manager-status" data-error="">{t('inventoryFailed')}</p>
          {ATLASES.map(atlas => {
            const notice = notices[atlas]?.notice
            if (notice?.kind !== 'uninstallFailed' && notice?.kind !== 'uninstallUnavailable') return null
            return <div key={atlas}>
              <div className="dsh-atlas-manager-label">{t(atlas)}</div>
              <NoticeLine notice={notice} />
              {'detail' in notice && notice.detail && <code className="dsh-atlas-manager-status">{notice.detail}</code>}
            </div>
          })}
        </div>
        <Button variant="outline" size="sm" className="dsh-atlas-manager-retry" onClick={() => { void refresh() }}>{t('retry')}</Button>
      </div>
    )

    const busy = activity !== undefined || alignStage !== undefined
    const targetLabelOf = (target: AlignmentTargetId): string => (target === 'self' ? t('selfBundle') : t(target))
    const currentTrain = dshVersion !== undefined ? deriveDshTrainTag(dshVersion) : undefined
    const needsUpgrade = alignPlan?.changes.some(item => item.action === 'upgrade') ?? false
    const needsDowngrade = alignPlan?.changes.some(item => item.action === 'downgrade') ?? false
    const canExecutePlan = alignPlan !== undefined
      && alignPlan.changes.length > 0
      && (!needsUpgrade || canUpdate)
      && (!needsDowngrade || (canRemove && canInstall))
    const hasAlignmentWarnings = alignPlan !== undefined && countUnalignedSkips(alignPlan) > 0

    const describeSkippedReason = (item: AlignmentSkipItem): string => {
      switch (item.reason) {
        case 'aligned': return t('alignSkipAligned', { version: item.currentVersion ?? item.targetVersion ?? '' })
        case 'not-installed': return t('alignSkipNotInstalled')
        case 'local-source': return t('alignSkipLocal')
        case 'non-registry-source': return t('alignSkipNonRegistry')
        case 'no-compatible-version': return t('alignSkipNoMatch')
        case 'lookup-failed': return item.detail ? `${t('alignSkipLookupFailed')} (${item.detail})` : t('alignSkipLookupFailed')
        case 'self-downgrade-manual': return t('alignSkipSelfDowngrade', {
          from: item.currentVersion ?? '',
          to: item.targetVersion ?? '',
        })
      }
    }

    const renderChangeMeta = (item: AlignmentChangeItem): string => {
      const actionLabel = item.action === 'upgrade' ? t('alignActionUpgrade') : t('alignActionDowngrade')
      const stateLabel = item.enabled ? t('alignKeepEnabled') : t('alignKeepDisabled')
      return `${item.from} → ${item.to} · ${actionLabel} · ${stateLabel}`
    }

    const handleCheckAlignment = () => {
      if (busy) return
      void checkAlignment().then(plan => {
        if (plan !== undefined && plan.changes.length > 0) setAlignModalOpen(true)
      })
    }
    const visibleAtlases = ATLASES.filter(atlas => search.visible(ATLAS_BUNDLES[atlas]))
    const discoveredRows = otherAggregates
      .filter(item => search.visible(item.packageName))
      .map(item => ({
        discovered: item,
        bundle: inventory.find(bundle => bundle.name === item.packageName),
      }))
      .filter((entry): entry is { discovered: DiscoveredAggregate; bundle: BundleInfo } =>
        entry.bundle !== undefined && entry.bundle.installed)

    const openBundle = openPackage ?? ((packageName: string) => { getPluginNavigation()?.openBundle(packageName) })
    const expandablePackages = trackedPackages.filter(name => search.visible(name) && (
      search.results?.get(name)?.members.length || (renderFactorySlot && settingsByPackage.has(name)
        && inventory.some(bundle => bundle.name === name && bundle.enabled))
    ))
    const expanded = (name: string) => search.results ? search.expanded(name) : Boolean(expandedBundles[name])
    const allExpanded = expandablePackages.length > 0 && expandablePackages.every(expanded)

    const toggleExpanded = (packageName: string) => {
      if (search.results) {
        search.setExpanded([packageName], !expanded(packageName))
        return
      }
      setExpandCommand(undefined)
      setExpandedBundles(prev => {
        const next = { ...prev }
        if (next[packageName]) delete next[packageName]
        else next[packageName] = true
        return next
      })
    }

    const toggleExpandAll = () => {
      if (expandablePackages.length === 0) return
      if (search.results) {
        search.setExpanded(expandablePackages, !allExpanded)
        return
      }
      const nextAction = allExpanded ? 'collapse' : 'expand'
      setExpandCommand(prev => ({ action: nextAction, seq: (prev?.seq ?? 0) + 1 }))
      if (nextAction === 'collapse') {
        setExpandedBundles({})
        return
      }
      const nextExpanded: Record<string, true> = {}
      for (const pkg of expandablePackages) nextExpanded[pkg] = true
      setExpandedBundles(nextExpanded)
    }

    const renderMembers = (name: string, bodyId: string, bundle: BundleInfo | undefined) => {
      const settings = bundle?.enabled && renderFactorySlot ? settingsByPackage.get(name) : undefined
      const hits = search.results?.get(name)?.members ?? []
      return (
        <div id={bodyId} className="dsh-atlas-settings-body" data-atlas-settings-body={name}>
          {settings && renderFactorySlot ? (
            <>
              <MemberFilter bodyId={bodyId} hits={hits} label={reasonLabel} />
              {renderDynamicFactorySlot(renderFactorySlot, settings.factoryName, {
                view: 'page',
                canToggle: canToggleMembers,
                ...(!search.results && expandCommand !== undefined ? { expandCommand } : {}),
              })}
            </>
          ) : (
            <>
              <p className="dsh-atlas-manager-status">{t(bundle?.enabled ? 'previewOnly' : 'previewDisabled')}</p>
              <MemberPreview locale={ctx.locale} hits={hits} label={reasonLabel} />
            </>
          )}
        </div>
      )
    }

    const renderBundleHeading = (
      packageName: string,
      displayName: string,
      canExpand: boolean,
      isExpanded: boolean,
      memberCount: string | number | undefined,
      settingsBodyId: string,
      canOpenBundle: boolean,
    ) => {
      const heading = search.results?.get(packageName)?.heading
      const match = heading && describeMatch(heading, displayName)
      const title = marked(displayName, match?.title)
      return <>
        {canExpand ? (
          <button
            type="button"
            className="dsh-atlas-settings-toggle"
            data-atlas-settings-toggle={packageName}
            aria-expanded={isExpanded}
            aria-controls={settingsBodyId}
            onClick={() => toggleExpanded(packageName)}
          >
            <ChevronArrow className="dsh-atlas-chevron" />
            <span>{title}</span>
            {memberCount !== undefined && <span className="dsh-atlas-section-count">{memberCount}</span>}
          </button>
        ) : (
          <span>{title}</span>
        )}
        {canOpenBundle && (
          <OpenDetailsButton packageName={packageName} displayName={displayName} openPackage={openBundle} />
        )}
        {match && <MatchReasons reasons={match.reasons} label={reasonLabel} />}
      </>
    }

    return (
      <div data-atlas-manager="" data-atlas-filtering={search.results ? '' : undefined}>
        <div className="dsh-atlas-manager-heading-row">
          <h4 className="dsh-atlas-manager-heading" id={listId}>{t('atlasBundles')}</h4>
          {expandablePackages.length > 0 && (
            <Tooltip label={t(allExpanded ? 'collapseAll' : 'expandAll')} side="right" portal delayMs={300} focusDelayMs={300}>
              <Button
                variant="ghost"
                size="sm"
                className="dsh-atlas-expand-all"
                data-atlas-expand-all=""
                aria-label={t(allExpanded ? 'collapseAll' : 'expandAll')}
                icon={<ExpandAllIcon expanded={allExpanded} />}
                onClick={toggleExpandAll}
              />
            </Tooltip>
          )}
          {renderFactorySlot !== undefined && (
            <div className="dsh-atlas-manager-heading-actions">
              {renderFactorySlot(DEV_SHORTCUT_FACTORY, openPackage ? { openPackage } : {})}
            </div>
          )}
        </div>
        <div className="dsh-atlas-align-bar" data-atlas-alignment-bar="">
          <div className="dsh-atlas-align-copy">
            <p className="dsh-atlas-align-target" data-atlas-align-target="">
              {dshVersion !== undefined && currentTrain !== undefined
                ? t('alignTargetDsh', { version: dshVersion, train: currentTrain })
                : t('alignTargetUnknown')}
            </p>
            {alignStage?.kind === 'checking' && (
              <p className="dsh-atlas-manager-status" role="status" data-atlas-align-status="checking">{t('alignChecking')}</p>
            )}
            {alignStage?.kind === 'applying' && (
              <p className="dsh-atlas-manager-status" role="status" data-atlas-align-status="applying">
                {t('alignApplying', {
                  current: String(alignStage.current),
                  total: String(alignStage.total),
                  name: targetLabelOf(alignStage.atlas),
                })}
              </p>
            )}
            {alignStage === undefined && alignNotice !== undefined && (
              <>
                <p
                  className="dsh-atlas-manager-status"
                  role="status"
                  data-atlas-align-status={alignNotice.kind}
                  data-error={alignNotice.kind === 'checkFailed' || alignNotice.kind === 'applyFailed' ? '' : undefined}
                >
                  {alignNotice.kind === 'upToDate'
                    ? t('alignUpToDate', { version: alignNotice.version })
                    : alignNotice.kind === 'skippedOnly'
                      ? t('alignSkippedNotice', { count: String(alignNotice.count) })
                      : alignNotice.kind === 'completed'
                      ? t(alignNotice.restart ? 'alignCompletedRestart' : 'alignCompleted', {
                        count: String(alignNotice.count),
                        version: alignNotice.version,
                      })
                      : alignNotice.kind === 'checkFailed'
                        ? t('alignCheckFailed')
                        : t('alignPartialFailed', {
                          completed: String(alignNotice.completed),
                          name: alignNotice.name,
                        })}
                </p>
                {'detail' in alignNotice && alignNotice.detail && (
                  <details className="dsh-atlas-manager-status dsh-atlas-manager-detail">
                    <summary>{t('details')}</summary>
                    <code>{alignNotice.detail}</code>
                  </details>
                )}
              </>
            )}
          </div>
          <div className="dsh-atlas-align-actions">
            {alignStage !== undefined && <StateDot state="ongoing" size={14} className="dsh-atlas-manager-spinner" />}
            {alignStage === undefined && alignPlan !== undefined && (alignPlan.changes.length > 0 || hasAlignmentWarnings) && (
              <Button
                variant="outline"
                size="sm"
                data-atlas-align-review=""
                disabled={busy}
                onClick={() => setAlignModalOpen(true)}
              >
                {alignPlan.changes.length > 0
                  ? t('alignReviewChanges', { count: String(alignPlan.changes.length) })
                  : t('alignReviewDetails')}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              data-atlas-align-check=""
              disabled={busy}
              onClick={handleCheckAlignment}
            >
              {t('alignCheck')}
            </Button>
          </div>
        </div>

        <MemberSearch search={search} t={t} />
        {/* An installation can leave the current filter before enablement succeeds. */}
        {search.results && ATLASES.map(atlas => {
          if (search.visible(ATLAS_BUNDLES[atlas])) return null
          const stage = activity?.atlas === atlas ? activity.stage : undefined
          const notice = notices[atlas]?.notice
          if (!stage && !notice) return null
          return (
            <div key={atlas} role="status" data-atlas-filtered-notice={atlas} className="dsh-atlas-manager-status">
              <strong>{t(atlas)}</strong>
              {stage ? ` · ${t(stage)}` : notice && <>
                <NoticeLine notice={notice} />
                <Diagnostic detail={'detail' in notice ? notice.detail : undefined} />
              </>}
            </div>
          )
        })}
        <ul className="dsh-atlas-manager-list" data-atlas-panel="bundles" aria-labelledby={listId}>
          {visibleAtlases.map(atlas => {
            const packageName = ATLAS_BUNDLES[atlas]
            const bundle = inventory.find(item => item.name === packageName)
            const enabled = bundle?.enabled ?? false
            const notInstalled = bundle === undefined || (bundle.availability === 'missing' && !bundle.installed)
            const denied = !canToggle || bundle?.readOnlyReason !== undefined || (!enabled && notInstalled && !canInstall)
            const showUninstall = canRemove && canUninstallAtlas(bundle)
            const stage = activity?.atlas === atlas ? activity.stage : undefined
            const notice = stage === undefined ? notices[atlas]?.notice : undefined
            const detail = stage === undefined ? notice && 'detail' in notice ? notice.detail : bundle?.error?.diagnostic : undefined
            const status = stage ?? (bundle?.error !== undefined ? 'bundleError'
              : enabled ? 'enabled' : notInstalled ? 'notInstalled' : 'disabled')
            const statusId = `${listId}-${atlas}`
            const canOpenBundle = !notInstalled && canNavigate
            const canExpand = expandablePackages.includes(packageName)
            const isExpanded = canExpand && expanded(packageName)
            const settingsBodyId = `${statusId}-settings`
            const memberCount = search.count(packageName, settingsByPackage.get(packageName)?.count)
            const onIconPress = canExpand ? () => toggleExpanded(packageName) : undefined
            const routineStatus = status === 'enabled' || (status === 'disabled' && !search.results)
            return (
              <li
                key={atlas}
                className="dsh-atlas-manager-row"
                data-atlas={atlas}
                data-atlas-state={enabled ? 'on' : 'off'}
              >
                <div className="dsh-atlas-manager-row-main">
                  {/* Artwork sizing follows PackageArtwork in @deepseek-ai/dsh-client-ui-plugin-manager@0.2.2-rc.5, src/client/PluginManagerPage.tsx. */}
                  <BundleRowIcon
                    src={ATLAS_ICONS[atlas]}
                    size={24}
                    onPress={onIconPress}
                  />
                  <div className="dsh-atlas-manager-copy">
                    <div className="dsh-atlas-manager-label">
                      {renderBundleHeading(
                        packageName,
                        t(atlas),
                        canExpand,
                        isExpanded,
                        memberCount,
                        settingsBodyId,
                        canOpenBundle,
                      )}
                    </div>
                    <div id={statusId} role="status" tabIndex={-1} ref={node => { memberStatus.current[atlas] = node }}>
                      <p
                        className={routineStatus ? 'dsh-atlas-sr-only' : 'dsh-atlas-manager-status'}
                        data-atlas-status={status}
                        data-error={status === 'bundleError' ? '' : undefined}
                      >
                        {t(status)}
                      </p>
                      {denied && <p className="dsh-atlas-manager-status">{t('writeDenied')}</p>}
                      {notice && <NoticeLine notice={notice} />}
                    </div>
                    <Diagnostic detail={detail} />
                  </div>
                  <div className="dsh-atlas-manager-control">
                    {stage && <StateDot state="ongoing" size={14} className="dsh-atlas-manager-spinner" />}
                    {showUninstall && (
                      <Tooltip label={t('uninstall')} side="top" portal delayMs={200}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="dsh-atlas-manager-trash"
                          aria-haspopup="dialog"
                          aria-label={t('uninstallLabel', { name: t(atlas) })}
                          disabled={busy}
                          icon={<IconTrashOutlineRegular size={14} />}
                          onClick={() => setUninstallTarget(atlas)}
                        />
                      </Tooltip>
                    )}
                    <Switch
                      checked={enabled}
                      label={t(atlas)}
                      disabled={busy || denied}
                      onChange={next => {
                        if (!busy && !denied) {
                          void toggle(atlas, next)
                        }
                      }}
                    />
                  </div>
                </div>
                {isExpanded && renderMembers(packageName, settingsBodyId, bundle)}
              </li>
            )
          })}
        </ul>

        {discoveredRows.length > 0 && (
          <>
            <h5 className="dsh-atlas-manager-subheading">{t('otherAggregates')}</h5>
            <ul className="dsh-atlas-manager-list" data-discovered-aggregates="">
              {discoveredRows.map(({ discovered: item, bundle }, index) => {
                const displayName = bundle.meta?.title ? ctx.locale.resolveText(bundle.meta.title) : bundle.name
                const canOpenBundle = bundle.installed && canNavigate
                const canExpand = expandablePackages.includes(bundle.name)
                const isExpanded = canExpand && expanded(bundle.name)
                const settingsBodyId = `${listId}-discovered-${index}-settings`
                const memberCount = search.count(bundle.name, item.memberCount)
                const onIconPress = canExpand ? () => toggleExpanded(bundle.name) : undefined
                return (
                  <li
                    key={bundle.name}
                    className="dsh-atlas-manager-row"
                    data-atlas-state={bundle.enabled ? 'on' : 'off'}
                  >
                    <div className="dsh-atlas-manager-row-main">
                      <BundleRowIcon
                        src={bundle.meta?.icon || ATLAS_ICONS.plugin}
                        size={24}
                        onPress={onIconPress}
                      />
                      <div className="dsh-atlas-manager-copy">
                        <div className="dsh-atlas-manager-label">
                          {renderBundleHeading(
                            bundle.name,
                            displayName,
                            canExpand,
                            isExpanded,
                            memberCount,
                            settingsBodyId,
                            canOpenBundle,
                          )}
                        </div>
                        <p className="dsh-atlas-manager-status">
                          {t(bundle.enabled ? 'enabled' : 'disabled')} · {memberCount ?? item.memberCount}
                        </p>
                      </div>
                      <div className="dsh-atlas-manager-control" />
                    </div>
                    {isExpanded && renderMembers(bundle.name, settingsBodyId, bundle)}
                  </li>
                )
              })}
            </ul>
          </>
        )}

        <Modal
          open={alignModalOpen && alignPlan !== undefined}
          onClose={() => setAlignModalOpen(false)}
          title={alignPlan ? t('alignModalTitle', { version: alignPlan.dshVersion }) : ''}
          description={alignPlan ? t('alignModalDesc', { version: alignPlan.dshVersion, train: alignPlan.trainTag }) : undefined}
          closeLabel={t('closeDialog')}
          footer={
            <>
              <Button
                variant="ghost"
                size="sm"
                data-modal-autofocus=""
                onClick={() => setAlignModalOpen(false)}
              >
                {t('alignCancel')}
              </Button>
              {alignPlan !== undefined && alignPlan.changes.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  data-atlas-align-confirm=""
                  disabled={busy || !canExecutePlan}
                  onClick={() => {
                    if (alignPlan === undefined || busy || !canExecutePlan) return
                    const targetPlan = alignPlan
                    setAlignModalOpen(false)
                    void applyAlignment(targetPlan)
                  }}
                >
                  {t('alignConfirm', { count: String(alignPlan.changes.length) })}
                </Button>
              )}
            </>
          }
        >
          {alignPlan !== undefined && (
            <div className="dsh-atlas-align-modal-body" data-atlas-align-modal="">
              {alignPlan.changes.length > 0 && (
                <div className="dsh-atlas-align-group">
                  <h5 className="dsh-atlas-align-group-title">
                    {t('alignChangesHeading', { count: String(alignPlan.changes.length) })}
                  </h5>
                  <ul className="dsh-atlas-align-list" data-atlas-align-changes="">
                    {alignPlan.changes.map(item => (
                      <li key={item.packageName} className="dsh-atlas-align-item" data-align-change={item.packageName}>
                        <div className="dsh-atlas-align-item-head">
                          <span>{targetLabelOf(item.atlas)}</span>
                          <code className="dsh-atlas-align-pkg">{item.packageName}</code>
                        </div>
                        <span className="dsh-atlas-align-meta">{renderChangeMeta(item)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {alignPlan.skipped.length > 0 && (
                <div className="dsh-atlas-align-group">
                  <h5 className="dsh-atlas-align-group-title">{t('alignSkippedHeading')}</h5>
                  <ul className="dsh-atlas-align-list" data-atlas-align-skipped="">
                    {alignPlan.skipped.map(item => (
                      <li
                        key={item.packageName}
                        className="dsh-atlas-align-item"
                        data-align-skipped={item.packageName}
                        data-align-skip-reason={item.reason}
                      >
                        <div className="dsh-atlas-align-item-head">
                          <span>{targetLabelOf(item.atlas)}</span>
                          <code className="dsh-atlas-align-pkg">{item.packageName}</code>
                        </div>
                        <span className="dsh-atlas-align-meta">{describeSkippedReason(item)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {alignPlan.changes.length > 0 && !canExecutePlan && (
                <p className="dsh-atlas-manager-status">{t('writeDenied')}</p>
              )}
            </div>
          )}
        </Modal>

        <Modal
          open={uninstallTarget !== undefined}
          onClose={() => setUninstallTarget(undefined)}
          title={uninstallTarget ? t('uninstallLabel', { name: t(uninstallTarget) }) : ''}
          tone="warning"
          description={t('uninstallConfirm')}
          closeLabel={t('closeDialog')}
          footer={
            <>
              <Button
                variant="ghost"
                size="sm"
                data-modal-autofocus=""
                onClick={() => setUninstallTarget(undefined)}
              >
                {t('cancelUninstall')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="dsh-atlas-manager-danger"
                disabled={!canRemove || busy || uninstallTarget === undefined}
                onClick={() => {
                  if (uninstallTarget === undefined || !canRemove || busy) return
                  const target = uninstallTarget
                  setUninstallTarget(undefined)
                  memberStatus.current[target]?.focus()
                  void uninstall(target)
                }}
              >
                {t('uninstall')}
              </Button>
            </>
          }
        />
      </div>
    )
  }

  ctx.effect(() => ctx.locale.register(NS, LABELS), `${NS}: locale`)
  registerPluginTab(ctx, { id: NS, label: () => t('tab'), title: () => t('selfBundle'), Panel: AtlasPage })
  ctx.effect(() => {
    const refreshIfObserved = () => {
      if (observers > 0) void refresh()
    }
    const changed = ctx.remote.$on('plugin-manager/changed', refreshIfObserved)
    const reset = ctx.on('connection/reset', refreshIfObserved)
    const panel = ctx.slots.inject(CONFIG_SLOT, () => ctx.slots.register(
      { name: CONFIG_SLOT, key: PACKAGE },
      ({ view, useRemoteAccess, renderFactorySlot }) => view === 'page'
        ? <AtlasPage useRemoteAccess={useRemoteAccess} renderFactorySlot={renderFactorySlot} />
        : null,
    ))

    return () => {
      disposed = true
      panel()
      reset()
      changed()
    }
  }, `${NS}: modules tab and detail panel`)
}
