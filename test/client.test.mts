import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createElement as h } from 'react'
import { act, create } from 'react-test-renderer'
import { topics, type Topic } from '../lib/atlas.js'
import {
  catalog, defaults, groups, ROUTE, type Batch, type CleanupRow, type Command, type Item, type Leaf, type Result, type VersionRow,
} from '../lib/requests.js'
import { LABELS, type Language } from '../src/client/labels.ts'

const globals = globalThis as Record<string, unknown>
globals.IS_REACT_ACT_ENVIRONMENT = true
let registration: { id: string; factory: (require: (id: string) => unknown) => { inject: string[]; apply: (ctx: unknown) => void } }
globals.window = { __ModuleLoader__: { load(entry: typeof registration) { registration = entry } } }
await import('../client.js')
delete globals.window
assert.equal(registration!.id, '@miorin/dsh-atlas-atlas')
const require = createRequire(import.meta.url)
const primitives = {
  Button: ({ icon, children, ...rest }) => h('button', rest, icon, children),
  Switch: ({ label, checked, disabled, onChange }) => h('button', { role: 'switch', 'aria-label': label,
    'aria-checked': checked, disabled, onClick: () => onChange(!checked) }),
  Tooltip: ({ children }) => children,
  Input: ({ icon, ...props }) => h('input', props),
  Modal: ({ children, footer, open, title }) => open ? h('dialog', { 'aria-label': title }, children, footer) : null,
  IconChevronDownOutlineRegular: () => null, IconRightUpOutlineRegular: () => null,
  IconCloseOutlineRegular: () => null, IconSearchOutlineRegular: () => null,
}
const plugin = registration!.factory(id => id === '@deepseek-ai/dsh-client-ui-primitives' ? primitives : require(id))

function register() {
  const effects: Array<() => void> = []
  const slots = new Map()
  const listeners = new Set<() => void>()
  const dictionaries = new Map()
  const details: string[] = []
  let language: Language = 'zh'
  plugin.apply({
    effect(install) { effects.push(install()) },
    get(name) { return name === 'pluginNavigation' ? { openBundle: name => details.push(name) } : undefined },
    slots: {
      inject: (_, install) => install(),
      register(options, render) {
        slots.set(options.name, { options, render })
        return () => slots.delete(options.name)
      },
    },
    locale: {
      subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
      getSnapshot: () => ({ active: language }),
      resolveText: text => text[language],
      bind: ns => (key, params) => dictionaries.get(ns)[language][key].replace('{name}', params?.name),
      register(ns, labels) { dictionaries.set(ns, labels); return () => dictionaries.delete(ns) },
    },
  })
  return {
    slots, listeners, dictionaries, details,
    select(lang: Language) { language = lang; for (const fn of listeners) fn() },
    dispose() { for (const fn of effects.reverse()) fn() },
  }
}

test('native module tab and full detail panel load in eight languages and dispose together', () => {
  const ctx = register()
  const tab = ctx.slots.get('plugins.tab').options
  assert.equal(tab.id, 'dsh-atlas-atlas')
  assert.equal(tab.order, -900)
  assert.equal(ctx.slots.get('plugins.bundle.config').options.key, '@miorin/dsh-atlas-atlas')
  assert.equal(ctx.slots.get('plugins.bundle.config').render({ view: 'summary' }), null)
  assert.equal(ctx.slots.get('shell.overlay').options.priority, -900)
  assert.equal(Object.keys(LABELS).length, 8)
  for (const lang of Object.keys(LABELS) as Language[]) {
    ctx.select(lang)
    assert.equal(tab.label(), LABELS[lang].tab)
    assert.deepEqual(Object.keys(LABELS[lang]).sort(), Object.keys(LABELS.en).sort())
    assert.ok(Object.values(LABELS[lang]).every(Boolean))
  }
  ctx.dispose()
  assert.equal(ctx.slots.size + ctx.dictionaries.size, 0)
})

function item(leaf: Leaf, fields: Partial<Item> = {}): Item {
  return { leaf, packageName: `@miorin/${catalog[leaf]}`, requests: {}, revisions: {}, actual: 'absent', status: 'idle', ...fields }
}

async function setup(t: TestContext, overrides: Item[] = [], view: 'page' | 'tab' = 'tab', denied = '') {
  const ctx = register()
  const opened: string[] = []
  const commands: Command[] = []
  const items = (Object.keys(catalog) as Leaf[]).map(id => overrides.find(it => it.leaf === id) ?? item(id))
  const reads: AbortSignal[] = []
  const source = {
    read: (): Result | Promise<Result> => ({ items }),
    respond: (_command: Command): Result | Promise<Result> => ({ items, installs: [] }),
  }
  const scrolled: string[] = []
  globals.__DSH_TRANSPORT__ = {
    async fetch(url, init) {
      assert.equal(url, ROUTE)
      if (init.method === 'GET') { reads.push(init.signal); return Response.json({ protocol: 2, ...await source.read() }) }
      const { protocol, ...cmd } = JSON.parse(init.body)
      assert.equal(protocol, 2)
      commands.push(cmd)
      const result = await source.respond(cmd)
      return Response.json({ protocol: 2, ...result }, { status: result.error ? 409 : 200 })
    },
  }
  const props = { view, useRemoteAccess: (key: string) => key !== denied }
  let renderer
  await act(async () => {
    renderer = create(view === 'tab'
      ? h(ctx.slots.get('plugins.tab').render, { ...props, openPackage: name => opened.push(name) })
      : ctx.slots.get('plugins.bundle.config').render(props), {
      createNodeMock: ({ props }) => props['data-atlas-batch']
        ? { scrollIntoView: () => scrolled.push(props['data-atlas-batch']) } : null,
    })
  })
  t.after(async () => {
    await act(async () => renderer.unmount())
    assert.ok(reads.every(signal => signal.aborted))
    assert.equal(ctx.listeners.size, 0)
    ctx.dispose()
    delete globals.__DSH_TRANSPORT__
  })
  const row = (leaf: Leaf) => renderer.root.findByProps({ 'data-leaf': leaf })
  const click = (node) => act(async () => { assert.ok(!node.props.disabled); node.props.onClick() })
  const button = (leaf, action) => row(leaf).findByProps({ 'data-action': action }).findByType('button')
  const control = (topic, action) => renderer.root.findByProps({ 'data-action': `${topic}-${action}` })
  const master = topic => control(topic, 'master').findByType('button')
  const expand = topic => click(control(topic, 'expand'))
  const type = value => act(async () => renderer.root.findByType('input').props.onChange({ currentTarget: { value } }))
  const leaves = () => renderer.root.findAllByType('article').map(node => node.props['data-leaf'])
  const tick = (ms = 1600) => act(async () => { t.mock.timers.tick(ms) })
  const busy = () => renderer.root.findByProps({ 'data-atlas-manager': '' }).props['aria-busy']
  return { ctx, opened, renderer, row, button, click, items, commands, reads, source, master, expand, leaves, type, tick, busy, scrolled }
}

test('preview stays separate from actual state, cancel is read-only and apply sends only the confirmed package', async t => {
  const { renderer, button, click, items, commands, source, row } = await setup(t)
  assert.equal(renderer.root.findAllByType('article').length, groups['topic:runtime'].length)
  assert.ok(renderer.root.findByProps({ 'data-action': 'runtime-master' }).findByType('button').props.disabled)
  const demand = { leaf: 'acp', owner: 'topic:runtime', demand: 'run', revision: 0 }
  const acp = items.findIndex(it => it.leaf === 'acp')
  const installs = [items[acp].packageName]
  source.respond = cmd => {
    const simulated = item('acp', { requests: { 'topic:runtime': 'run' }, revisions: { 'topic:runtime': 1 }, status: 'install' })
    if (cmd.action === 'preview') return { items: [simulated], installs }
    items[acp] = { ...simulated, actual: 'running', status: 'satisfied' }
    return { items }
  }
  await click(button('acp', 'runtime'))
  assert.equal(renderer.root.findByType('code').children[0], installs[0])
  assert.equal(button('acp', 'runtime').props['aria-checked'], false)
  await click(renderer.root.findByProps({ 'data-atlas-cancel': '' }))
  assert.deepEqual(commands, [{ action: 'preview', changes: [demand] }])
  await click(button('acp', 'runtime'))
  await click(renderer.root.findByProps({ 'data-atlas-confirm': '' }))
  assert.deepEqual(commands.at(-1), { action: 'apply', changes: [demand], installs, stops: [] })
  assert.equal(row('acp').props['data-actual'], 'running')
  assert.equal(button('byo', 'runtime').props['aria-checked'], false)
})

