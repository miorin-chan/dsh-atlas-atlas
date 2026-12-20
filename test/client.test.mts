import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createElement as h } from 'react'
import { act, create } from 'react-test-renderer'
import { catalog, ROUTE, type Command, type Item, type Leaf, type Result } from '../lib/requests.js'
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
  Modal: ({ children, footer, open }) => open ? h('dialog', {}, children, footer) : null,
  IconRightUpOutlineRegular: () => null, IconCloseOutlineRegular: () => null, IconSearchOutlineRegular: () => null,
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
  const source = { respond: (_command: Command): Result => ({ items, installs: [] }) }
  globals.__DSH_TRANSPORT__ = {
    async fetch(url, init) {
      assert.equal(url, ROUTE)
      if (init.method === 'GET') { reads.push(init.signal); return Response.json({ items }) }
      const cmd = JSON.parse(init.body)
      commands.push(cmd)
      const result = source.respond(cmd)
      return Response.json(result, { status: result.error ? 409 : 200 })
    },
  }
  const props = { view, useRemoteAccess: (key: string) => key !== denied }
  let renderer
  await act(async () => {
    renderer = create(view === 'tab'
      ? h(ctx.slots.get('plugins.tab').render, { ...props, openPackage: name => opened.push(name) })
      : ctx.slots.get('plugins.bundle.config').render(props))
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
  const button = (leaf, action) => row(leaf).findAllByType('button').find(node =>
    action === 'runtime' ? node.props.role === 'switch' : node.props['data-action'] === action)
  return { ctx, opened, renderer, row, button, click, items, commands, reads, source }
}

test('preview stays separate from actual state, cancel is read-only and apply sends only the confirmed package', async t => {
  const { renderer, button, click, items, commands, source, row } = await setup(t)
  assert.equal(renderer.root.findAllByType('article').length, 7)
  assert.ok(renderer.root.findByProps({ 'data-action': 'runtime-master' }).findByType('button').props.disabled)
  const demand = { leaf: 'acp', owner: 'topic:runtime', demand: 'run', revision: 0 }
  const installs = [items[0].packageName]
  source.respond = cmd => {
    const simulated = item('acp', { requests: { 'topic:runtime': 'run' }, revisions: { 'topic:runtime': 1 }, status: 'install' })
    if (cmd.action === 'preview') return { items: [simulated], installs }
    items[0] = { ...simulated, actual: 'running', status: 'satisfied' }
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

test('independent edits carry only user revision, including a stale edit while two scenarios share a leaf', async t => {
  const { row, renderer, source, click, commands, button, items } = await setup(t, [item('counts', {
    actual: 'running', status: 'satisfied', requests: { 'scenario:background': 'run', 'scenario:focus': 'run' }, revisions: { user: 5 },
  })])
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
  assert.equal(button('acp', 'retry'), undefined)
  await click(button('acp', 'detail'))
  assert.deepEqual(opened, ['@miorin/dsh-acp-agents'])
  const type = value => act(async () => renderer.root.findByType('input').props.onChange({ currentTarget: { value } }))
  await type('tmux')
  assert.equal(renderer.root.findAllByType('article').length, 1)
  assert.equal(row('byo').props['data-status'], 'conflict')
  await type('')
  await click(renderer.root.findByProps({ 'data-search-filter': 'notInstalled' }))
  assert.equal(renderer.root.findAllByType('article').length, 4)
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

test('an unrecognized install target in a preview cannot open the confirmation dialog or submit a write', async t => {
  const { renderer, items, source, click, commands, button } = await setup(t)
  source.respond = () => ({ items, installs: ['@other/unknown'] })
  await click(button('acp', 'runtime'))
  assert.equal(commands.length, 1)
  assert.equal(renderer.root.findAllByType('dialog').length, 0)
  assert.equal(renderer.root.findByProps({ 'data-atlas-error': 'failed' }).children[0], LABELS.zh.failed)
})

test('an open panel rereads source-only changes even when the same leaf stays running', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renderer, items, reads, commands } = await setup(t, [item('counts', {
    status: 'satisfied', actual: 'running', requests: { 'scenario:focus': 'run' },
  })])
  assert.equal(reads.length, 1)
  assert.ok(!JSON.stringify(renderer.toJSON()).includes(LABELS.zh.together))
  items.find(it => it.leaf === 'counts')!.requests['scenario:background'] = 'run'
  await act(async () => { t.mock.timers.tick(1600) })
  assert.equal(reads.length, 2)
  assert.ok(JSON.stringify(renderer.toJSON()).includes(LABELS.zh.together))
  assert.equal(commands.length, 0)
})

test('runtime master pauses the full selection, preserves a direct run and resumes the remembered members', async t => {
  const owner = 'topic:runtime'
  const { renderer, items, source, click, commands } = await setup(t, [
    item('acp', { status: 'satisfied', actual: 'running', requests: { [owner]: 'run' }, revisions: { [owner]: 2 } }),
    item('byo', { status: 'satisfied', actual: 'running', requests: { [owner]: 'run', user: 'run' }, revisions: { [owner]: 4 } }),
    item('counts', { status: 'stop', actual: 'running' }),
  ])
  await act(async () => renderer.root.findByType('input').props.onChange({ currentTarget: { value: 'ACP' } }))
  assert.equal(renderer.root.findAllByType('article').length, 1)
  const master = () => renderer.root.findByProps({ 'data-action': 'runtime-master' }).findByType('button')
  source.respond = cmd => {
    if (cmd.action === 'retry') throw new Error('unexpected retry')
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
