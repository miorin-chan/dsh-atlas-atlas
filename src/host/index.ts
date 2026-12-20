import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-connection'
import type {} from '@deepseek-ai/dsh-plugin-manager'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { resolveInstallSpec, resolveRegistryList } from '../lib/alignment.js'
import { createController } from '../lib/controller.js'
import { ATLAS_REQUEST_PROTOCOL, ROUTE, catalog, hasRequestProtocol, type Result } from '../lib/requests.js'
import { profileStore } from '../lib/store.js'
import { createDriver } from './driver.js'

declare module '@deepseek-ai/cordis' {
  interface Context {
    profileContext: { readonly dir: string; readonly installAnchor?: string }
  }
}

async function resolveInstall(name: string, scope: Context) {
  const anchor = scope.profileContext.installAnchor
  if (!anchor) throw new Error('unverified')
  const file = anchor.endsWith('.json') ? anchor : join(anchor, 'package.json')
  const { version } = JSON.parse(await readFile(file, 'utf8'))
  if (typeof version !== 'string') throw new Error('unverified')
  return resolveInstallSpec(name, version, resolveRegistryList(await scope.pluginManager.registries()))
}

function reply(data: Result) {
  const status = !data.error ? 200 : data.error === 'invalid' ? 400 : data.error === 'failed' ? 500 : 409
  return Response.json({ ...data, protocol: ATLAS_REQUEST_PROTOCOL }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export function apply(ctx: Context): void {
  ctx.inject(['connection', 'pluginManager', 'profileContext'], scope => {
    // Native operations can queue on the profile lock before a new selection is visible.
    // Unknown targets (including local specs and individual rows) guard the whole profile.
    const pending = new Set<string>()
    const unresolved = new Set<string>()
    const revisions = new Map<string, number>()
    scope.on('plugin-manager/operation', event => {
      if (event.phase === 'started') pending.add(event.id)
      else {
        pending.delete(event.id)
        const target = event.reason === 'plugin' ? '*' : event.target ?? '*'
        revisions.set(target, (revisions.get(target) ?? 0) + 1)
        if (event.phase === 'unknown' || event.application === 'restart-required') unresolved.add(target)
      }
    })
    const installTarget = async (name: string) => resolveInstall(name, scope)
    const controller = createController(profileStore(scope.profileContext.dir), createDriver(scope.pluginManager, installTarget),
      () => !!scope.get('speechToText'), String(performance.timeOrigin), leaf => {
        const name = `@miorin/${catalog[leaf]}`
        if (pending.size || unresolved.has('*') || unresolved.has(name)) return undefined
        return (revisions.get(name) ?? 0) + (revisions.get('*') ?? 0)
      })
    scope.effect(() => controller.dispose, 'Atlas batch lifetime')
    // Exact connection routes are owner-only. No path or registry is accepted from the browser.
    scope.effect(() => scope.connection.fetch.register({
      path: ROUTE, methods: ['GET', 'POST'], requestBody: 'buffered',
      async fetch(request) {
        if (request.method === 'GET') return reply(await controller.snapshot())
        if (request.method !== 'POST' || request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
          return reply({ items: [], error: 'invalid' })
        }
        let input: unknown
        try {
          const body = await request.text()
          if (body.length > 16384) return reply({ items: [], error: 'invalid' })
          input = JSON.parse(body)
        } catch { return reply({ items: [], error: 'invalid' }) }
        if (!hasRequestProtocol(input)) return reply({ items: [], error: 'invalid' })
        const { protocol, ...command } = input
        return reply(await controller.submit(command))
      },
    }), 'Atlas requests')
  })
}