test('topic order and disclosures keep shared members on one row while showing all sources', async t => {
  const { renderer, expand, leaves, row, button, commands, click } = await setup(t, [item('counts', {
    status: 'satisfied', actual: 'running', requests: { user: 'keep', 'topic:list': 'run', 'scenario:focus': 'run', 'scenario:background': 'run' },
    revisions: { user: 3, 'topic:list': 7, 'scenario:focus': 2, 'scenario:background': 1 },
  })])
  assert.deepEqual(renderer.root.findAllByType('section').map(section => section.props['data-section']), topics)
  assert.deepEqual(leaves(), ['acp', 'byo'])
  for (const topic of topics) {
    const toggle = renderer.root.findByProps({ 'data-action': `${topic}-expand` })
    const panel = renderer.root.findByProps({ id: toggle.props['aria-controls'] })
    assert.equal(toggle.props['aria-expanded'], topic === 'runtime')
    assert.equal(panel.props.hidden, topic !== 'runtime')
    if (topic !== 'runtime') await expand(topic)
    assert.equal(toggle.props['aria-expanded'], true)
    assert.equal(panel.props.hidden, false)
    for (const leaf of groups[`topic:${topic}`]) {
      assert.ok(button(leaf, topic).props['aria-label'].includes(LABELS.zh[`${topic}Name`]))
    }
  }
  assert.equal(leaves().length, 55)
  assert.deepEqual(leaves(), topics.flatMap(topic => [...groups[`topic:${topic}`]]))
  assert.deepEqual(leaves().sort(), Object.keys(catalog).sort())
  const summary = row('counts').findByProps({ 'data-sources': '' }).children.join('')
  for (const label of ['listName', 'focus', 'background']) assert.ok(summary.includes(LABELS.zh[label]))
  assert.equal(button('counts', 'list').props['aria-checked'], true)
  assert.equal(button('counts', 'keep').props['aria-pressed'], true)
  assert.equal(button('counts', 'run').props['aria-pressed'], false)
  assert.equal(commands.length, 0)
  await click(button('counts', 'list'))
  assert.deepEqual(commands.at(-1), { action: 'apply', changes: [{ leaf: 'counts', owner: 'topic:list', demand: 'release', revision: 7 }], installs: [], stops: [] })
  await click(button('history', 'session'))
  assert.deepEqual(commands.at(-1).changes, [{ leaf: 'history', owner: 'topic:session', demand: 'run', revision: 0 }])
})

test('member, version and cleanup views distinguish startup layout from session search in all eight languages', async t => {
  const choices = [
    ['collapsed', 'scenario:focus', 'startup'], ['quick', 'scenario:focus', 'focus'],
    ['activity', 'scenario:background', 'background'], ['badge', 'scenario:projects', 'projects'],
    ['preview', 'scenario:files', 'files'], ['clock', 'scenario:habits', 'habits'],
  ] as const
  const { renderer, row, source, ctx, click, items, expand, commands } = await setup(t, choices.map(([leaf, owner]) =>
    item(leaf, { actual: 'running', status: 'satisfied', requests: { [owner]: 'run' }, revisions: { [owner]: 1 } })))
  for (const topic of ['workspace', 'list', 'visual']) await expand(topic)
  source.respond = cmd => cmd.action === 'versions'
    ? { items, review: { token: 'versions', rows: choices.map(([leaf]) => ({ leaf, kind: 'skip', reason: 'current' })) } }
    : { items, cleanup: { token: 'cleanup', rows: choices.map(([leaf]) => ({ leaf, reason: 'requested' })) } }
  for (const view of ['versions', 'cleanup']) {
    await click(renderer.root.findByProps({ [`data-atlas-${view}`]: '' }))
    const versions = view === 'versions'
    const dialog = renderer.root.findByType('dialog')
    for (const lang of Object.keys(LABELS) as Language[]) {
      await act(async () => { ctx.select(lang) })
      const labels = LABELS[lang]
      for (const [leaf, , key] of choices) {
        const summary = row(leaf).findByProps({ 'data-sources': '' }).children.join('')
        assert.ok(summary.endsWith(labels[key]))
        const entry = dialog.findByProps({ [versions ? 'data-atlas-version' : 'data-atlas-cleanup-row']: leaf })
        const sources = entry.findByProps({ [versions ? 'data-version-sources' : 'data-cleanup-sources']: '' }).children.join('')
        assert.equal(sources, `${labels.versionSources} · ${labels[key]}`)
      }
    }
    await click(dialog.findByProps({ [versions ? 'data-atlas-version-cancel' : 'data-atlas-cleanup-cancel']: '' }))
  }
  assert.deepEqual(commands, [{ action: 'versions' }, { action: 'cleanup' }])
})

for (const [id, shared] of [['workspace', 'quick'], ['visual', 'collapsed'], ['list', 'counts'], ['session', 'history']] as const) {
  test(`${id} requests can be withdrawn without clearing an independent run or a Settings request`, async t => {
    const owner = `topic:${id}` as const
    const { expand, click, button, commands, row } = await setup(t, [item(shared, {
      actual: 'running', status: 'satisfied', requests: { [owner]: 'run', 'scenario:focus': 'run', user: 'run' },
      revisions: { [owner]: 3, 'scenario:focus': 7, user: 4 },
    })])
    await expand(id)
    const sources = row(shared).findByProps({ 'data-sources': '' }).children.join('')
    const source = shared === 'collapsed' ? LABELS.zh.startup : LABELS.zh.focus
    for (const name of [LABELS.zh[`${id}Name`], source, LABELS.zh.user]) assert.ok(sources.includes(name))
    await click(button(shared, id))
    const changes = [{ leaf: shared, owner, demand: 'release', revision: 3 }]
    assert.deepEqual(commands, [{ action: 'preview', changes }, { action: 'apply', changes, installs: [], stops: [] }])
  })
}

const defaultCounts = { workspace: 5, session: 14, list: 9, continuity: 2, visual: 3, plugin: 5, mobile: 3, runtime: 0, voice: 1 }
const sharedDefaults: Partial<Record<Topic, Leaf>> = { list: 'counts', session: 'history', workspace: 'quick' }
for (const id of topics) test(`${id} master respects defaults and only installs missing members after confirmation`, async t => {
  const owner = `topic:${id}` as const
  const shared = sharedDefaults[id]
  const { renderer, click, master, items, source, commands } = await setup(t, shared ? [item(shared, {
    requests: { user: 'run', 'scenario:focus': 'run' }, actual: 'running', status: 'satisfied', revisions: { [owner]: 2, user: 5 },
  })] : [])
  const selected: readonly Leaf[] = defaults[owner]
  assert.equal(selected.length, defaultCounts[id])
  if (id === 'runtime') {
    assert.equal(master(id).props.disabled, true)
    assert.equal(commands.length, 0)
    return
  }
  const changes = selected.map(leaf => ({ leaf, owner, demand: 'run', revision: leaf === shared ? 2 : 0 }))
  const installs = selected.filter(leaf => leaf !== shared).map(leaf => `@miorin/${catalog[leaf]}`)
  if (shared) assert.equal(installs.length, changes.length - 1)
  for (const optional of ['whale', 'iceberg', 'resonance', 'collapsed', 'skin', 'brand', 'swap', 'hideAccount', 'qwen', 'glossary', 'localModels'] as const) {
    assert.ok(!selected.includes(optional))
  }
  source.respond = cmd => cmd.action === 'preview'
    ? { items: items.map(it => installs.includes(it.packageName) ? { ...it, status: 'install' } : it), installs }
    : { items }
  assert.equal(master(id).props['aria-checked'], false)
  assert.equal(master(id).props['aria-label'], `${LABELS.zh[id]} · ${LABELS.zh.startDefaults} (${selected.length})`)
  await click(master(id))
  assert.deepEqual(commands, [{ action: 'preview', changes }])
  assert.equal(renderer.root.findByType('dialog').props['aria-label'], `${LABELS.zh.review} (${installs.length})`)
  const dialog = renderer.root.findByProps({ 'data-atlas-installs': '' })
  assert.equal(dialog.props.tabIndex, 0)
  assert.deepEqual(dialog.findAllByType('code').map(el => el.children[0]), installs)
  await click(renderer.root.findByProps({ 'data-atlas-cancel': '' }))
  assert.equal(commands.length, 1)
  await click(master(id))
  await click(renderer.root.findByProps({ 'data-atlas-confirm': '' }))
  assert.deepEqual(commands.at(-1), { action: 'apply', changes, installs, stops: [] })
})

