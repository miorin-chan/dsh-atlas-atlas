import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ATLAS_BUNDLES, type Atlas } from '../lib/atlas.js'
import { indexBundle, searchBundles } from '../lib/search.js'
import { LABELS } from '../src/client/labels.ts'
import { MEMBER_CATALOG } from '../src/client/member-catalog.ts'

const name = '@local/tools'
const installed = indexBundle(name, [], {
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
    assert.deepEqual(searchBundles([installed], query)?.get(name)?.map(row => row.rowId), ['paper'], query)
  }
  assert.equal(searchBundles([installed], 'no_meta')?.get(name)?.[0].rowId, 'third')
  for (const query of ['@local/tools', '工具合集', 'bundle overview']) {
    assert.deepEqual(searchBundles([installed], query)?.get(name), [], query)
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
    ATLAS_BUNDLES[atlas], Object.values(LABELS).map(locale => locale[atlas]), undefined, MEMBER_CATALOG[atlas],
  ))
  for (const group of index) {
    const { name, members } = group
    assert.ok(members.length > 0, name)
    for (const { row } of members) {
      assert.ok(searchBundles(index, row.moduleName)?.get(name)?.includes(row), row.moduleName)
      for (const field of [row.meta?.title, row.meta?.description]) {
        assert.ok(field, row.moduleName)
        for (const text of typeof field === 'string' ? [field] : Object.values(field)) {
          assert.ok(searchBundles([group], text)?.get(name)?.includes(row), `${row.moduleName} · ${text}`)
        }
      }
    }
  }
  for (const [query, id] of [
    ['文件预览', 'preview-file-navigation'], ['撤回消息', 'session-rewind'], ['新会话自动置顶', 'auto-pin-session'],
    ['未发送 铅笔', 'session-draft'], ['git diff', 'repo-atelier'], ['便签', 'sideby-note'],
    ['侧边栏快捷键', 'sidebar-shortcut-swap'], ['默认页签', 'plugin-entry'], ['顶部留白', 'ios-top-clearance'],
    ['tmux', 'byo-service-hosts'],
  ]) {
    const hits = [...searchBundles(index, query)!.values()].flat()
    assert.deepEqual(hits.map(hit => hit.moduleName), [`@miorin/dsh-${id}`], query)
  }
  const current = indexBundle(name, [], { name, installed: true, rows: [] } as never, MEMBER_CATALOG.session)
  assert.equal(searchBundles([current], '入木三分')?.size, 0)
})
