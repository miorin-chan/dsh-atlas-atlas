import type { BundleInfo } from '@deepseek-ai/dsh-api-remotes/client'
import { aliasesFor, combine, fields, matchParts, searchTerms, type Match } from './search-match.js'

type BundleRow = BundleInfo['rows'][number]
export type SearchMember = Pick<BundleRow, 'moduleName' | 'meta' | 'entryId'> & { readonly rowId?: string }
export const MEMBER_FILTERS = ['all', 'enabled', 'disabled', 'notInstalled'] as const
export type MemberStateFilter = typeof MEMBER_FILTERS[number]
export type MemberStates = ReadonlyMap<string, boolean>

export type MemberHit = Match & { row: SearchMember }
type GroupHit = { heading: Match; members: MemberHit[] }

function bundleMembers(bundle: BundleInfo): BundleRow[] {
  return bundle.rows.filter(row => row.moduleName !== bundle.name && !row.moduleName.startsWith(`${bundle.name}/`))
}

export function indexBundle(
  name: string, titles: Readonly<Record<string, string>>, bundle?: BundleInfo, offline: readonly SearchMember[] = [],
) {
  const members = bundle?.installed || bundle?.rows.length ? bundleMembers(bundle) : offline
  const names = [...fields('title', titles), ...fields('title', bundle?.meta?.title), ...fields('identifier', name)]
  const descriptions = [...fields('description', bundle?.meta?.description), ...fields('description', bundle?.description)]
  return {
    name, installed: !!bundle?.installed, enabled: !!bundle?.enabled,
    title: combine(names), description: combine(descriptions), sources: [...names, ...descriptions],
    members: members.map(row => {
      const sources = [
        ...fields('title', row.meta?.title), ...fields('description', row.meta?.description),
        ...aliasesFor(row.moduleName),
        ...fields('identifier', row.moduleName), ...fields('identifier', row.rowId),
      ]
      return { row, sources, text: combine(sources) }
    }),
  }
}

type Group = ReturnType<typeof indexBundle>

// An installed, deselected bundle keeps its saved member choices, but none of them is on.
// Within a selected bundle only the specific loader entry can tell us the switch state.
function memberState(group: Group, row: SearchMember, states?: MemberStates): Exclude<MemberStateFilter, 'all'> | undefined {
  if (!group.installed) return 'notInstalled'
  if (!group.enabled) return 'disabled'
  const enabled = row.entryId && states?.get(row.entryId)
  if (typeof enabled !== 'boolean') return undefined
  return enabled ? 'enabled' : 'disabled'
}

export function searchBundles(
  index: readonly Group[], query: string, filter: MemberStateFilter = 'all', states?: MemberStates,
) {
  const terms = searchTerms(query)
  if (!terms.length && filter === 'all') return undefined
  const results = new Map<string, GroupHit>()
  for (const group of index) {
    const memberTerms = terms.filter(term => !matchParts(group.title, term))
    // An exact bundle name scopes a state filter to that bundle. A description alone should
    // never make an empty bundle (or a sibling in the wrong state) appear in filtered results.
    const wholeBundle = filter !== 'all' && !memberTerms.length && group.sources.some(source =>
      (source.kind === 'title' || source.kind === 'identifier') && source.key === terms.join(''))
    const required = memberTerms.length || wholeBundle ? memberTerms : terms
    const members = group.members
      .filter(({ row }) => filter === 'all' || memberState(group, row, states) === filter)
      .filter(member => required.every(term => matchParts(member.text, term)))
      .map(({ row, sources }) => ({ row, sources, terms: required }))
    if (members.length || (filter === 'all' && (!memberTerms.length || group.description.includes(memberTerms.join(''))))) {
      const headingTerms = members.length ? terms.filter(term => !memberTerms.includes(term)) : terms
      results.set(group.name, { heading: { sources: group.sources, terms: headingTerms }, members })
    }
  }
  return results
}