test('a topic can resume its own paused optional member without enabling defaults or borrowing other topics', async t => {
  const { click, master, commands } = await setup(t, [
    item('history', { actual: 'stopped', paused: true, revisions: { 'topic:session': 2 } }),
    item('whale', { actual: 'stopped', paused: true, revisions: { 'topic:list': 6 } }),
  ])
  assert.equal(master('runtime').props.disabled, true)
  await click(master('list'))
  assert.deepEqual(commands[0], { action: 'preview', changes: [{ leaf: 'whale', owner: 'topic:list', revision: 6, demand: 'run' }] })
})

test('topic activation requires permission for missing members, while installed selections can still be paused', async t => {
  const { click, master, commands } = await setup(t, [item('history', {
    actual: 'running', status: 'satisfied', requests: { 'topic:session': 'run', user: 'run' }, revisions: { 'topic:session': 1 },
  })], 'page', 'pluginManager/installBundle')
  assert.equal(master('list').props.disabled, true)
  assert.equal(master('session').props.disabled, false)
  await click(master('session'))
  assert.deepEqual(commands.at(-1), { action: 'apply', changes: [
    { leaf: 'history', owner: 'topic:session', revision: 1, demand: 'release', paused: true },
  ], installs: [], stops: [] })
})

test('native voice input is required for Qwen activation but not for keeping it or running dictation', async t => {
  const { master, button, expand, renderer } = await setup(t, [item('qwen', { needsVoiceInput: true })])
  await expand('voice')
  assert.equal(master('voice').props.disabled, false)
  assert.equal(button('dictation', 'voice').props.disabled, false)
  assert.equal(button('glossary', 'voice').props.disabled, false)
  assert.equal(button('glossary', 'run').props.disabled, false)
  assert.equal(button('localModels', 'voice').props.disabled, false)
  assert.equal(button('localModels', 'run').props.disabled, false)
  assert.equal(button('qwen', 'voice').props.disabled, true)
  assert.equal(button('qwen', 'run').props.disabled, true)
  assert.equal(button('qwen', 'keep').props.disabled, false)
  assert.equal(renderer.root.findByProps({ 'data-voice-required': '' }).children[0], LABELS.zh.voiceRequired)
})

test('a paused recognition request cannot resume without native voice input', async t => {
  const { master, commands } = await setup(t, [item('qwen', {
    needsVoiceInput: true, actual: 'stopped', paused: true, revisions: { 'topic:voice': 2 },
  })])
  assert.equal(master('voice').props.disabled, true)
  assert.ok(master('voice').props['aria-label'].includes(LABELS.zh.voiceRequired))
  assert.deepEqual(commands, [])
})

test('conflicts block affected defaults only and remain discoverable in collapsed headings', async t => {
  const { master, renderer } = await setup(t, [item('whale', { status: 'conflict' }), item('history', { status: 'unverified' })])
  assert.equal(master('list').props.disabled, false)
  assert.equal(master('session').props.disabled, true)
  assert.equal(renderer.root.findAllByProps({ className: 'atlas-warning' }).length, 2)
})

test('search and status filters expose hidden matches without permitting topic edits or changing disclosures', async t => {
  const { click, master, renderer, expand, leaves, type, commands } = await setup(t, [
    item('history', { actual: 'running', status: 'satisfied', requests: { 'topic:session': 'run' } }),
  ])
  await expand('list')
  await type('会话模块化改良计划 rename')
  assert.deepEqual(leaves(), ['history'])
  assert.ok(master('session').props.disabled)
  await type('リストのモジュール型改善計画')
  assert.deepEqual(leaves(), [...groups['topic:list']])
  assert.ok(master('list').props.disabled)
  await type('')
  await click(renderer.root.findByProps({ 'data-search-filter': 'enabled' }))
  assert.deepEqual(leaves(), ['history'])
  assert.ok(master('session').props.disabled)
  await click(renderer.root.findByProps({ 'data-search-filter': 'all' }))
  assert.deepEqual(leaves(), [...groups['topic:list'], 'acp', 'byo'])
  assert.deepEqual(commands, [])
})

test('a full translated topic title only finds members of that topic, including optional ones', async t => {
  const { type, leaves, master, commands } = await setup(t)
  for (const topic of topics) {
    await type(LABELS.zh[topic])
    assert.deepEqual(leaves(), groups[`topic:${topic}`])
    assert.ok(master(topic).props.disabled)
  }
  await type(LABELS.en.workspace)
  assert.deepEqual(leaves(), groups['topic:workspace'])
  await type('')
  assert.deepEqual(leaves(), groups['topic:runtime'])
  assert.deepEqual(commands, [])
})

test('a search can select an optional visual member already used by a scene without enabling its neighbors', async t => {
  const { type, leaves, master, click, commands, button } = await setup(t, [item('collapsed', {
    actual: 'running', status: 'satisfied', requests: { 'scenario:focus': 'run' }, revisions: { 'scenario:focus': 5 },
  })])
  await type(`${LABELS.ja.visual} 隐藏左侧栏`)
  assert.deepEqual(leaves(), ['collapsed'])
  assert.ok(master('visual').props.disabled)
  assert.equal(button('collapsed', 'visual').props['aria-checked'], false)
  await click(button('collapsed', 'visual'))
  const changes = [{ leaf: 'collapsed', owner: 'topic:visual', demand: 'run', revision: 0 }]
  assert.deepEqual(commands, [{ action: 'preview', changes }, { action: 'apply', changes, installs: [], stops: [] }])
  await type('')
  assert.deepEqual(leaves(), ['acp', 'byo'])
})

test('independent edits carry only user revision, including a stale edit while two scenarios share a leaf', async t => {
  const { row, renderer, source, click, commands, button, items, expand } = await setup(t, [item('counts', {
    actual: 'running', status: 'satisfied', requests: { 'scenario:background': 'run', 'scenario:focus': 'run' }, revisions: { user: 5 },
  })])
  await expand('list')
  const summary = JSON.stringify(renderer.toJSON())
  for (const key of ['focus', 'background', 'together']) assert.ok(summary.includes(LABELS.zh[key]))
  await click(button('counts', 'keep'))
  assert.deepEqual(commands.at(-1), { action: 'apply', changes: [{ leaf: 'counts', owner: 'user', demand: 'keep', revision: 5 }], installs: [], stops: [] })
  source.respond = () => ({ error: 'stale', items })
  await click(button('counts', 'run'))
  assert.equal(commands.length, 3)
  assert.equal(commands.at(-1)?.action, 'preview')
  assert.equal(renderer.root.findByProps({ 'data-atlas-error': 'stale' }).children[0], LABELS.zh.stale)
  assert.equal(row('counts').props['data-actual'], 'running')
})

test('manual stops preserve the runtime request and use the tab return path while uncertain status stays unknown', async t => {
  const { renderer, row, commands, opened, click, button } = await setup(t, [
    item('acp', { status: 'external-stop', actual: 'stopped', requests: { 'topic:runtime': 'run' } }),
    item('byo', { status: 'conflict' }), item('jobs', { status: 'unverified' }),
  ])
  assert.equal(button('acp', 'runtime').props['aria-checked'], true)
  assert.ok(JSON.stringify(renderer.toJSON()).includes(LABELS.zh.manual))
  assert.equal(row('acp').findAllByProps({ 'data-action': 'retry' }).length, 0)
  await click(button('acp', 'detail'))
  assert.deepEqual(opened, ['@miorin/dsh-acp-agents'])
  const type = value => act(async () => renderer.root.findByType('input').props.onChange({ currentTarget: { value } }))
  await type('tmux')
  assert.equal(renderer.root.findAllByType('article').length, 1)
  assert.equal(row('byo').props['data-status'], 'conflict')
  await type('')
  await click(renderer.root.findByProps({ 'data-search-filter': 'notInstalled' }))
  assert.equal(renderer.root.findAllByType('article').length, Object.keys(catalog).length - 3)
  await click(renderer.root.findByProps({ 'data-search-filter': 'disabled' }))
  assert.equal(renderer.root.findAllByType('article').length, 1)
  assert.equal(commands.length, 0)
})

