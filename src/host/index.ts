import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-connection'
import type {} from '@deepseek-ai/dsh-plugin-manager'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { resolveInstallSpec, resolveRegistryList } from '../lib/alignment.js'
import { createController } from '../lib/controller.js'
import { ROUTE, type Result } from '../lib/requests.js'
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
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

export function apply(ctx: Context): void {
  ctx.inject(['connection', 'pluginManager', 'profileContext'], scope => {
    const installTarget = async (name: string) => resolveInstall(name, scope)
    const controller = createController(profileStore(scope.profileContext.dir), createDriver(scope.pluginManager, installTarget),
      () => !!scope.get('speechToText'), String(performance.timeOrigin))
    scope.effect(() => controller.dispose, 'Atlas batch lifetime')
    // Exact connection routes are owner-only. No path or registry is accepted from the browser.
    scope.effect(() => scope.connection.fetch.register({
      path: ROUTE, methods: ['GET', 'POST'], requestBody: 'buffered',
      async fetch(request) {
        if (request.method === 'GET') return reply(await controller.snapshot())
        if (request.method !== 'POST' || request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
          return reply({ items: [], error: 'invalid' })
        }
        const body = await request.text()
        if (body.length > 16384) return reply({ items: [], error: 'invalid' })
        let input: unknown
        try { input = JSON.parse(body) } catch { return reply({ items: [], error: 'invalid' }) }
        return reply(await controller.submit(input))
      },
    }), 'Atlas requests')
  })
}
