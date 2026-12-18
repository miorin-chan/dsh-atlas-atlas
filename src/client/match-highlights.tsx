import { useLayoutEffect, useRef } from 'react'
import { describeMatch, type TextRange } from '../lib/search-match.js'
import type { MemberHit } from '../lib/search.js'
import type { ReasonLabel } from './search-evidence.js'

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
          note.className = 'dsh-search-reason'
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