test('installed detail uses native navigation and explicit retry requires separate installation confirmation', async t => {
  const { renderer, click, commands, ctx, button } = await setup(t, [
    item('acp', { status: 'install', requests: { user: 'run' } }),
    item('byo', { actual: 'stopped', status: 'start', requests: { user: 'run' } }),
  ], 'page')
  await click(button('byo', 'detail'))
  assert.deepEqual(ctx.details, ['@miorin/dsh-byo-service-hosts'])
  await click(button('acp', 'retry'))
  assert.equal(commands.length, 0)
  await click(renderer.root.findByProps({ 'data-atlas-confirm': '' }))
  await click(button('byo', 'retry'))
  assert.deepEqual(commands, [
    { action: 'retry', leaf: 'acp', installs: ['@miorin/dsh-acp-agents'] },
    { action: 'retry', leaf: 'byo', installs: [] },
  ])
})

test('no read access means no polling', async t => {
  const { reads, renderer } = await setup(t, [], 'tab', 'pluginManager/listPlugins')
  assert.equal(reads.length, 0)
  assert.equal(renderer.root.findAllByType('article').length, 0)
})

test('missing or mismatched protocol cannot replace a snapshot or authorize a command', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, items, source, row, button, click, tick, commands } = await setup(t)
  for (const protocol of [undefined, '2', 1]) {
    source.read = () => ({ protocol, items: [item('acp', { actual: 'running' })] })
    await tick()
    assert.equal(row('acp').props['data-actual'], 'absent')
    assert.ok(button('acp', 'runtime').props.disabled)
    assert.ok(JSON.stringify(renderer.toJSON()).includes(LABELS.zh.failed))
    source.read = () => ({ items })
    await tick()
    source.respond = () => ({ protocol, items, installs: [] })
    await click(button('acp', 'runtime'))
    assert.ok(renderer.root.findByProps({ 'data-atlas-error': 'failed' }))
    assert.equal(renderer.root.findAllByType('dialog').length, 0)
  }
  source.respond = () => ({ protocol: 1, items, error: 'stale' })
  await click(button('acp', 'runtime'))
  assert.ok(renderer.root.findByProps({ 'data-atlas-error': 'failed' }))
  assert.deepEqual(commands.map(cmd => cmd.action), Array(4).fill('preview'))
})

test('an incompatible poll locks cancellation of a previously visible batch until a valid read', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, items, source, commands, tick } = await setup(t)
  const batches: Batch[] = [{ id: 'other', state: 'running', steps: [{ leaf: 'acp', state: 'install' }] }]
  source.read = () => ({ items, batches })
  await tick()
  const stop = () => renderer.root.findByProps({ 'data-atlas-stop': '' })
  assert.equal(stop().props.disabled, false)
  source.read = () => ({ protocol: 1, items })
  await tick(400)
  assert.ok(stop().props.disabled)
  await act(async () => stop().props.onClick())
  assert.deepEqual(commands, [])
  source.read = () => ({ items, batches })
  await tick()
  assert.equal(stop().props.disabled, false)
})

test('an unrecognized install target in a preview cannot open the confirmation dialog or submit a write', async t => {
  const { renderer, items, source, click, commands, button } = await setup(t)
  source.respond = () => ({ items, installs: ['@other/unknown'] })
  await click(button('acp', 'runtime'))
  assert.equal(commands.length, 1)
  assert.equal(renderer.root.findAllByType('dialog').length, 0)
  assert.equal(renderer.root.findByProps({ 'data-atlas-error': 'failed' }).children[0], LABELS.zh.failed)
  const unrelated = item('whale', { status: 'install' })
  source.respond = () => ({ items: [unrelated], installs: [unrelated.packageName] })
  await click(button('acp', 'runtime'))
  assert.equal(renderer.root.findAllByType('dialog').length, 0)
  assert.deepEqual(commands.map(command => command.action), ['preview', 'preview'])
})

test('an open panel rereads source-only changes even when the same leaf stays running', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, items, reads, commands, expand } = await setup(t, [item('counts', {
    status: 'satisfied', actual: 'running', requests: { 'scenario:focus': 'run' },
  })])
  await expand('list')
  assert.equal(reads.length, 1)
  assert.ok(!JSON.stringify(renderer.toJSON()).includes(LABELS.zh.together))
  items.find(it => it.leaf === 'counts')!.requests['scenario:background'] = 'run'
  await act(async () => { t.mock.timers.tick(1600) })
  assert.equal(reads.length, 2)
  assert.ok(JSON.stringify(renderer.toJSON()).includes(LABELS.zh.together))
  assert.equal(commands.length, 0)
})

test('the initiating tab polls a pending apply, cancels independently and ignores a late progress read', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, source, items, commands, click, master, type, leaves, busy, tick, scrolled } = await setup(t)
  const apply = Promise.withResolvers<Result>()
  const late = Promise.withResolvers<Result>()
  const batch: Batch = { id: 'last-topic', state: 'running', steps: [{ leaf: 'dictation', state: 'install' }] }
  const selected = item('dictation', { status: 'install', requests: { 'topic:voice': 'run' } })
  source.respond = command => {
    if (command.action === 'preview') return { items: [selected], installs: [selected.packageName] }
    if (command.action === 'cancel') {
      batch.state = 'cancelling'
      return { items, batches: [batch] }
    }
    source.read = () => ({ items, batches: [batch] })
    return apply.promise
  }
  await click(master('voice'))
  await click(renderer.root.findByProps({ 'data-atlas-confirm': '' }))
  await tick(400)
  assert.equal(busy(), true)
  assert.ok(master('voice').props.disabled)
  assert.equal(renderer.root.findByProps({ 'data-atlas-step': 'dictation' }).props['data-step-state'], 'install')
  assert.deepEqual(scrolled, ['running'])
  await type('ACP')
  batch.steps[0].state = 'start'
  await tick(400)
  assert.deepEqual(leaves(), ['acp'])
  assert.equal(renderer.root.findByProps({ 'data-atlas-step': 'dictation' }).props['data-step-state'], 'start')
  await click(renderer.root.findByProps({ 'data-atlas-stop': '' }))
  assert.deepEqual(commands.map(command => command.action), ['preview', 'apply', 'cancel'])
  assert.deepEqual(commands.at(-1), { action: 'cancel', id: batch.id })
  assert.equal(busy(), true)
  assert.equal(renderer.root.findByProps({ 'data-atlas-batch': 'cancelling' }).findAllByProps({ 'data-atlas-stop': '' }).length, 0)
  source.read = () => late.promise
  await tick(400)
  const cancelled: Result = { items, batches: [{ ...batch, state: 'cancelled', steps: [{ leaf: 'dictation', state: 'pending' }] }] }
  source.read = () => cancelled
  await act(async () => { apply.resolve(cancelled) })
  await act(async () => { late.resolve({ items, batches: [batch] }) })
  assert.equal(busy(), false)
  assert.ok(renderer.root.findByProps({ 'data-atlas-batch': 'cancelled' }))
  assert.deepEqual(scrolled, ['running'])
  assert.equal(renderer.root.findByType('input').props.value, 'ACP')
})

test('topic warnings exclude work in progress while preserving native overrides and cancelled tasks', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, items, source, tick } = await setup(t, [
    item('acp', { status: 'install' }), item('byo', { status: 'external-stop', actual: 'stopped' }),
  ])
  const batch: Batch = { id: 'runtime', state: 'running', steps: [{ leaf: 'acp', state: 'install' }, { leaf: 'byo', state: 'blocked' }] }
  source.read = () => ({ items, batches: [batch] })
  const count = () => renderer.root.findByProps({ 'data-section': 'runtime' }).findByProps({ className: 'atlas-warning' }).children.at(-1)
  await tick()
  assert.equal(count(), '1')
  batch.state = 'cancelled'
  batch.steps[0].state = 'pending'
  await tick(400)
  assert.equal(count(), '2')
})

