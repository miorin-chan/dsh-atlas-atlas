import type { BundleInfo } from '@deepseek-ai/dsh-api-remotes/client'
import type { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import { Button, IconCloseOutlineRegular, IconSearchOutlineRegular, Input } from '@deepseek-ai/dsh-client-ui-primitives'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ATLAS_BUNDLES, type Atlas, type DiscoveredAggregate } from '../lib/atlas.js'
import { indexBundle, MEMBER_FILTERS, searchBundles, type MemberHit, type MemberStateFilter, type MemberStates } from '../lib/search.js'
import { describeMatch } from '../lib/search-match.js'
import { LABELS, type AtlasLabelKey } from './labels.js'
import { useFactoryHighlights } from './match-highlights.js'
import { marked, MatchReasons, type ReasonLabel } from './search-evidence.js'
import { MEMBER_CATALOG } from './member-catalog.js'

const themes = Object.keys(ATLAS_BUNDLES) as Atlas[]

export function useMemberSearch(
  inventory: readonly BundleInfo[] | 'failed' | undefined, discovered: readonly DiscoveredAggregate[],
  readStates?: () => Promise<MemberStates>,
) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<MemberStateFilter>('all')
  const [states, setStates] = useState<MemberStates | 'failed'>()
  const [retry, setRetry] = useState(0)
  const [overrides, setOverrides] = useState<Readonly<Record<string, boolean>>>({})
  const index = useMemo(() => {
    if (!inventory || inventory === 'failed') return []
    const byName = new Map(inventory.map(bundle => [bundle.name, bundle]))
    const official = themes.map(atlas => {
      const name = ATLAS_BUNDLES[atlas]
      const titles = Object.fromEntries(Object.entries(LABELS).map(([language, labels]) => [language, labels[atlas]]))
      return indexBundle(name, titles, byName.get(name), MEMBER_CATALOG[atlas])
    })
    const other = discovered.flatMap(({ packageName }) => {
      const bundle = byName.get(packageName)
      if (!bundle?.installed || official.some(item => item.name === packageName)) return []
      return [indexBundle(packageName, {}, bundle)]
    })
    return [...official, ...other]
  }, [inventory, discovered])
  // A manager change refreshes the inventory. Recheck switches then, never on a keystroke.
  const needsStates = (filter === 'enabled' || filter === 'disabled') && index.some(group => group.enabled)
  useEffect(() => {
    if (!needsStates || !readStates) {
      setStates(undefined)
      return
    }
    let current = true
    void readStates().then(
      entries => { if (current) setStates(entries) },
      () => { if (current) setStates('failed') },
    )
    return () => { current = false }
  }, [needsStates, readStates, index, retry])
  const entries = needsStates && readStates && states !== 'failed' ? states : undefined
  const results = useMemo(() => searchBundles(index, query, filter, entries), [index, query, filter, entries])
  const incomplete = needsStates && entries && index.some(group => group.enabled && group.members.some(
    ({ row }) => !row.entryId || !entries.has(row.entryId),
  ))
  const stateNotice: AtlasLabelKey | undefined = !needsStates ? undefined
    : !readStates || incomplete ? 'stateUnavailable'
      : states === 'failed' ? 'stateFailed' : !states ? 'stateLoading' : undefined
  return {
    query, results, filter, stateNotice,
    retryStates() {
      setStates(undefined)
      setRetry(n => n + 1)
    },
    select(value: MemberStateFilter) {
      if (value === filter) return
      setFilter(value)
      setOverrides({})
    },
    change(value: string) {
      setQuery(value)
      setOverrides({})
    },
    visible: (name: string) => !results || results.has(name),
    count(name: string, fallback?: number) {
      const total = index.find(group => group.name === name)?.members.length || fallback
      const hits = results?.get(name)?.members
      return hits && total ? `${hits.length}/${total}` : total
    },
    expanded: (name: string) => overrides[name] ?? Boolean(results?.get(name)?.members.length),
    setExpanded(names: readonly string[], expanded: boolean) {
      setOverrides(prev => ({ ...prev, ...Object.fromEntries(names.map(name => [name, expanded])) }))
    },
  }
}

