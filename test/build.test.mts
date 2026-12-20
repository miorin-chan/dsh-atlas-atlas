import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'

function fixture(t: TestContext) {
  const temp = realpathSync(tmpdir())
  const root = mkdtempSync(join(temp, 'atlas-build-'))
  t.after(() => {
    assert.equal(realpathSync(root), root)
    assert.equal(dirname(root), temp)
    rmSync(root, { recursive: true, force: true })
  })
  const path = (file: string) => join(root, file)
  mkdirSync(path('scripts'))
  mkdirSync(path('src/lib/nested'), { recursive: true })
  copyFileSync(new URL('../scripts/build.mjs', import.meta.url), path('scripts/build.mjs'))
  writeFileSync(path('package.json'), JSON.stringify({ name: '@test/atlas' }))
  writeFileSync(path('src/lib/nested/current.ts'), 'export const current = true')
  const run = (...args: string[]) => spawnSync(process.execPath, ['scripts/build.mjs', ...args], {
    cwd: root, encoding: 'utf8', env: { ...process.env, NODE_PATH: resolve(import.meta.dirname, '../node_modules') },
  })
  function rejectBoth(error: RegExp) {
    for (const args of [['--check'], []]) {
      const result = run(...args)
      assert.equal(result.status, 1, result.stderr)
      assert.match(result.stderr, error)
    }
  }
  return { path, run, rejectBoth }
}

test('check reports obsolete generated modules without deleting them, then build removes them', t => {
  const { path, run } = fixture(t)
  const source = path('src/lib/nested/old.ts'), obsolete = path('lib/nested/old.js')
  writeFileSync(source, 'export const old = true')
  assert.equal(run().status, 0)
  unlinkSync(source)
  const check = run('--check')
  assert.equal(check.status, 1)
  assert.match(check.stderr, /lib\/nested\/old\.js has no source/)
  assert.ok(existsSync(obsolete))
  assert.equal(run().status, 0)
  assert.ok(!existsSync(obsolete))
  assert.equal(run('--check').status, 0)
})

test('unknown files block cleanup and writes, including a different package’s generated JS', t => {
  const { path, run, rejectBoth } = fixture(t)
  assert.equal(run().status, 0)
  const current = path('lib/nested/current.js'), generated = readFileSync(current, 'utf8')
  const obsolete = path('lib/old.js'), unknown = path('lib/unknown.js')
  writeFileSync(obsolete, generated)
  writeFileSync(path('src/lib/nested/current.ts'), 'export const current = false')
  for (const content of ['// hand written', generated.replace('@test/atlas', '@test/other')]) {
    writeFileSync(unknown, content)
    rejectBoth(/Refusing unknown file lib\/unknown\.js/)
    assert.equal(readFileSync(unknown, 'utf8'), content)
    assert.equal(readFileSync(obsolete, 'utf8'), generated)
    assert.equal(readFileSync(current, 'utf8'), generated)
  }
})

for (const link of ['lib', 'lib/nested', 'lib/nested/current.js']) {
  test(`check and build refuse a symlink at ${link}`, t => {
    const { path, rejectBoth } = fixture(t)
    const target = path('outside')
    mkdirSync(dirname(path(link)), { recursive: true })
    if (link.endsWith('.js')) writeFileSync(target, 'keep')
    else mkdirSync(target)
    symlinkSync(target, path(link), link.endsWith('.js') ? 'file' : 'dir')
    rejectBoth(/Expected a real directory at lib|Refusing link or special file at lib\//)
    if (link.endsWith('.js')) assert.equal(readFileSync(target, 'utf8'), 'keep')
    else assert.ok(!existsSync(path('lib/nested/current.js')))
  })
}