test('a second window shows all members while filtering and can stop a batch started elsewhere', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, source, items, commands, click, button, type, busy, tick, scrolled, ctx } = await setup(t, [], 'page')
  await type('ACP')
  const batch: Batch = { id: 'other', state: 'running', steps: [
    { leaf: 'jobs', state: 'done' }, { leaf: 'counts', state: 'stop' }, { leaf: 'whale', state: 'pending' },
  ] }
  source.read = () => ({ items, batches: [batch] })
  source.respond = () => {
    batch.state = 'cancelling'
    return { items, batches: [batch] }
  }
  await tick()
  assert.equal(busy(), true)
  assert.ok(button('acp', 'run').props.disabled)
  const progress = renderer.root.findByType('progress')
  assert.equal(progress.props.max, 3)
  assert.equal(progress.props.value, 1)
  const panel = renderer.root.findByProps({ 'data-atlas-batch': 'running' })
  assert.equal(panel.findByType('ol').props.tabIndex, 0)
  assert.deepEqual(panel.findAllByType('li').map(node => [node.props['data-atlas-step'], node.props['data-step-state']]),
    [['jobs', 'done'], ['counts', 'stop'], ['whale', 'pending']])
  assert.equal(panel.findByProps({ 'aria-current': 'step' }).props['data-atlas-step'], 'counts')
  assert.equal(renderer.root.findByProps({ className: 'atlas-announcement' }).props.role, 'status')
  for (const lang of Object.keys(LABELS) as Language[]) {
    await act(async () => { ctx.select(lang) })
    const text = JSON.stringify(renderer.toJSON())
    for (const label of ['batchRunning', 'stepStop', 'stepDone', 'stepPending', 'stopBatch']) assert.ok(text.includes(LABELS[lang][label]))
  }
  await click(panel.findByProps({ 'data-atlas-stop': '' }))
  assert.deepEqual(commands, [{ action: 'cancel', id: 'other' }])
  assert.equal(busy(), true)
  batch.state = 'cancelled'
  batch.steps[1].state = 'done'
  await tick(400)
  assert.equal(busy(), false)
  assert.deepEqual(scrolled, [])
})

test('resume uses current work only, reopens install review and never replays done or blocked steps', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, items, source, commands, click, tick } = await setup(t, [
    item('jobs', { status: 'install' }), item('counts', { status: 'stop', actual: 'running' }),
    item('history', { status: 'install' }), item('whale', { status: 'install' }), item('acp', { status: 'install' }),
    item('byo', { status: 'stop', actual: 'running' }),
  ])
  const batch: Batch = { id: 'partial', state: 'failed', error: 'failed', steps: [
    { leaf: 'jobs', state: 'done' }, { leaf: 'counts', state: 'failed' }, { leaf: 'history', state: 'blocked' },
    { leaf: 'whale', state: 'pending' },
  ] }
  source.read = () => ({ items, batches: [batch] })
  await tick()
  const resume = () => click(renderer.root.findByProps({ 'data-atlas-resume': '' }))
  await resume()
  const installs = [item('whale').packageName]
  assert.deepEqual(renderer.root.findAllByType('code').map(node => node.children[0]), installs)
  await click(renderer.root.findByProps({ 'data-atlas-cancel': '' }))
  assert.deepEqual(commands, [])
  await resume()
  source.respond = () => {
    source.read = () => ({ items })
    return { items }
  }
  await click(renderer.root.findByProps({ 'data-atlas-confirm': '' }))
  assert.deepEqual(commands, [{ action: 'resume', id: 'partial', installs, stops: ['counts'] }])
  assert.equal(renderer.root.findAllByProps({ 'data-atlas-resume': '' }).length, 0)
})

test('a restart pauses retry and resume until the host reports interrupted, then a start needs no install approval', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, items, source, button, master, commands, click, tick } = await setup(t, [
    item('acp', { status: 'start', actual: 'stopped', requests: { 'topic:runtime': 'run' } }),
    item('byo', { status: 'idle', actual: 'stopped' }),
  ], 'page', 'pluginManager/installBundle')
  const batch: Batch = { id: 'restart', state: 'restart-required', steps: [{ leaf: 'acp', state: 'restart-required' }] }
  source.read = () => ({ items, batches: [batch] })
  await tick()
  assert.equal(renderer.root.findAllByProps({ 'data-atlas-resume': '' }).length, 0)
  assert.ok(button('acp', 'retry').props.disabled)
  assert.ok(button('acp', 'runtime').props.disabled)
  assert.ok(button('acp', 'keep').props.disabled)
  assert.ok(master('runtime').props.disabled)
  assert.equal(button('byo', 'runtime').props.disabled, false)
  assert.ok(JSON.stringify(renderer.toJSON()).includes(LABELS.zh.batchRestart))
  batch.state = 'interrupted'
  batch.steps[0].state = 'pending'
  await tick()
  assert.equal(master('runtime').props.disabled, false)
  assert.ok(JSON.stringify(renderer.toJSON()).includes(LABELS.zh.pendingStart))
  assert.deepEqual(commands, [])
  await click(renderer.root.findByProps({ 'data-atlas-resume': '' }))
  assert.deepEqual(commands, [{ action: 'resume', id: 'restart', installs: [], stops: [] }])
})

test('pending members distinguish a remaining start or stop from work that has not begun', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, items, source, tick, ctx } = await setup(t, [
    item('acp', { status: 'start', actual: 'stopped' }), item('byo', { status: 'stop', actual: 'running' }),
    item('jobs', { status: 'install' }),
  ])
  source.read = () => ({ items, batches: [{ id: 'paused', state: 'cancelled', steps: [
    { leaf: 'acp', state: 'pending' }, { leaf: 'byo', state: 'pending' }, { leaf: 'jobs', state: 'pending' },
  ] }] })
  await tick()
  for (const lang of Object.keys(LABELS) as Language[]) {
    await act(async () => { ctx.select(lang) })
    const panel = renderer.root.findByProps({ 'data-atlas-batch': 'cancelled' })
    assert.deepEqual(panel.findAllByType('li').map(node => node.findAllByType('span')[1].children[0]),
      [LABELS[lang].pendingStart, LABELS[lang].pendingStop, LABELS[lang].stepPending])
  }
})

test('a changed batch or wider install plan invalidates an open review without posting approvals', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, items, source, commands, click, tick } = await setup(t, [item('acp', { status: 'install' })])
  const batch: Batch = { id: 'old', state: 'cancelled', steps: [{ leaf: 'acp', state: 'pending' }, { leaf: 'byo', state: 'pending' }] }
  source.read = () => ({ items, batches: [batch] })
  await tick()
  for (const error of ['confirmation', 'stale']) {
    await click(renderer.root.findByProps({ 'data-atlas-resume': '' }))
    if (error === 'confirmation') items.find(item => item.leaf === 'byo')!.status = 'install'
    else batch.id = 'new'
    await tick()
    await click(renderer.root.findByProps({ 'data-atlas-confirm': '' }))
    assert.ok(renderer.root.findByProps({ 'data-atlas-error': error }))
    assert.deepEqual(commands, [])
  }
})

test('malformed progress cannot offer controls or replace the last readable snapshot', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, items, source, commands, button, tick } = await setup(t)
  const step = { leaf: 'acp', state: 'install' } as const
  const batch: Batch = { id: 'invalid', state: 'running', steps: [step, step] }
  source.read = () => ({ items, batches: [batch] })
  await tick()
  assert.equal(renderer.root.findAllByProps({ 'data-atlas-stop': '' }).length, 0)
  assert.ok(button('acp', 'run').props.disabled)
  assert.ok(JSON.stringify(renderer.toJSON()).includes(LABELS.zh.failed))
  batch.steps = [step]
  await tick()
  assert.ok(renderer.root.findByProps({ 'data-atlas-stop': '' }))
  assert.deepEqual(commands, [])
})

const upgrade = { kind: 'upgrade', from: '1.0.0', to: '1.2.0' } as const
const downgrade = { kind: 'downgrade', from: '2.0.0', to: '1.3.0' } as const