export function MemberSearch({ search, t }: {
  search: ReturnType<typeof useMemberSearch>
  t: (key: AtlasLabelKey, params?: Record<string, string>) => string
}) {
  const { query, filter, results, change, stateNotice } = search
  const input = useRef<HTMLInputElement>(null)
  const label = t('search')
  const members = results && [...results.values()].reduce((count, group) => count + group.members.length, 0)
  const summary = !results ? '' : results.size ? t(members ? 'searchResults' : 'bundleMatches', {
    bundles: String(results.size), members: String(members),
  }) : stateNotice ? '' : t(filter === 'all' ? 'noResults' : 'noFilteredResults')
  const clear = () => {
    change('')
    input.current?.focus()
  }
  return (
    <div className="dsh-atlas-search" role="search">
      <div className="dsh-atlas-search-field">
        <Input
          ref={input}
          type="search"
          icon={<IconSearchOutlineRegular size={16} aria-hidden />}
          placeholder={label}
          aria-label={label}
          value={query}
          autoComplete="off"
          spellCheck={false}
          onChange={event => change(event.currentTarget.value)}
          onKeyDown={event => {
            if (event.key !== 'Escape' || !query || event.nativeEvent.isComposing || event.keyCode === 229) return
            event.preventDefault()
            event.stopPropagation()
            clear()
          }}
        />
        {query && (
          <Button variant="ghost" size="sm" className="dsh-atlas-search-clear" aria-label={t('clearSearch')}
            icon={<IconCloseOutlineRegular size={14} aria-hidden />} onClick={clear} />
        )}
      </div>
      <div className="dsh-atlas-search-options">
        <div className="dsh-atlas-filters" role="group" aria-label={t('stateFilter')}>
          {MEMBER_FILTERS.map(value => (
            <Button key={value} variant="ghost" size="sm" data-atlas-filter={value}
              aria-pressed={filter === value} onClick={() => search.select(value)}>{t(value)}</Button>
          ))}
        </div>
        <div className="dsh-atlas-search-status" role="status" aria-atomic="true">
          {summary}{stateNotice && `${summary ? ' · ' : ''}${t(stateNotice)}`}
        </div>
        {stateNotice === 'stateFailed' && (
          <Button variant="outline" size="sm" onClick={search.retryStates}>{t('retry')}</Button>
        )}
      </div>
    </div>
  )
}

/** Keep the aggregate's own switches, settings and error handling on matching rows. */
export function MemberFilter({ bodyId, hits, label }: { bodyId: string; hits: readonly MemberHit[]; label: ReasonLabel }) {
  const style = useFactoryHighlights(hits, label)
  // The aggregate factory exposes stable row IDs but has no filter prop. Scope to this panel instance,
  // escape every identifier and never interpolate the query into CSS.
  const quote = (id: string) => id.replace(/[^\w-]/gu, char => `\\${char.codePointAt(0)!.toString(16)} `)
  const selectors = hits.flatMap(({ row: { rowId } }) => rowId ? [`[data-dsh-aggregate-row="${quote(rowId)}"]`] : [])
  if (!selectors.length) return null
  const root = `#${quote(bodyId)}`
  return <style ref={style}>{`
    ${root} [data-dsh-aggregate-row]:not(${selectors.join(',')}) { display: none; }
    ${root} [data-dsh-aggregate-row][data-state="off"] .dsh-aggregate-member-copy { opacity: 1; }
    ${root} [data-dsh-aggregate-row] .dsh-aggregate-member-desc {
      white-space: normal;
      overflow-wrap: anywhere;
      color: var(--dsw-alias-label-secondary);
    }
  `}</style>
}

/** Disabled, missing or read-only factories still have searchable local metadata. */
export function MemberPreview({ locale, hits, label }: { locale: LocaleRuntime; hits: readonly MemberHit[]; label: ReasonLabel }) {
  return (
    <ul className="dsh-atlas-search-preview">
      {hits.map(hit => {
        const { rowId, moduleName, meta } = hit.row
        const title = meta?.title ? locale.resolveText(meta.title) : moduleName
        const description = meta?.description ? locale.resolveText(meta.description) : ''
        const match = describeMatch(hit, title, description)
        return (
          <li key={rowId ?? moduleName} data-atlas-preview={moduleName}>
            <span className="dsh-atlas-preview-title">{marked(title, match.title)}</span>
            {description && <p className="dsh-atlas-manager-status">{marked(description, match.description)}</p>}
            <MatchReasons reasons={match.reasons} label={label} />
          </li>
        )
      })}
    </ul>
  )
}
