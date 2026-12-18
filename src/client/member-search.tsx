import type { BundleInfo } from '@deepseek-ai/dsh-api-remotes/client'
import type { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import { Button, IconCloseOutlineRegular, IconSearchOutlineRegular, Input } from '@deepseek-ai/dsh-client-ui-primitives'
import { useMemo, useRef, useState } from 'react'
import { ATLAS_BUNDLES, type Atlas, type DiscoveredAggregate } from '../lib/atlas.js'
import { describeMatch, indexBundle, searchBundles, type MemberHit } from '../lib/search.js'
import { LABELS, type AtlasLabelKey } from './labels.js'
import { marked, MatchReasons, useFactoryHighlights, type ReasonLabel } from './match-highlights.js'
import { MEMBER_CATALOG } from './member-catalog.js'

const themes = Object.keys(ATLAS_BUNDLES) as Atlas[]

export function useMemberSearch(inventory: readonly BundleInfo[] | 'failed' | undefined, discovered: readonly DiscoveredAggregate[]) {
  const [query, setQuery] = useState('')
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
  const results = useMemo(() => searchBundles(index, query), [index, query])
  return {
    query, results,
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
  const { query, results, change } = search
  const input = useRef<HTMLInputElement>(null)
  const label = t('search')
  const members = results && [...results.values()].reduce((count, group) => count + group.members.length, 0)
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
      <div className="dsh-atlas-search-status" role="status" aria-atomic="true">
        {results && (results.size === 0 ? t('noResults') : t(members ? 'searchResults' : 'bundleMatches', {
          bundles: String(results.size),
          members: String(members),
        }))}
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
    ${root} [data-dsh-aggregate-row] .dsh-aggregate-member-desc { white-space: normal; overflow-wrap: anywhere; }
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
            <span>{marked(title, match.title)}</span>
            {description && <p className="dsh-atlas-manager-status">{marked(description, match.description)}</p>}
            <MatchReasons reasons={match.reasons} label={label} />
          </li>
        )
      })}
    </ul>
  )
}