for (const view of ['tab', 'page'] as const) {
  test(`${view} checks versions only on request and submits only the token from the confirmed preview`, async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const { renderer, click, commands, source, items, tick, type, master, ctx } = await setup(t, [
      item('counts', { actual: 'running', status: 'satisfied', requests: { 'topic:list': 'run', 'scenario:focus': 'run', user: 'keep' } }),
      item('jobs', { actual: 'stopped', status: 'satisfied', requests: { user: 'keep' } }),
      item('quick', { actual: 'running', status: 'satisfied', requests: { user: 'run' } }),
    ], view)
    const rows: VersionRow[] = [
      { leaf: 'quick', kind: 'skip', from: '1.0.0', reason: 'local' }, { leaf: 'counts', ...upgrade }, { leaf: 'jobs', ...downgrade },
    ]
    source.respond = cmd => cmd.action === 'versions' ? { items, review: { token: `review-${commands.length}`, rows } } : { items }
    const check = () => click(renderer.root.findByProps({ 'data-atlas-versions': '' }))
    await type('ACP')
    await tick()
    assert.deepEqual(commands, [])
    await check()
    const dialog = () => renderer.root.findByType('dialog')
    assert.deepEqual(dialog().findAllByType('li').map(li => [li.props['data-atlas-version'], li.props['data-kind']]),
      [['counts', 'upgrade'], ['jobs', 'downgrade'], ['quick', 'skip']])
    assert.deepEqual(dialog().findAllByType('code').map(node => node.children[0]), ['counts', 'jobs', 'quick'].map(leaf => item(leaf).packageName))
    for (const lang of Object.keys(LABELS) as Language[]) {
      await act(async () => { ctx.select(lang) })
      const labels = LABELS[lang]
      assert.equal(dialog().props['aria-label'], labels.versionTitle)
      const sources = dialog().findByProps({ 'data-atlas-version': 'counts' }).findByProps({ 'data-version-sources': '' }).children.join('')
      for (const label of [labels.focus, labels.listName, labels.user]) assert.ok(sources.includes(label))
      const text = JSON.stringify(renderer.toJSON())
      for (const label of [labels.versionImpact, labels.upgrade, labels.downgrade, labels.skip, labels.versionLocal, '1.2.0', '2.0.0']) {
        assert.ok(text.includes(label))
      }
    }
    await tick()
    await click(dialog().findByProps({ 'data-atlas-version-cancel': '' }))
    assert.deepEqual(commands, [{ action: 'versions' }])
    assert.equal(renderer.root.findAllByType('dialog').length, 0)
    await type('')
    await check()
    assert.ok(master('workspace').props.disabled)
    await click(dialog().findByProps({ 'data-atlas-align': '' }))
    assert.deepEqual(commands, [{ action: 'versions' }, { action: 'versions' }, { action: 'align', token: 'review-2' }])
    assert.equal(renderer.root.findAllByType('dialog').length, 0)
  })
}

test('empty and all-skipped version checks explain the results without offering a write', async t => {
  const { renderer, click, source, items, commands } = await setup(t)
  const reasons = ['current', 'local', 'unverified', 'override', 'busy', 'incompatible', 'lookup', 'service', 'unused'] as const
  const rows: VersionRow[] = []
  source.respond = () => ({ items, review: { token: 'nothing-to-change', rows } })
  for (const count of [0, reasons.length]) {
    if (count) reasons.forEach((reason, i) => rows.push({ kind: 'skip', leaf: items[i].leaf, reason }))
    await click(renderer.root.findByProps({ 'data-atlas-versions': '' }))
    const dialog = renderer.root.findByType('dialog')
    assert.equal(dialog.findAllByType('li').length, count)
    assert.equal(dialog.findAllByProps({ 'data-atlas-align': '' }).length, 0)
    assert.ok(JSON.stringify(renderer.toJSON()).includes(count ? LABELS.zh.versionService : LABELS.zh.versionEmpty))
    await click(dialog.findByProps({ 'data-atlas-version-cancel': '' }))
  }
  assert.deepEqual(commands, [{ action: 'versions' }, { action: 'versions' }])
})

test('version progress can be stopped across windows and must be reviewed again before resuming', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, source, items, commands, tick, click, busy } = await setup(t, [
    item('quick', { actual: 'running', status: 'satisfied' }), item('jobs', { actual: 'stopped', status: 'satisfied' }),
  ], 'page')
  const batch: Batch = { id: 'other-window', state: 'running', steps: [
    { leaf: 'quick', version: upgrade, state: 'align' }, { leaf: 'jobs', version: downgrade, state: 'pending' },
  ] }
  source.read = () => ({ batches: [batch], items })
  source.respond = cmd => {
    if (cmd.action === 'cancel') batch.state = 'cancelling'
    if (cmd.action === 'versions') return { items, review: { id: cmd.id, token: 'renewed', rows: [{ leaf: 'jobs', ...downgrade }] } }
    return { batches: [batch], items }
  }
  await tick()
  assert.equal(busy(), true)
  assert.ok(renderer.root.findByProps({ 'data-atlas-versions': '' }).props.disabled)
  const step = renderer.root.findByProps({ 'data-atlas-step': 'quick' })
  assert.equal(step.props['data-step-state'], 'align')
  assert.equal(step.props['aria-current'], 'step')
  assert.ok(JSON.stringify(renderer.toJSON()).includes(LABELS.zh.stepAlign))
  await click(renderer.root.findByProps({ 'data-atlas-stop': '' }))
  assert.deepEqual(commands, [{ action: 'cancel', id: batch.id }])
  assert.ok(renderer.root.findByProps({ 'data-atlas-batch': 'cancelling' }))
  batch.steps[0].state = 'done'
  batch.state = 'cancelled'
  await tick(400)
  assert.equal(renderer.root.findByType('progress').props.value, 1)
  await click(renderer.root.findByProps({ 'data-atlas-resume': '' }))
  assert.deepEqual(commands.at(-1), { action: 'versions', id: batch.id })
  assert.deepEqual(renderer.root.findByType('dialog').findAllByType('li').map(li => li.props['data-atlas-version']), ['jobs'])
  await click(renderer.root.findByProps({ 'data-atlas-align': '' }))
  assert.deepEqual(commands.at(-1), { action: 'align', token: 'renewed' })
  assert.equal(commands.length, 3)
})

test('an interrupted replacement reviews missing packages, original switches and the current batch id', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, click, tick, commands, source, items } = await setup(t, [
    item('jobs', { status: 'removed', requests: { user: 'keep' } }),
    item('counts', { status: 'removed', requests: { 'scenario:background': 'run', user: 'keep' } }),
  ])
  const version = { ...downgrade, missing: true } as const
  const same = { ...version, kind: 'reinstall', to: version.from } as const
  const batch: Batch = { id: 'interrupted', state: 'restart-required', steps: [
    { leaf: 'jobs', version: same, state: 'restart-required' }, { leaf: 'counts', version, state: 'pending' },
  ] }
  source.read = () => ({ items, batches: [batch] })
  source.respond = () => ({ items, review: { id: batch.id, token: 'retry-token', rows: batch.steps.map(step => ({ leaf: step.leaf, ...step.version! })) } })
  await tick()
  assert.equal(renderer.root.findAllByProps({ 'data-atlas-resume': '' }).length, 0)
  batch.state = 'interrupted'
  batch.steps[0].state = 'pending'
  await tick()
  assert.deepEqual(commands, [])
  await click(renderer.root.findByProps({ 'data-atlas-resume': '' }))
  assert.deepEqual(renderer.root.findAllByProps({ 'data-atlas-reinstall': '' }).map(node => node.children[0]),
    [LABELS.zh.reinstallDisabled, LABELS.zh.reinstallEnabled])
  assert.equal(renderer.root.findByProps({ 'data-atlas-version': 'jobs' }).props['data-kind'], 'reinstall')
  const confirm = () => renderer.root.findByProps({ 'data-atlas-align': '' })
  assert.equal(confirm().props.disabled, false)
  batch.id = 'superseded'
  await tick()
  assert.ok(confirm().props.disabled)
  await act(async () => confirm().props.onClick())
  assert.deepEqual(commands, [{ action: 'versions', id: 'interrupted' }])
})

test('changes to the source revision invalidate a version preview even if the request is restored', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const counts = item('counts', { actual: 'running', status: 'satisfied', requests: { user: 'run' }, revisions: { user: 3 } })
  const { renderer, source, items, click, tick, commands } = await setup(t, [counts])
  source.respond = () => ({ items, review: { token: 'old', rows: [{ leaf: 'counts', ...upgrade }] } })
  await click(renderer.root.findByProps({ 'data-atlas-versions': '' }))
  counts.revisions.user = 5
  await tick()
  const confirm = renderer.root.findByProps({ 'data-atlas-align': '' })
  assert.ok(confirm.props.disabled)
  assert.ok(JSON.stringify(renderer.toJSON()).includes(LABELS.zh.versionStale))
  await act(async () => confirm.props.onClick())
  assert.deepEqual(commands, [{ action: 'versions' }])
})

for (const permission of ['installBundle', 'removeBundle', 'updateBundle', 'setBundleEnabled']) {
  test(`version checks and recovery respect the ${permission} permission`, async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const { renderer, source, items, commands, tick } = await setup(t, [], 'tab', `pluginManager/${permission}`)
    source.read = () => ({ items, batches: [{ id: 'blocked', state: 'failed', steps: [{ leaf: 'counts', state: 'failed', version: upgrade }] }] })
    await tick()
    for (const key of ['data-atlas-versions', 'data-atlas-resume']) {
      const button = renderer.root.findByProps({ [key]: '' })
      assert.ok(button.props.disabled)
      await act(async () => button.props.onClick())
    }
    assert.deepEqual(commands, [])
  })
}

