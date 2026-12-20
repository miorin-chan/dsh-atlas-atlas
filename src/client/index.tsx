import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remote-access/client'
import type { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import type { PluginTabProps } from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import { Button, IconChevronDownOutlineRegular, IconRightUpOutlineRegular, Modal, Switch, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import type { PropsRenderFactories, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-plugin-manager/remote'
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { topics, type Topic } from '../lib/atlas.js'
import { groups, topicSelection, type Batch, type Demand, type Item, type Leaf, type Owner, type VersionRow } from '../lib/requests.js'
import {
  activeBatch, batchLabels, cleanupBatch, cleanupLabels, failureLabels, resumePlan, reviewableBatch, skipLabels, sourceLabels,
  stepLabel, stepLabels, versionBatch,
} from './batches.js'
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
  'scenario:focus': 'focus', 'scenario:background': 'background', 'scenario:projects': 'projects',
  'scenario:files': 'files', 'scenario:habits': 'habits', user: 'user',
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

  function sourceNames(leaf: Leaf, entries: Owner[]) {
    return entries.map(owner => t(leaf === 'collapsed' && owner === 'scenario:focus' ? 'startup' : names[owner])).join(' / ')
  }

  function summary(batch: Batch) {
    const { state, steps } = batch
    const done = steps.filter(step => step.state === 'done').length
    const current = steps.find(step => step.state === 'install' || step.state === 'start' || step.state === 'stop'
      || step.state === 'align' || step.state === 'remove')
    const action = current && `${resolve(MEMBER_CATALOG[current.leaf].title)} · ${t(stepLabels[current.state])}`
    const prefix = cleanupBatch(batch) ? t('cleanupTitle') : versionBatch(batch) ? t('versionTitle') : ''
    const title = (prefix ? `${prefix} · ` : '') + t(batchLabels[state])
    return { done, current, action, title, progress: `${t('stepDone')} ${done}/${steps.length}` }
  }

  function BatchProgress({ batch, requests, writable, canInstall }: {
    batch: Batch; requests: ReturnType<typeof useRequests>; writable: boolean; canInstall: boolean
  }) {
    const { items, busy, saving, stopping, confirmation, readFailed, stop, resume } = requests
    const { id, state, steps, error } = batch
    const heading = useId()
    const panel = useRef<HTMLDivElement>(null)
    const running = activeBatch(batch)
    const plan = items && resumePlan(batch, items)
    const locked = !writable || busy || !!readFailed || !!confirmation || !!requests.versions || !!requests.cleanup
    const { done, current, action, title, progress } = summary(batch)
    // Bring the controls into view once after confirmation, without moving other windows or following every poll.
    useEffect(() => {
      if (saving && running) panel.current?.scrollIntoView({ block: 'start' })
    }, [saving, running])
    return <div data-atlas-batch={state} role="group" aria-labelledby={heading} ref={panel}>
      <div className="atlas-line atlas-batch-heading">
        <div>
          <strong id={heading}>{title}</strong> · {progress}
          {action && <div>{action}</div>}
        </div>
        {state === 'running' && <Button size="sm" variant="outline" data-atlas-stop=""
          disabled={!writable || !!readFailed || stopping || (cleanupBatch(batch) && !requests.canCleanup)}
          onClick={() => void stop(id)}>{t('stopBatch')}</Button>}
        {plan && <Button size="sm" variant="outline" data-atlas-resume=""
          disabled={locked || plan.needsVoice || (!canInstall && !!plan.command.installs.length)}
          onClick={() => resume(plan.command)}>{t('resumeBatch')}</Button>}
        {reviewableBatch(batch, 'versions') && <Button size="sm" variant="outline" data-atlas-resume="" disabled={locked || !requests.canAlign}
          onClick={() => requests.checkVersions(id)}>{t('reviewVersions')}</Button>}
        {reviewableBatch(batch, 'cleanup') && <Button size="sm" variant="outline" data-atlas-resume="" disabled={locked || !requests.canCleanup}
          onClick={() => requests.checkCleanup(id)}>{t('reviewCleanup')}</Button>}
      </div>
      <progress aria-labelledby={heading} aria-valuetext={progress} max={steps.length} value={done} />
      {error && error !== 'restart-required' && <div role="alert" data-atlas-error={error}>{t(failureLabels[error])}</div>}
      {plan?.needsVoice && error !== 'voiceRequired' && <div role="alert">{t('voiceRequired')}</div>}
      <ol tabIndex={0} aria-labelledby={heading}>
        {steps.map(step => <li key={step.leaf} data-atlas-step={step.leaf} data-step-state={step.state}
          aria-current={current === step ? 'step' : undefined}>
          <span>{resolve(MEMBER_CATALOG[step.leaf].title)}
            {step.version && <small className="atlas-hint">{t(step.version.kind)} · {step.version.kind !== 'reinstall' && `${step.version.from} → `}{step.version.to}</small>}
          </span><span>{t(stepLabel(step, items ?? []))}</span>
        </li>)}
      </ol>
    </div>
  }

  function VersionEntry({ row, item }: { row: VersionRow; item: Item }) {
    const targets = owners.filter(owner => item.requests[owner])
    const running = targets.some(owner => item.requests[owner] === 'run')
    return <li data-atlas-version={row.leaf} data-kind={row.kind}>
      <div className="atlas-version-name"><strong>{resolve(MEMBER_CATALOG[row.leaf].title)}</strong><span>{t(row.kind)}</span></div>
      <code>{item.packageName}</code>
      {row.kind === 'skip' ? <div>{row.from && `${row.from} · `}{t(skipLabels[row.reason])}</div> : <>
        <div>{row.kind !== 'reinstall' && `${row.from} → `}{row.to}</div>
        {row.missing && <strong data-atlas-reinstall="">{t(running ? 'reinstallEnabled' : 'reinstallDisabled')}</strong>}
      </>}
      {targets.length > 0 && <div data-version-sources="">{t('versionSources')} · {sourceNames(item.leaf, targets)}</div>}
    </li>
  }

  function VersionDialog({ requests }: { requests: ReturnType<typeof useRequests> }) {
    const { versions, closePreview, align, busy, canAlign, readFailed, stale } = requests
    const rows = versions?.rows ?? []
    const changes = rows.filter(row => row.kind !== 'skip')
    const skipped = rows.filter(row => row.kind === 'skip')
    const count = (kind: VersionRow['kind']) => `${t(kind)} ${rows.filter(row => row.kind === kind).length}`
    return <Modal open={!!versions} title={t('versionTitle')} closeLabel={t('closeDialog')} onClose={closePreview}
      footer={<>
        <Button variant="ghost" size="sm" data-modal-autofocus="" data-atlas-version-cancel="" onClick={closePreview}>
          {t(changes.length ? 'cancel' : 'closeDialog')}
        </Button>
        {changes.length > 0 && <Button variant="outline" size="sm" data-atlas-align=""
          disabled={!canAlign || busy || !!readFailed || stale} onClick={align}>{t('confirmVersions')} ({changes.length})</Button>}
      </>}>
      {versions && <div data-atlas-version-review="">
        {rows.length > 0 ? <strong>{count('upgrade')} · {count('downgrade')}
          {changes.some(row => row.kind === 'reinstall') && ` · ${count('reinstall')}`} · {count('skip')}</strong> : t('versionEmpty')}
        {changes.length > 0 && <div>{t('versionImpact')}</div>}
        {(!canAlign || readFailed || stale) && <div role="alert">{t(!canAlign ? 'writeDenied' : readFailed ? 'failed' : 'versionStale')}</div>}
        {rows.length > 0 && <ul tabIndex={0} aria-label={t('versionTitle')}>
          {[...changes, ...skipped].map(row => <VersionEntry key={row.leaf} row={row}
            item={versions.items.find(item => item.leaf === row.leaf)!} />)}
        </ul>}
      </div>}
    </Modal>
  }

  function CleanupDialog({ requests }: { requests: ReturnType<typeof useRequests> }) {
    const { cleanup, closePreview, remove, busy, canCleanup, readFailed, stale } = requests
    const [selected, setSelected] = useState<Leaf[]>([])
    if (!cleanup) return null
    const ready = cleanup.rows.filter(row => row.reason === 'ready')
    const skipped = cleanup.rows.filter(row => row.reason !== 'ready')
    const leaves = ready.filter(row => selected.includes(row.leaf)).map(row => row.leaf)
    const warning = !canCleanup ? t('writeDenied') : readFailed ? t('failed') : stale ? t('cleanupStale') : undefined
    const locked = busy || !!warning
    return <Modal open tone="warning" title={t('cleanupTitle')} closeLabel={t('closeDialog')} onClose={closePreview}
      footer={<>
        <Button variant="ghost" size="sm" data-modal-autofocus="" data-atlas-cleanup-cancel="" onClick={closePreview}>
          {t(ready.length ? 'cancel' : 'closeDialog')}
        </Button>
        {ready.length > 0 && <Button variant="outline" size="sm" data-atlas-remove="" disabled={locked || !leaves.length}
          onClick={() => remove(leaves)}>{t('confirmCleanup')} ({leaves.length})</Button>}
      </>}>
      <div data-atlas-cleanup-review="">
        <strong>{ready.length ? `${t('cleanupReady')} ${ready.length} · ${t('skip')} ${skipped.length}` : t('cleanupEmpty')}</strong>
        {ready.length > 0 && <div>{t('cleanupImpact')}</div>}
        {warning && <div role="alert">{warning}</div>}
        {cleanup.rows.length > 0 && <ul tabIndex={0} aria-label={t('cleanupTitle')}>
          {[...ready, ...skipped].map(({ leaf, source, reason, version }) => {
            const item = cleanup.items.find(item => item.leaf === leaf)!
            const title = resolve(MEMBER_CATALOG[leaf].title)
            const targets = owners.filter(owner => item.requests[owner])
            const status = item.actual === 'running' && reason !== 'running' ? t('running') : item.actual === 'stopped' ? t('disabled') : undefined
            const details = <span className="atlas-cleanup-info">
              <strong>{title}</strong>
              <code>{item.packageName}</code>
              {(version || source || status) && <span>{[version, source && t(sourceLabels[source]), status].filter(Boolean).join(' · ')}</span>}
              {reason === 'ready' ? <span>{t('cleanupClear')}</span> : <>
                <span>{t('skip')} · {t(cleanupLabels[reason])}</span>
                {targets.length > 0 && <span data-cleanup-sources="">{t('versionSources')} · {sourceNames(leaf, targets)}</span>}
              </>}
            </span>
            return <li key={leaf} data-atlas-cleanup-row={leaf} data-reason={reason}>
              {reason === 'ready' ? <label>
                <input type="checkbox" checked={leaves.includes(leaf)} disabled={locked} onChange={event => {
                  const checked = event.currentTarget.checked
                  setSelected(previous => checked ? [...previous, leaf] : previous.filter(key => key !== leaf))
                }} />{details}
              </label> : details}
            </li>
          })}
        </ul>}
      </div>
    </Modal>
  }

  function Sources({ item }: { item: Item }) {
    const { requests, status } = item
    const kept = owners.filter(owner => requests[owner])
    const enabled = kept.filter(owner => requests[owner] === 'run')
    const same = kept.length === enabled.length
    return <div data-sources="" role="status">
      {t('retained')} {kept.length}{same ? ' · ' : <>{'　'}{sourceNames(item.leaf, kept)}<br /></>}
      {t('enabledBy')} {enabled.length}　{sourceNames(item.leaf, enabled)}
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
    const canRemove = useRemoteAccess('pluginManager/removeBundle')
    const canUpdate = useRemoteAccess('pluginManager/updateBundle')
    const requests = useRequests(bundles && plugins, writable, canInstall, canRemove, canUpdate)
    const { items, batches, busy, error, readFailed, confirmation, submit, retry, cancel, refresh } = requests
    const resuming = confirmation?.action === 'resume' && batches.find(batch => batch.id === confirmation.id)
    const switches = resuming ? resuming.steps.filter(step => {
      const item = items?.find(item => item.leaf === step.leaf)
      return step.state !== 'done' && step.state !== 'blocked' && (item?.status === 'start' || item?.status === 'stop')
    }) : []
    const locked = !writable || busy || !!readFailed || !!confirmation || !!requests.versions || !!requests.cleanup
    const restart = new Set(batches.filter(batch => batch.state === 'restart-required').flatMap(batch => batch.steps.map(step => step.leaf)))
    const processing = new Set(batches.filter(activeBatch).flatMap(batch => batch.steps.map(step => step.leaf)))
    const pendingChange = ({ status }: Item) => status === 'install' || status === 'start' || status === 'stop'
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
      const disabled = locked || restart.has(leaf) || !state || (!canInstall && actual === 'absent')
      const pending = !processing.has(leaf) && pendingChange(item)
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
      const disabled = blocked || search.filtering || !changes.length || locked
        || selection.some(item => restart.has(item.leaf) || !knownState(item) || (!canInstall && item.actual === 'absent' && !checked))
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
      const issues = rows.filter(item => pendingChange(item) ? !processing.has(item.leaf)
        : !['satisfied', 'idle', 'cleanup-candidate'].includes(item.status)).length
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

    return <><div data-atlas-manager="" aria-busy={busy}>
      <style>{CSS}</style>
      <div className="atlas-line atlas-intro">
        <span className="atlas-hint">{t('intro')}</span>
        <div className="atlas-actions">
          <Button variant="outline" size="sm" data-atlas-versions="" disabled={!items || !requests.canAlign || locked}
            onClick={() => requests.checkVersions()}>{t(requests.checking === 'versions' ? 'checkingVersions' : 'checkVersions')}</Button>
          <Button variant="outline" size="sm" data-atlas-cleanup="" disabled={!items || !requests.canCleanup || locked}
            onClick={() => requests.checkCleanup()}>{t(requests.checking === 'cleanup' ? 'checkingCleanup' : 'checkCleanup')}</Button>
          {renderFactorySlot?.(DEV_SHORTCUT_FACTORY, openPackage ? { openPackage } : {})}
        </div>
      </div>
      {!writable && <div role="alert">{t('writeDenied')}</div>}
      {readFailed && <div role="alert">{t(readFailed === 'unverified' ? 'unverified' : 'failed')}
        <Button size="sm" variant="outline" onClick={refresh}>{t('retry')}</Button></div>}
      {error && <div role="alert" data-atlas-error={error}>{t(failureLabels[error])}</div>}
      {busy && !batches.some(activeBatch) && <progress aria-label={t(requests.checking === 'cleanup' ? 'checkingCleanup'
        : requests.checking === 'versions' ? 'checkingVersions' : 'saving')} />}
      {batches.map(batch => <BatchProgress key={batch.id} batch={batch} requests={requests} writable={writable} canInstall={canInstall} />)}
      {!items && !readFailed && <div role="status">{t('loading')}</div>}
      {items && <MemberSearch search={search} t={t} />}
      {topics.map(section)}
      <VersionDialog requests={requests} />
      {requests.cleanup && <CleanupDialog key={requests.cleanup.token} requests={requests} />}
      <Modal open={!!confirmation} title={`${t('review')} (${confirmation?.installs.length ?? 0})`}
        closeLabel={t('closeDialog')} onClose={cancel}
        footer={<>
          <Button variant="ghost" size="sm" data-modal-autofocus="" data-atlas-cancel="" onClick={cancel}>{t('cancel')}</Button>
          <Button variant="outline" size="sm" data-atlas-confirm="" disabled={busy || !!readFailed || !canInstall || !writable}
            onClick={() => { if (confirmation) void submit(confirmation) }}>{t('confirm')}</Button>
        </>}>
        {confirmation && <ul data-atlas-installs="" tabIndex={0} aria-label={t('review')}>
          {confirmation.installs.map(name => {
            const item = items?.find(row => row.packageName === name)
            return <li key={name}>
              {resuming && item && <div>{resolve(MEMBER_CATALOG[item.leaf].title)}</div>}
              <code>{name}</code>
            </li>
          })}
          {switches.map(({ leaf }) => <li key={leaf} data-atlas-resume-switch="">
            {resolve(MEMBER_CATALOG[leaf].title)} · {t(items?.find(item => item.leaf === leaf)?.status === 'start' ? 'pendingStart' : 'pendingStop')}
          </li>)}
        </ul>}
      </Modal>
    </div>
    {/* A live region inside the busy manager could defer all announcements until the operation finishes. */}
    <div className="atlas-announcement" role="status" aria-atomic="true">
      {batches.map(batch => {
        const { title, progress, action } = summary(batch)
        return <div key={batch.id}>{[title, progress, action].filter(Boolean).join(' · ')}</div>
      })}
    </div></>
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
