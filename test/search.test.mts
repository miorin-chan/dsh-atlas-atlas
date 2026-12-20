import assert from 'node:assert/strict'
import { test } from 'node:test'
import { topics } from '../lib/atlas.js'
import { catalog, groups } from '../lib/requests.js'
import { aliasesFor, combine, describeMatch, fields, matchParts, searchTerms, type TextRange } from '../lib/search-match.js'
import { LABELS } from '../src/client/labels.ts'
import { MEMBER_CATALOG } from '../src/client/member-catalog.ts'

test('independent catalog covers titles and features in all languages, even before installation', () => {
  assert.deepEqual(Object.keys(MEMBER_CATALOG).sort(), Object.keys(catalog).sort())
  for (const [leaf, meta] of Object.entries(MEMBER_CATALOG)) {
    for (const value of [meta.title, meta.description]) {
      assert.deepEqual(Object.keys(value).sort(), Object.keys(LABELS).sort(), leaf)
      const index = combine(fields('title', value))
      assert.ok(Object.values(value).every(text => text && searchTerms(text).every(term => matchParts(index, term))))
    }
  }
})

function snippets(text: string, ranges: TextRange[]) {
  return ranges.map(({ start, end }) => text.slice(start, end))
}

test('every topic has a searchable title in all eight languages and distinct localized source names', () => {
  assert.equal(topics.length, 9)
  for (const labels of Object.values(LABELS)) {
    assert.equal(new Set(topics.map(topic => labels[topic])).size, topics.length)
    assert.equal(new Set(topics.map(topic => labels[`${topic}Name`])).size, topics.length)
    for (const id of topics) {
      const titles = Object.fromEntries(Object.entries(LABELS).map(([lang, text]) => [lang, text[id]]))
      const index = combine(fields('title', titles))
      assert.ok(searchTerms(labels[id]).every(term => matchParts(index, term)))
      assert.ok(groups[`topic:${id}`].every(leaf => MEMBER_CATALOG[leaf]))
    }
  }
})

test('highlights literal matches after Unicode normalization, including punctuation and overlaps', () => {
  const title = '🌊 Ｍy-Notes, my notes, MY NOTES'
  const description = 'Café · Cafe\u0301 · 侧边栏的侧栏 [.*]'
  const sources = [...fields('title', title), ...fields('description', description)]
  const terms = searchTerms('my_notes NOT café cafe 侧栏 [.*]')
  const result = describeMatch({ sources, terms }, title, description)
  assert.deepEqual(snippets(title, result.title), ['Ｍy-Notes', 'my notes', 'MY NOTES'])
  assert.deepEqual(snippets(description, result.description), ['Café', 'Cafe\u0301', '侧边栏', '侧栏', '[.*]'])
  assert.deepEqual(result.reasons, [])
})

test('matches aliases and translated names on one leaf without joining unrelated rows', () => {
  const { title, description } = MEMBER_CATALOG.byo
  const sources = [...fields('title', title), ...aliasesFor('@miorin/dsh-byo-service-hosts')]
  const index = combine(sources)
  assert.equal(matchParts(index, 'acp'), undefined)
  const terms = searchTerms('自定义 tmux')
  assert.ok(terms.every(term => matchParts(index, term)))
  const result = describeMatch({ sources, terms }, title.en, description.en)
  assert.ok(result.reasons.some(reason => reason.kind === 'title' && reason.language === 'zh'))
})
