import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { describeMatch, type MatchReason, type MemberHit, type TextRange } from '../lib/search.js'
import type { AtlasLabelKey } from './labels.js'

const reasonKeys = {
  title: 'matchTitle', description: 'matchDescription', alias: 'matchAlias', identifier: 'matchIdentifier',
} as const
export type ReasonLabel = (reason: MatchReason) => string

export function useReasonLabel(active: string, t: (key: AtlasLabelKey) => string): ReasonLabel {
  return useMemo(() => {
    const languages = new Intl.DisplayNames(active, { type: 'language' })
    return ({ kind, language }) => {
      const field = t(reasonKeys[kind])
      if (!language) return field
      // Third-party metadata may contain a locale tag unknown to Intl.
      let name = language
      try { name = languages.of(language) ?? language } catch { /* retain the literal tag */ }
      return `${name} · ${field}`
    }
  }, [active, t])
}

export function marked(text: string, ranges: readonly TextRange[] = []): ReactNode {
  if (!ranges.length) return text
  const nodes: ReactNode[] = []
  let offset = 0
  for (const { start, end } of ranges) {
    nodes.push(text.slice(offset, start), <mark className="dsh-atlas-mark" key={start}>{text.slice(start, end)}</mark>)
    offset = end
  }
  return [...nodes, text.slice(offset)]
}

export function MatchReasons({ reasons, label }: { reasons: MatchReason[]; label: ReasonLabel }) {
  return reasons.map((reason, i) => (
    <p className="dsh-atlas-match-reason" key={i}>
      {label(reason)} · <bdi lang={reason.language}>{marked(reason.text, reason.ranges)}</bdi>
    </p>
  ))
}

// Aggregate factories own the rendered switches, text and disclosure buttons. Paint ranges on
// their existing text nodes and attach only our own notes. Factories may finish loading later.
export function useFactoryHighlights(hits: readonly MemberHit[], label: ReasonLabel) {
  const style = useRef<HTMLStyleElement>(null)
  useLayoutEffect(() => {
    const root = style.current?.parentElement
    if (!root || !hits.some(hit => hit.terms.length)) return
    const byId = new Map(hits.map(hit => [hit.row.rowId, hit]))
    const key = 'dsh-atlas-match'
    const registry = globalThis.CSS?.highlights
    const ranges: Range[] = []
    const notes: HTMLElement[] = []
    const paint = (element: Element | null, spans: TextRange[]) => {
      const text = element?.firstChild
      if (!registry || !text || text.nodeType !== Node.TEXT_NODE) return
      for (const { start, end } of spans) {
        if (end > (text.textContent?.length ?? 0)) continue
        const range = document.createRange()
        range.setStart(text, start)
        range.setEnd(text, end)
        ranges.push(range)
      }
    }
    function clear() {
      observer.disconnect()
      for (const note of notes.splice(0)) note.remove()
      const highlight = registry?.get(key)
      for (const range of ranges.splice(0)) highlight?.delete(range)
      if (highlight && !highlight.size) registry.delete(key)
    }
    const refresh = () => {
      clear()
      for (const row of root.querySelectorAll<HTMLElement>('[data-dsh-aggregate-row]')) {
        const hit = byId.get(row.dataset.dshAggregateRow)
        const copy = row.querySelector('.dsh-aggregate-member-copy')
        if (!hit || !copy) continue
        const title = copy.querySelector('.dsh-aggregate-member-head > span:first-child, .dsh-aggregate-member-toggle > span')
        const description = copy.querySelector('.dsh-aggregate-member-desc')
        const match = describeMatch(hit, title?.textContent ?? '', description?.textContent ?? '')
        paint(title, match.title)
        paint(description, match.description)
        for (const reason of match.reasons) {
          const note = document.createElement('p')
          note.className = 'dsh-atlas-match-reason'
          const excerpt = document.createElement('bdi')
          if (reason.language) excerpt.lang = reason.language
          excerpt.textContent = reason.text
          note.append(`${label(reason)} · `, excerpt)
          copy.append(note)
          notes.push(note)
          paint(excerpt, reason.ranges)
        }
      }
      // Other bundles can have mounted or unmounted since our last render.
      if (ranges.length) {
        const highlight = registry.get(key) ?? new Highlight()
        for (const range of ranges) highlight.add(range)
        registry.set(key, highlight)
      }
      observer.observe(root, { childList: true, characterData: true, subtree: true })
    }
    const observer = new MutationObserver(refresh)
    refresh()
    return clear
  }, [hits, label])
  return style
}
