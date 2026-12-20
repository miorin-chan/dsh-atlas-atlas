import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remote-access/client'
import type { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import type { PluginTabProps } from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import { Button, IconChevronDownOutlineRegular, IconRightUpOutlineRegular, Modal, Switch, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import type { PropsRenderFactories, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-plugin-manager/remote'
import { useId, useState, useSyncExternalStore } from 'react'
import { topics, type Topic } from '../lib/atlas.js'
import { groups, topicSelection, type Demand, type Item, type Owner } from '../lib/requests.js'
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
const names = {
  'topic:workspace': 'workspaceName', 'topic:session': 'sessionName', 'topic:list': 'listName',
  'topic:continuity': 'continuityName', 'topic:visual': 'visualName', 'topic:plugin': 'pluginName',
  'topic:mobile': 'mobileName', 'topic:runtime': 'runtimeName', 'topic:voice': 'voiceName',
  'scenario:focus': 'focus', 'scenario:background': 'background', user: 'user',
} as const satisfies Record<Owner, AtlasLabelKey>
const owners = Object.keys(names) as Owner[]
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
      {enabled.length > 1 && status === 'satisfied'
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
    const groupId = useId()
    const [expanded, setExpanded] = useState<Partial<Record<Topic, boolean>>>({ runtime: true })
    if (!bundles || !plugins) return <p role="alert">{t('readDenied')}</p>
    const navigation = openPackage ? undefined : ctx.get('pluginNavigation')
    const open = openPackage ?? navigation?.openBundle?.bind(navigation)

    function member(item: Item, topic: Topic) {
      const { leaf, actual, requests, revisions, status, packageName } = item
      const meta = MEMBER_CATALOG[leaf]
      const title = resolve(meta.title)
      const description = resolve(meta.description)
      const hit = search.hits.get(leaf)
      if (!hit) return null
      const state = knownState(item)
      const owner = `topic:${topic}` as const
      const ask = t(item.paused ? 'paused' : 'ask', { name: t(names[owner]) })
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
          <label data-action={topic}>{ask}
            <Switch label={`${title} · ${ask}`} checked={requests[owner] === 'run'} disabled={disabled || (!!item.needsVoiceInput && !requests[owner])}
              onChange={next => change(owner, next ? 'run' : 'release')} />
          </label>
        </div>
        <div className="atlas-hint">{marked(description, hit.description)}</div>
        <MatchReasons reasons={hit.reasons} label={reasonLabel} />
        {item.needsVoiceInput && <div className="atlas-hint" data-voice-required="">{t('voiceRequired')}</div>}
        {alert && <div role="alert">{alert}</div>}
        <Sources item={item} />
        <div className="atlas-actions" role="group" aria-label={title}>
          {(['keep', 'run'] as const).map(demand => {
            const selected = requests.user === demand
            return <Button key={demand} size="sm" variant="outline" data-action={demand} aria-pressed={selected}
              disabled={disabled || (!!item.needsVoiceInput && demand === 'run' && !selected)}
              onClick={() => change('user', selected ? 'release' : demand)}>{t(demand)}</Button>
          })}
          {pending && <Button size="sm" variant="outline" data-action="retry"
            disabled={disabled || (!!item.needsVoiceInput && status !== 'stop' && Object.values(requests).includes('run'))}
            onClick={() => retry(item)}>{t('retry')}</Button>}
        </div>
      </article>
    }

    function master(id: Topic, rows: Item[]) {
      const { checked, changes } = topicSelection(items ?? [], `topic:${id}`)
      const selection = rows.filter(item => changes.some(change => change.leaf === item.leaf))
      const blocked = !checked && selection.some(item => item.needsVoiceInput)
      const disabled = blocked || search.filtering || !changes.length || !writable || busy || !!confirmation
        || selection.some(item => !knownState(item) || (!canInstall && item.actual === 'absent' && !checked))
      const action = search.filtering ? t('filtered') : blocked ? t('voiceRequired') : !changes.length ? t('choose') : checked ? t('pause')
        : selection.some(item => item.paused) ? t('resume') : t('startDefaults')
      const description = !blocked && !search.filtering && changes.length ? `${action} (${changes.length})` : action
      return <label data-action={`${id}-master`}>
        <span className="atlas-hint">{description}</span>
        <Switch checked={checked} label={`${t(id)} · ${description}`} disabled={disabled}
          onChange={() => { if (!disabled) void submit(changes) }} />
      </label>
    }

    function section(id: Topic) {
      const leaves = groups[`topic:${id}`]
      const rows = leaves.map(leaf => items?.find(item => item.leaf === leaf))
        .filter((item): item is Item => !!item && search.hits.has(item.leaf))
      if (!rows.length) return null
      const visible = search.filtering || !!expanded[id]
      const listId = `${groupId}-${id}`
      const issues = rows.filter(item => !['satisfied', 'idle', 'cleanup-candidate'].includes(item.status)).length
      const heading = <>{t(id)}<span className="atlas-hint">{rows.length}</span>
        {issues > 0 && <span className="atlas-warning">{t('attention')} {issues}</span>}</>
      return <section key={id} data-section={id} aria-labelledby={`${listId}-title`}>
        <div className="atlas-line atlas-heading">
          <h3 id={`${listId}-title`}>{search.filtering ? heading :
            <Button variant="ghost" size="sm" data-action={`${id}-expand`} className="atlas-expand"
              aria-expanded={visible} aria-controls={listId}
              onClick={() => setExpanded(current => ({ ...current, [id]: !current[id] }))}>
              <IconChevronDownOutlineRegular size={14} aria-hidden />{heading}
            </Button>}</h3>
          {master(id, rows)}
        </div>
        <div className="atlas-group" id={listId} hidden={!visible}>{visible && rows.map(item => member(item, id))}</div>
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
      {topics.map(section)}
      <Modal open={!!confirmation} title={`${t('review')} (${confirmation?.installs.length ?? 0})`}
        closeLabel={t('closeDialog')} onClose={cancel}
        footer={<>
          <Button variant="ghost" size="sm" data-modal-autofocus="" data-atlas-cancel="" onClick={cancel}>{t('cancel')}</Button>
          <Button variant="outline" size="sm" data-atlas-confirm="" disabled={busy || !canInstall || !writable}
            onClick={() => { if (confirmation) void submit(confirmation) }}>{t('confirm')}</Button>
        </>}>
        {confirmation && <ul data-atlas-installs="" tabIndex={0} aria-label={t('review')}>
          {confirmation.installs.map(name => <li key={name}><code>{name}</code></li>)}
        </ul>}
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
