import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remote-access/client'
import type { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import type { PluginTabProps } from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import { Button, IconRightUpOutlineRegular, Modal, Switch, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import type { PropsRenderFactories, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-plugin-manager/remote'
import { useSyncExternalStore } from 'react'
import { groups, type Demand, type Item, type Owner } from '../lib/requests.js'
import { LABELS, type AtlasLabelKey, type Language } from './labels.js'
import { MEMBER_CATALOG } from './member-catalog.js'
import { knownState, MemberSearch, useMemberSearch } from './member-search.js'
import { registerPluginTab } from './plugin-tab.js'
import { icons } from './published-icons.js'
import { marked, MatchReasons, useReasonLabel } from './search-evidence.js'
import { CSS } from './styles.js'
import { useRequests } from './use-requests.js'

const NS = 'dsh-atlas-atlas'
const CONFIG_SLOT = 'plugins.bundle.config'
const DEV_SHORTCUT_FACTORY = 'dsh-atlas-dev.manager-shortcut'
const names = { 'topic:runtime': 'topic', 'scenario:focus': 'focus', 'scenario:background': 'background', user: 'user' } as const
const owners = Object.keys(names) as Owner[]
const sections = {
  runtime: groups['topic:runtime'],
  scenes: [...new Set([...groups['scenario:focus'], ...groups['scenario:background']])],
}
export const inject = ['locale', 'slots']
type ClientContext = Pick<Context, 'effect' | 'get'> & { locale: LocaleRuntime; slots: SlotRegistry }
type TabNavigation = Pick<PluginTabProps, 'openPackage'>
type PanelProps = Pick<PropsRuntime<typeof CONFIG_SLOT>, 'useRemoteAccess'> & Partial<PropsRenderFactories & TabNavigation>

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface SlotFactoryMap {
    'dsh-atlas-dev.manager-shortcut': { scope: 'root'; props: Partial<TabNavigation> }
  }
  interface LocaleNamespaceMap {
    'dsh-atlas-atlas': AtlasLabelKey
  }
}

export function apply(ctx: ClientContext): void {
  const t = ctx.locale.bind(NS)
  const subscribe = (notify: () => void) => ctx.locale.subscribe(notify)
  const active = () => ctx.locale.getSnapshot().active
  const resolve = (text: Record<Language, string>) => ctx.locale.resolveText(text)

  function Sources({ item }: { item: Item }) {
    const { requests, status } = item
    const kept = owners.filter(owner => requests[owner])
    const enabled = kept.filter(owner => requests[owner] === 'run')
    const list = (entries: Owner[]) => entries.map(owner => t(names[owner])).join(' / ')
    const same = kept.length === enabled.length
    return <div data-sources="" role="status">
      {t('retained')} {kept.length}{same ? ' · ' : <>{'　'}{list(kept)}<br /></>}
      {t('enabledBy')} {enabled.length}　{list(enabled)}
      {requests['scenario:focus'] === 'run' && requests['scenario:background'] === 'run' && status === 'satisfied'
        && <div className="atlas-hint">{t('together')}</div>}
      {status === 'cleanup-candidate' && <div>{t('cleanup')}</div>}
    </div>
  }

  function AtlasPage({ useRemoteAccess, renderFactorySlot, openPackage }: PanelProps) {
    const language = useSyncExternalStore(subscribe, active)
    const bundles = useRemoteAccess('pluginManager/listBundles')
    const plugins = useRemoteAccess('pluginManager/listPlugins')
    const writable = useRemoteAccess('pluginManager/setBundleEnabled')
    const canInstall = useRemoteAccess('pluginManager/installBundle')
    const { items, busy, error, readFailed, confirmation, submit, retry, cancel, refresh } = useRequests(
      bundles && plugins, writable, canInstall,
    )
    const search = useMemberSearch(items, resolve)
    const reasonLabel = useReasonLabel(language, t)
    if (!bundles || !plugins) return <p role="alert">{t('readDenied')}</p>
    const navigation = openPackage ? undefined : ctx.get('pluginNavigation')
    const open = openPackage ?? navigation?.openBundle?.bind(navigation)

    function member(item: Item, runtime: boolean) {
      const { leaf, actual, requests, revisions, status, packageName } = item
      const meta = MEMBER_CATALOG[leaf]
      const title = resolve(meta.title)
      const description = resolve(meta.description)
      const hit = search.hits.get(leaf)
      if (!hit) return null
      const state = knownState(item)
      const change = (owner: Owner, demand: Demand) => void submit([{ leaf, owner, demand, revision: revisions[owner] ?? 0 }])
      const disabled = !writable || busy || !!confirmation || !state || (!canInstall && actual === 'absent')
      const pending = status === 'install' || status === 'start' || status === 'stop'
      const alert = pending ? t('pending') : status === 'conflict' || status === 'unverified' || status === 'external-start'
        || status === 'external-stop' || status === 'source-changed' || status === 'removed' ? t(status) : undefined
      return <article key={leaf} data-leaf={leaf} data-user={requests.user ?? 'release'} data-paused={!!item.paused}
        data-status={status} data-actual={actual}>
        <div className="atlas-line">
          <div className="atlas-name">
            <img src={icons[leaf]} width={22} height={22} alt="" />
            <span>{marked(title, hit.title)}</span>
            {state && <span className="atlas-state">{t(status === 'external-stop' ? 'manual' : state === 'enabled' ? 'running' : state)}</span>}
            {open && actual !== 'absent' && <Tooltip label={t('openBundleDetails', { name: title })} side="top" portal delayMs={200}>
              <Button size="sm" variant="ghost" data-action="detail" data-atlas-open={packageName}
                icon={<IconRightUpOutlineRegular size={14} aria-hidden />} aria-label={t('openBundleDetails', { name: title })}
                onClick={() => open(packageName)} />
            </Tooltip>}
          </div>
          {runtime && <label data-action="runtime">{t(item.paused ? 'paused' : 'ask')}
            <Switch label={`${title} · ${t(item.paused ? 'paused' : 'ask')}`} checked={requests['topic:runtime'] === 'run'} disabled={disabled}
              onChange={next => change('topic:runtime', next ? 'run' : 'release')} />
          </label>}
        </div>
        <div className="atlas-hint">{marked(description, hit.description)}</div>
        <MatchReasons reasons={hit.reasons} label={reasonLabel} />
        {alert && <div role="alert">{alert}</div>}
        <Sources item={item} />
        <div className="atlas-actions" role="group" aria-label={title}>
          {(['keep', 'run'] as const).map(demand => {
            const selected = requests.user === demand
            return <Button key={demand} size="sm" variant="outline" data-action={demand} aria-pressed={selected}
              disabled={disabled} onClick={() => change('user', selected ? 'release' : demand)}>{t(demand)}</Button>
          })}
          {pending && <Button size="sm" variant="outline" data-action="retry" disabled={disabled}
            onClick={() => retry(item)}>{t('retry')}</Button>}
        </div>
      </article>
    }

    // The topic always operates on the complete selection, including members hidden by a filter.
    function master() {
      const owner = 'topic:runtime'
      const members = items?.filter(item => item.requests[owner] === 'run' || item.paused) ?? []
      const checked = members.some(item => item.requests[owner] === 'run')
      const selected = members.filter(item => checked ? item.requests[owner] === 'run' : item.paused)
      return <label data-action="runtime-master">
        <span className="atlas-hint">{t(!selected.length ? 'choose' : checked ? 'pause' : 'resume')}</span>
        <Switch checked={checked} label={t('runtime')}
          disabled={!selected.length || !writable || busy || !!confirmation || selected.some(item => !knownState(item))}
          onChange={next => void submit(selected.map(item => ({
            leaf: item.leaf, owner, demand: next ? 'run' : 'release', revision: item.revisions[owner] ?? 0,
            ...(!next && { paused: true }),
          })))} />
      </label>
    }

    function section(id: keyof typeof sections) {
      const rows = sections[id].map(leaf => items?.find(item => item.leaf === leaf))
        .filter((item): item is Item => !!item && search.hits.has(item.leaf))
      return rows.length > 0 && <section>
        <div className="atlas-line atlas-heading"><h3>{t(id)}</h3>{id === 'runtime' && master()}</div>
        <div className="atlas-group">{rows.map(item => member(item, id === 'runtime'))}</div>
      </section>
    }

    return <div data-atlas-manager="" aria-busy={busy}>
      <style>{CSS}</style>
      <div className="atlas-line">
        <span className="atlas-hint">{t('intro')}</span>
        {renderFactorySlot?.(DEV_SHORTCUT_FACTORY, openPackage ? { openPackage } : {})}
      </div>
      {(!writable || !canInstall) && <div role="alert">{t('writeDenied')}</div>}
      {readFailed && <div role="alert">{t(readFailed === 'unverified' ? 'unverified' : 'failed')}
        <Button size="sm" variant="outline" onClick={refresh}>{t('retry')}</Button></div>}
      {error && <div role="alert" data-atlas-error={error}>
        {t(error === 'read-only' ? 'writeDenied' : error === 'restart-required' ? 'restart' : error === 'invalid' ? 'failed' : error)}
      </div>}
      {busy && <progress aria-label={t('saving')} />}
      {!items && !readFailed && <div role="status">{t('loading')}</div>}
      {items && <MemberSearch search={search} t={t} />}
      {section('runtime')}
      {section('scenes')}
      <Modal open={!!confirmation} title={t('review')} closeLabel={t('closeDialog')} onClose={cancel}
        footer={<>
          <Button variant="ghost" size="sm" data-modal-autofocus="" data-atlas-cancel="" onClick={cancel}>{t('cancel')}</Button>
          <Button variant="outline" size="sm" data-atlas-confirm="" disabled={busy || !canInstall || !writable}
            onClick={() => { if (confirmation) void submit(confirmation) }}>{t('confirm')}</Button>
        </>}>
        {confirmation?.installs.map(name => <div key={name}><code style={{ overflowWrap: 'anywhere' }}>{name}</code></div>)}
      </Modal>
    </div>
  }

  ctx.effect(() => ctx.locale.register(NS, LABELS), `${NS}: locale`)
  registerPluginTab(ctx, { id: NS, label: () => t('tab'), title: () => t('selfBundle'), Panel: AtlasPage })
  ctx.effect(() => ctx.slots.inject(CONFIG_SLOT, () => ctx.slots.register(
    { name: CONFIG_SLOT, key: '@miorin/dsh-atlas-atlas' },
    ({ view, useRemoteAccess, renderFactorySlot }) => view === 'page'
      ? <AtlasPage useRemoteAccess={useRemoteAccess} renderFactorySlot={renderFactorySlot} />
      : null,
  )), `${NS}: detail panel`)
}