test('malformed version previews and mixed batches fail closed without a path to ordinary resume', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, source, items, click, commands, tick } = await setup(t, [item('jobs', { status: 'install' })])
  const row = { leaf: 'counts', ...upgrade } as const
  for (const review of [undefined, { token: '', rows: [row] }, { token: 'v', rows: [row, row] },
    { token: 'v', rows: [{ ...row, kind: 'downgrade' }] }, { token: 'v', rows: [{ ...row, to: 'latest' }] },
    { token: 'v', rows: [{ ...row, leaf: 'unknown' }] }, { token: 'v', rows: [{ ...row, missing: true }] },
    { token: 'v', rows: [{ leaf: 'counts', kind: 'skip', reason: 'invalid' }] }, { token: 'v', id: 'other', rows: [row] }]) {
    source.respond = () => ({ items, review } as Result)
    await click(renderer.root.findByProps({ 'data-atlas-versions': '' }))
    assert.equal(renderer.root.findAllByType('dialog').length, 0)
    assert.ok(renderer.root.findByProps({ 'data-atlas-error': 'failed' }))
  }
  source.read = () => ({ items, batches: [{ id: 'mixed', state: 'cancelled', steps: [
    { leaf: 'counts', state: 'pending', version: upgrade }, { leaf: 'jobs', state: 'pending' },
  ] }] })
  await tick()
  assert.ok(renderer.root.findByProps({ 'data-atlas-versions': '' }).props.disabled)
  assert.equal(renderer.root.findAllByProps({ 'data-atlas-resume': '' }).length, 0)
  assert.ok(commands.every(cmd => cmd.action === 'versions'))
})

const unused = (leaf: Leaf) => item(leaf, { actual: 'stopped', status: 'cleanup-candidate', revisions: { user: 2 } })
const ready = { leaf: 'quick', source: 'local', version: '1.2.3', reason: 'ready' } as const

function cleanupControls(renderer) {
  const checkbox = (leaf: Leaf) => renderer.root.findByProps({ 'data-atlas-cleanup-row': leaf }).findByType('input')
  return {
    entry: () => renderer.root.findByProps({ 'data-atlas-cleanup': '' }),
    close: () => renderer.root.findByProps({ 'data-atlas-cleanup-cancel': '' }),
    confirm: () => renderer.root.findByProps({ 'data-atlas-remove': '' }),
    checkbox,
    select: (leaf: Leaf, checked = true) => act(async () => {
      const { props } = checkbox(leaf)
      assert.equal(props.type, 'checkbox')
      assert.ok(!props.disabled)
      props.onChange({ currentTarget: { checked } })
    }),
  }
}

for (const view of ['tab', 'page'] as const) {
  test(`${view} reviews unused plugins on demand, cancels without changes and submits only explicit selections once`, async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const { renderer, click, source, items, commands, ctx, tick, master } = await setup(t, [
      unused('quick'), unused('jobs'), unused('badge'),
      item('counts', { status: 'satisfied', actual: 'running', requests: { 'topic:list': 'run', 'scenario:focus': 'run', user: 'keep' } }),
    ], view, view === 'tab' ? 'pluginManager/installBundle' : 'pluginManager/updateBundle')
    const { entry, close, confirm, checkbox, select } = cleanupControls(renderer)
    const rows: CleanupRow[] = [
      { leaf: 'counts', reason: 'requested', source: 'other', version: '1.2.0' }, ready,
      { ...ready, leaf: 'jobs', source: 'registry' }, { ...ready, leaf: 'badge' },
    ]
    source.respond = cmd => cmd.action === 'cleanup' ? { items, cleanup: { token: `check-${commands.length}`, rows } } : { items }
    await tick()
    assert.deepEqual(commands, [])
    await click(entry())
    assert.ok(master('workspace').props.disabled)
    const dialog = () => renderer.root.findByType('dialog')
    assert.deepEqual(dialog().findAllByType('li').map(node => [node.props['data-atlas-cleanup-row'], node.props['data-reason']]),
      [['quick', 'ready'], ['jobs', 'ready'], ['badge', 'ready'], ['counts', 'requested']])
    assert.deepEqual(dialog().findAllByType('input').map(input => input.props.checked), [false, false, false])
    assert.ok(confirm().props.disabled)
    await act(async () => confirm().props.onClick())
    await select('quick')
    assert.ok(checkbox('quick').props.checked)
    for (const lang of Object.keys(LABELS) as Language[]) {
      await act(async () => { ctx.select(lang) })
      const labels = LABELS[lang]
      assert.equal(dialog().props['aria-label'], labels.cleanupTitle)
      const text = JSON.stringify(renderer.toJSON())
      for (const label of [labels.cleanupClear, labels.cleanupImpact, labels.disabled, labels.cleanupRequested,
        labels.cleanupRegistry, labels.cleanupOther, labels.cleanupLocal, '1.2.3', item('counts').packageName]) assert.ok(text.includes(label), label)
      const users = dialog().findByProps({ 'data-cleanup-sources': '' }).children.join('')
      for (const label of [labels.focus, labels.listName, labels.user]) assert.ok(users.includes(label))
    }
    await click(close())
    assert.equal(renderer.root.findAllByType('dialog').length, 0)
    assert.deepEqual(commands, [{ action: 'cleanup' }])
    await click(entry())
    assert.ok(confirm().props.disabled)
    assert.equal(checkbox('quick').props.checked, false)
    await select('badge')
    await select('jobs')
    await select('quick')
    await select('jobs', false)
    assert.equal(confirm().props.disabled, false)
    const submit = confirm().props.onClick
    await act(async () => { submit(); submit() })
    assert.deepEqual(commands, [{ action: 'cleanup' }, { action: 'cleanup' },
      { action: 'remove', token: 'check-2', leaves: ['quick', 'badge'] }])
    assert.equal(renderer.root.findAllByType('dialog').length, 0)
  })
}

test('empty and skipped cleanup reviews explain every refusal and never permit removal', async t => {
  const { renderer, click, source, items, commands } = await setup(t)
  const { entry, close } = cleanupControls(renderer)
  const reasons = ['running', 'requested', 'busy', 'changed', 'unverified'] as const
  const rows: CleanupRow[] = []
  source.respond = () => ({ items, cleanup: { token: 'nothing', rows } })
  for (const count of [0, reasons.length]) {
    if (count) reasons.forEach((reason, i) => rows.push({ leaf: items[i].leaf, reason }))
    await click(entry())
    const dialog = renderer.root.findByType('dialog')
    assert.equal(dialog.findAllByType('li').length, count)
    assert.equal(dialog.findAllByType('input').length, 0)
    assert.equal(dialog.findAllByProps({ 'data-atlas-remove': '' }).length, 0)
    const text = JSON.stringify(renderer.toJSON())
    assert.ok(text.includes(LABELS.zh.cleanupEmpty))
    if (count) {
      for (const key of ['running', 'cleanupRequested', 'versionBusy', 'cleanupChanged', 'unverified'] as const) {
        assert.ok(text.includes(LABELS.zh[key]))
      }
    }
    await click(close())
  }
  assert.deepEqual(commands, [{ action: 'cleanup' }, { action: 'cleanup' }])
})

test('cleanup selections become stale after a request revision, a new batch or a native state change', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const quick = unused('quick')
  const { renderer, click, source, items, commands, tick } = await setup(t, [quick])
  const { entry, confirm, select, close, checkbox } = cleanupControls(renderer)
  const batches: Batch[] = []
  source.read = () => ({ items, batches })
  source.respond = () => ({ items, cleanup: { token: 'old', rows: [ready] } })
  for (const change of ['aba', 'batch', 'running', 'keep']) {
    await click(entry())
    await select('quick')
    if (change === 'aba') quick.revisions.user = 4
    if (change === 'batch') batches.push({ id: 'changed', state: 'cancelled', steps: [{ leaf: 'quick', state: 'pending', cleanup: true }] })
    if (change === 'running') quick.actual = 'running'
    if (change === 'keep') quick.requests.user = 'keep'
    await tick()
    assert.ok(confirm().props.disabled && checkbox('quick').props.disabled)
    assert.ok(JSON.stringify(renderer.toJSON()).includes(LABELS.zh.cleanupStale))
    await act(async () => confirm().props.onClick())
    await click(close())
    batches.length = 0
    Object.assign(quick, unused('quick'))
    await tick()
  }
  assert.deepEqual(commands.map(cmd => cmd.action), ['cleanup', 'cleanup', 'cleanup', 'cleanup'])
})

