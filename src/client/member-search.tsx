import { Button, IconCloseOutlineRegular, IconSearchOutlineRegular, Input } from '@deepseek-ai/dsh-client-ui-primitives'
import { useMemo, useRef, useState } from 'react'
import { topics } from '../lib/atlas.js'
import { groups, type Item, type Leaf } from '../lib/requests.js'
import { aliasesFor, combine, describeMatch, fields, matchParts, normalize, searchTerms } from '../lib/search-match.js'
import type { SearchFilter, SearchState } from '../lib/search-state.js'
import { LABELS, type Language, type Translate } from './labels.js'
import { MEMBER_CATALOG } from './member-catalog.js'
import { SearchFilters } from './search-filters.js'

// Search each shared member under its own topic, independently of current scene requests.
const headings = new Map<Leaf, ReturnType<typeof fields>>()
const topicTitles = new Set<string>()
for (const topic of topics) {
  const titles = fields('title', Object.fromEntries(Object.entries(LABELS).map(([lang, labels]) => [lang, labels[topic]])))
  for (const title of titles) topicTitles.add(title.key)
  for (const leaf of groups[`topic:${topic}`]) headings.set(leaf, titles)
}

const states = { running: 'enabled', stopped: 'disabled', absent: 'notInstalled' } as const
export function knownState(item: Item): SearchState | undefined {
  return item.status === 'conflict' || item.status === 'unverified' ? undefined : states[item.actual]
}

export function useMemberSearch(items: Item[] | undefined, resolve: (value: Record<Language, string>) => string) {
  const [query, change] = useState('')
  const [filter, select] = useState<SearchFilter>('all')
  const terms = useMemo(() => searchTerms(query), [query])
  const exact = normalize(query)
  const fullTopic = topicTitles.has(exact)
  const hits = new Map<Leaf, ReturnType<typeof describeMatch>>()
  for (const item of items ?? []) {
    if (filter !== 'all' && knownState(item) !== filter) continue
    const titles = headings.get(item.leaf)!
    // A complete heading should not split into a common suffix and a word in an unrelated plugin description.
    if (fullTopic && !titles.some(title => title.key === exact)) continue
    const { title, description } = MEMBER_CATALOG[item.leaf]
    const sources = terms.length ? [
      ...fields('title', title), ...fields('description', description), ...fields('identifier', item.packageName),
      ...aliasesFor(item.packageName), ...titles,
    ] : []
    const index = combine(sources)
    if (terms.every(term => matchParts(index, term))) {
      hits.set(item.leaf, describeMatch({ sources, terms }, resolve(title), resolve(description)))
    }
  }
  return { query, filter, change, select, hits, filtering: terms.length > 0 || filter !== 'all' }
}

export function MemberSearch({ search, t }: { search: ReturnType<typeof useMemberSearch>; t: Translate }) {
  const { query, filter, change, hits } = search
  const input = useRef<HTMLInputElement>(null)
  const clear = () => {
    change('')
    input.current?.focus()
  }
  return (
    <div className="dsh-atlas-search" role="search">
      <div className="dsh-atlas-search-field">
        <Input ref={input} type="search" icon={<IconSearchOutlineRegular size={16} aria-hidden />}
          placeholder={t('search')} aria-label={t('search')} value={query} autoComplete="off" spellCheck={false}
          onChange={event => change(event.currentTarget.value)}
          onKeyDown={event => {
            if (event.key !== 'Escape' || !query || event.nativeEvent.isComposing || event.keyCode === 229) return
            event.preventDefault()
            event.stopPropagation()
            clear()
          }} />
        {query && <Button variant="ghost" size="sm" className="dsh-atlas-search-clear" aria-label={t('clearSearch')}
          icon={<IconCloseOutlineRegular size={14} aria-hidden />} onClick={clear} />}
      </div>
      <SearchFilters value={filter} onChange={search.select} t={t} />
      {!hits.size && <div role="status">{t('noResults')}</div>}
    </div>
  )
}
