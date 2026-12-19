import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ATLAS_BUNDLES, type Atlas } from '../lib/atlas.js'
import { indexBundle, searchBundles } from '../lib/search.js'
import type { SearchFilter } from '../lib/search-state.js'
import { describeMatch, type TextRange } from '../lib/search-match.js'
import { LABELS } from '../src/client/labels.ts'
import { MEMBER_CATALOG } from '../src/client/member-catalog.ts'

const name = '@local/tools'
const installed = indexBundle(name, {}, {
  name, installed: true, enabled: false,
  meta: { title: { en: 'Utilities', zh: '工具合集' }, description: 'Bundle overview' },
  rows: [
    { moduleName: name, rowId: 'runtime' },
    { moduleName: `${name}/client`, rowId: 'hidden' },
    { moduleName: '@local/notebook/client', rowId: 'paper', meta: {
      title: { en: 'My Notes', zh: '笔记' },
      description: { en: 'Save an excerpt', zh: '保存选中的文字片段', fr: 'Mémoriser un extrait' },
    } },
    { moduleName: '@local/other', rowId: 'second', meta: { title: 'Clock', description: 'Time remaining' } },
    { moduleName: '@local/no-meta', rowId: 'third' },
  ],
} as never)

test('searches every translation, functional wording, IDs and package names, including disabled rows', () => {
  for (const query of ['  片段   保存 ', '保存片段', '笔记', 'MY　Notes', 'ｅｘｃｅｒｐｔ', 'memoriser', 'Paper',
    '@LOCAL/notebook/client', '工具合集 文字', 'utilities excerpt', '笔记 excerpt']) {
    assert.deepEqual(searchBundles([installed], query)?.get(name)?.members.map(hit => hit.row.rowId), ['paper'], query)
  }
  assert.equal(searchBundles([installed], 'no_meta')?.get(name)?.members[0].row.rowId, 'third')
  for (const query of ['@local/tools', '工具合集', 'bundle overview']) {
    assert.deepEqual(searchBundles([installed], query)?.get(name)?.members, [], query)
  }
})

test('never combines different members, leaks runtime rows or treats search text as a pattern', () => {
  assert.equal(searchBundles([installed], ' \n　'), undefined)
  for (const query of ['notes remaining', 'hidden', 'runtime', '[.*]', '没有匹配', '字'.repeat(10000)]) {
    assert.equal(searchBundles([installed], query)?.size, 0)
  }
})

test('covers each official bundle offline, including nonliteral feature names, without inventing installed members', () => {
  const index = (Object.keys(ATLAS_BUNDLES) as Atlas[]).map(atlas => indexBundle(
    ATLAS_BUNDLES[atlas], Object.fromEntries(Object.entries(LABELS).map(([lang, locale]) => [lang, locale[atlas]])),
    undefined, MEMBER_CATALOG[atlas],
  ))
  for (const group of index) {
    const { name, members } = group
    assert.ok(members.length > 0, name)
    for (const { row } of members) {
      assert.ok(searchBundles(index, row.moduleName)?.get(name)?.members.some(hit => hit.row === row), row.moduleName)
      for (const field of [row.meta?.title, row.meta?.description]) {
        assert.ok(field, row.moduleName)
        for (const text of typeof field === 'string' ? [field] : Object.values(field)) {
          assert.ok(searchBundles([group], text)?.get(name)?.members.some(hit => hit.row === row), `${row.moduleName} · ${text}`)
        }
      }
    }
  }
  for (const [query, id] of [
    ['文件预览', 'preview-file-navigation'], ['归档后新建', 'workspace-after-archive'],
    ['撤回消息', 'session-rewind'], ['新会话自动置顶', 'auto-pin-session'],
    ['切换智能体预设', 'agent-preset-switch'], ['/agent-preset-switch', 'agent-preset-switch'],
    ['未发送 铅笔', 'session-draft'], ['git diff', 'repo-atelier'], ['便签', 'sideby-note'],
    ['侧边栏快捷键', 'sidebar-shortcut-swap'], ['默认页签', 'plugin-entry'], ['顶部留白', 'ios-top-clearance'],
    ['tmux', 'byo-service-hosts'], ['会话列表视图 需关注', 'session-list-toggle'],
    ['审批收件箱', 'approval-inbox'], ['取消自动聚焦', 'mobile-composer-focus'],
    ['语音输入', 'qwen3-asr'], ['口述整理', 'dictation-refine'],
  ]) {
    const hits = [...searchBundles(index, query)!.values()].flatMap(group => group.members)
    assert.deepEqual(hits.map(hit => hit.row.moduleName), [`@miorin/dsh-${id}`], query)
  }
  const current = indexBundle(name, {}, { name, installed: true, rows: [] } as never, MEMBER_CATALOG.session)
  assert.equal(searchBundles([current], '入木三分')?.size, 0)
})