test('cleanup progress supports cross-window cancellation and only reviewed selections resume after interruption', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, click, source, items, commands, tick, busy } = await setup(t, [unused('quick'), unused('jobs')], 'page')
  const { entry, close, select, confirm, checkbox } = cleanupControls(renderer)
  const batch: Batch = { id: 'other', state: 'running', steps: [
    { leaf: 'jobs', state: 'remove', cleanup: true }, { leaf: 'quick', state: 'pending', cleanup: true },
  ] }
  const resume = () => renderer.root.findByProps({ 'data-atlas-resume': '' })
  source.read = () => ({ items, batches: [batch] })
  source.respond = cmd => {
    if (cmd.action === 'cancel') batch.state = 'cancelling'
    if (cmd.action === 'cleanup') return { items, cleanup: { token: 'new', id: cmd.id, rows: [ready] } }
    return { items, batches: [batch] }
  }
  await tick()
  assert.equal(busy(), true)
  assert.ok(entry().props.disabled)
  assert.equal(renderer.root.findByProps({ 'data-atlas-step': 'jobs' }).props['aria-current'], 'step')
  assert.ok(JSON.stringify(renderer.toJSON()).includes(LABELS.zh.stepRemove))
  await click(renderer.root.findByProps({ 'data-atlas-stop': '' }))
  assert.ok(renderer.root.findByProps({ 'data-atlas-batch': 'cancelling' }))
  batch.state = 'restart-required'
  batch.steps[0].state = 'restart-required'
  await tick(400)
  assert.equal(renderer.root.findAllByProps({ 'data-atlas-resume': '' }).length, 0)
  assert.deepEqual(commands, [{ action: 'cancel', id: 'other' }])
  batch.steps[0].state = 'done'
  for (const state of ['cancelled', 'failed', 'interrupted'] as const) {
    batch.state = state
    await tick()
    assert.equal(renderer.root.findByType('progress').props.value, 1)
    await click(resume())
    assert.deepEqual(commands.at(-1), { action: 'cleanup', id: batch.id })
    assert.equal(renderer.root.findByType('dialog').findAllByType('li').length, 1)
    assert.equal(checkbox('quick').props.checked, false)
    assert.ok(confirm().props.disabled)
    await select('quick')
    if (state === 'failed') {
      batch.id = 'new-batch'
      await tick()
      assert.ok(confirm().props.disabled)
    }
    if (state !== 'interrupted') await click(close())
  }
  await click(confirm())
  assert.deepEqual(commands.at(-1), { action: 'remove', token: 'new', leaves: ['quick'] })
  assert.equal(commands.some(cmd => cmd.action === 'resume'), false)
})

for (const permission of ['listBundles', 'listPlugins', 'removeBundle', 'setBundleEnabled']) {
  test(`cleanup requires ${permission} permission in both review and recovery`, async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const { renderer, source, items, commands, tick } = await setup(t, [unused('quick')], 'tab', `pluginManager/${permission}`)
    source.read = () => ({ items, batches: [{ id: 'pending', state: 'failed', steps: [{ leaf: 'quick', state: 'failed', cleanup: true }] }] })
    await tick()
    for (const key of ['data-atlas-cleanup', 'data-atlas-resume']) {
      const buttons = renderer.root.findAllByProps({ [key]: '' })
      if (permission.startsWith('list')) assert.equal(buttons.length, 0)
      else {
        assert.ok(buttons[0].props.disabled)
        await act(async () => buttons[0].props.onClick())
      }
    }
    assert.deepEqual(commands, [])
  })
}

test('cleanup recovery cannot authorize a completed or unrelated member, or reuse another batch approval', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, click, source, items, commands, tick } = await setup(t, [unused('quick'), unused('jobs'), unused('badge')])
  const batch: Batch = { id: 'resuming', state: 'interrupted', steps: [
    { leaf: 'quick', state: 'done', cleanup: true }, { leaf: 'jobs', state: 'pending', cleanup: true },
  ] }
  source.read = () => ({ items, batches: [batch] })
  await tick()
  for (const leaf of ['quick', 'badge', 'jobs'] as const) {
    const id = leaf === 'jobs' ? 'other' : batch.id
    source.respond = () => ({ items, batches: [batch], cleanup: { token: 'wrong', id, rows: [{ ...ready, leaf }] } })
    await click(renderer.root.findByProps({ 'data-atlas-resume': '' }))
    assert.equal(renderer.root.findAllByType('dialog').length, 0)
    assert.ok(renderer.root.findByProps({ 'data-atlas-error': leaf === 'jobs' ? 'failed' : 'stale' }))
    assert.deepEqual(commands.at(-1), { action: 'cleanup', id: batch.id })
  }
  assert.equal(commands.length, 3)
})

test('invalid cleanup approvals and mixed removal batches fail closed', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, click, source, items, commands, tick } = await setup(t, [unused('quick'),
    item('counts', { actual: 'stopped', status: 'cleanup-candidate', requests: { user: 'keep' } })])
  const { entry } = cleanupControls(renderer)
  for (const rows of [[ready, ready], [{ ...ready, leaf: 'unknown' }], [{ ...ready, leaf: 'counts' }], [{ ...ready, leaf: 'jobs' }],
    [{ ...ready, version: 'bad' }], [{ ...ready, source: '/path' }], [{ ...ready, source: undefined }],
    [{ ...ready, version: undefined }], [{ ...ready, reason: 'bad' }]]) {
    source.respond = () => ({ items, cleanup: { token: 'bad', rows } } as Result)
    await click(entry())
    assert.equal(renderer.root.findAllByType('dialog').length, 0)
    assert.ok(renderer.root.findByProps({ 'data-atlas-error': 'failed' }))
  }
  for (const step of [{ leaf: 'jobs', state: 'remove' }, { leaf: 'jobs', state: 'start', cleanup: true },
    { leaf: 'jobs', state: 'pending', version: upgrade }, { leaf: 'jobs', state: 'pending', cleanup: true, version: downgrade }] as const) {
    source.read = () => ({ items, batches: [{ id: 'invalid', state: 'cancelled', steps: [
      { leaf: 'quick', state: 'pending', cleanup: true }, step,
    ] }] })
    await tick()
    assert.ok(entry().props.disabled)
    assert.equal(renderer.root.findAllByProps({ 'data-atlas-resume': '' }).length, 0)
  }
  assert.ok(commands.every(cmd => cmd.action === 'cleanup'))
})

test('runtime master pauses the full selection, preserves a direct run and resumes the remembered members', async t => {
  const owner = 'topic:runtime'
  const { renderer, items, source, click, commands, type } = await setup(t, [
    item('acp', { status: 'satisfied', actual: 'running', requests: { [owner]: 'run' }, revisions: { [owner]: 2 } }),
    item('byo', { status: 'satisfied', actual: 'running', requests: { [owner]: 'run', user: 'run' }, revisions: { [owner]: 4 } }),
    item('counts', { status: 'stop', actual: 'running' }),
  ])
  await type('ACP')
  assert.equal(renderer.root.findAllByType('article').length, 1)
  const master = () => renderer.root.findByProps({ 'data-action': 'runtime-master' }).findByType('button')
  assert.ok(master().props.disabled)
  await type('')
  source.respond = cmd => {
    if (cmd.action !== 'apply' && cmd.action !== 'preview') throw new Error('unexpected action')
    const pause = !!cmd.changes[0].paused
    if (cmd.action === 'preview') return { items: items.map(it => it.leaf === 'acp' ? { ...it, status: pause ? 'stop' : 'start' } : it) }
    for (const change of cmd.changes) {
      const it = items.find(it => it.leaf === change.leaf)!
      it.paused = pause
      it.revisions[owner] = change.revision + 1
      if (pause) delete it.requests[owner]
      else it.requests[owner] = 'run'
    }
    return { items }
  }
  await click(master())
  assert.deepEqual(commands[1], { action: 'apply', installs: [], stops: ['acp'], changes: [
    { leaf: 'acp', owner, revision: 2, demand: 'release', paused: true },
    { leaf: 'byo', owner, revision: 4, demand: 'release', paused: true },
  ] })
  assert.equal(master().props['aria-checked'], false)
  await click(master())
  assert.deepEqual(commands[3], { action: 'apply', installs: [], stops: [], changes: [
    { leaf: 'acp', owner, revision: 3, demand: 'run' }, { leaf: 'byo', owner, revision: 5, demand: 'run' },
  ] })
  assert.equal(master().props['aria-checked'], true)
})