function snippets(text: string, ranges: TextRange[]) {
  return ranges.map(({ start, end }) => text.slice(start, end))
}

test('highlights every literal occurrence in the original text and merges overlaps after normalization', () => {
  const title = '🌊 Ｍy-Notes, my notes, MY NOTES'
  const description = 'Café · Cafe\u0301 · 侧边栏的侧栏 [.*]'
  const group = indexBundle(name, {}, undefined, [{ moduleName: 'demo', meta: { title, description } }])
  const hit = searchBundles([group], 'my_notes NOT café cafe 侧栏 [.*]')!.get(name)!.members[0]
  const result = describeMatch(hit, title, description)
  assert.deepEqual(snippets(title, result.title), ['Ｍy-Notes', 'my notes', 'MY NOTES'])
  assert.deepEqual(snippets(description, result.description), ['Café', 'Cafe\u0301', '侧边栏', '侧栏', '[.*]'])
  assert.deepEqual(result.reasons, [])
})

test('explains hidden translations and aliases per term and separates bundle-only matches', () => {
  const result = searchBundles([installed], '工具合集 笔记 memoriser excerpt paper')!.get(name)!
  assert.equal(describeMatch(result.heading, 'Utilities').reasons[0].text, '工具合集')
  const detail = describeMatch(result.members[0], 'My Notes', 'Save an excerpt')
  assert.deepEqual(detail.reasons.map(reason => [reason.kind, reason.language, ...snippets(reason.text, reason.ranges)]), [
    ['title', 'zh', '笔记'], ['description', 'fr', 'Mémoriser'], ['identifier', undefined, 'paper'],
  ])
  assert.deepEqual(snippets('Save an excerpt', detail.description), ['excerpt'])
  const group = indexBundle(name, {}, undefined, MEMBER_CATALOG.session)
  const hit = searchBundles([group], '自动置顶 自动置顶')!.get(name)!.members[0]
  const description = hit.row.meta!.description!.zh
  const match = describeMatch(hit, '入木三分', description)
  assert.deepEqual(snippets(description, match.description), ['自动', '置顶'])
  assert.deepEqual(match.reasons.map(reason => [reason.kind, reason.text]), [['alias', '自动置顶']])
})

test('intersects keywords with individual entry states, disabled bundles and the uninstalled catalog', () => {
  const live = indexBundle('@local/mixed', { en: 'Mixed Tools' }, {
    installed: true, enabled: true, name: '@local/mixed', description: 'Hide siblings', rows: [
      { rowId: 'a', entryId: 'p1', moduleName: '@miorin/dsh-session-rewind', meta: { title: { en: 'Left Unsaid' } } },
      { rowId: 'b', entryId: 'p2', moduleName: '@local/notes', meta: { title: 'Notes' } },
      { rowId: 'c', entryId: 'unreported', moduleName: '@local/other' },
      { rowId: 'd', moduleName: '@local/unmapped' },
    ],
  } as never)
  const offline = indexBundle('mobile', {}, undefined, MEMBER_CATALOG.mobile)
  const index = [live, installed, offline]
  const states = new Map([['p1', true], ['p2', false], ['paper', true]])
  const hits = (filter: SearchFilter, query = '') => [...searchBundles(index, query, filter, states)!.values()]
    .flatMap(group => group.members.map(hit => hit.row.rowId ?? hit.row.moduleName))
  assert.deepEqual(hits('enabled'), ['a'])
  assert.deepEqual(hits('disabled'), ['b', 'paper', 'second', 'third'])
  assert.deepEqual(hits('notInstalled'), ['@miorin/dsh-swipe-back', '@miorin/dsh-ios-top-clearance', '@miorin/dsh-mobile-composer-focus'])
  assert.deepEqual(hits('enabled', '撤回消息'), ['a'])
  assert.deepEqual(hits('disabled', '撤回消息'), [])
  assert.deepEqual(hits('disabled', 'Mixed Tools'), ['b'])
  assert.deepEqual(hits('disabled', '工具合集 保存'), ['paper'])
  assert.deepEqual(hits('notInstalled', 'iOS 顶部'), ['@miorin/dsh-ios-top-clearance'])
  assert.deepEqual(hits('notInstalled', 'Notes'), [])
  assert.deepEqual(hits('all', 'unmapped'), ['d'])
  assert.equal(searchBundles(index, 'Hide siblings', 'enabled', states)?.size, 0)
  assert.equal(searchBundles(index, '工具合集', 'enabled', states)?.size, 0)
  assert.equal(searchBundles(index, '', 'enabled')?.size, 0)
  assert.equal(searchBundles(index, '  ', 'all', states), undefined)
})
