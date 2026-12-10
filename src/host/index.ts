import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-connection'
import type {} from '@deepseek-ai/dsh-plugin-manager'
import { ALIGNMENT_ROUTE, buildAlignmentPlan, resolveAtlasInstallTarget, resolveRegistryList } from '../lib/alignment.js'
import { AGGREGATES_ROUTE, ATLAS_BUNDLES, type Atlas } from '../lib/atlas.js'
import { discoverInstalledAggregates, readDshRuntimeVersion } from '../lib/discover-aggregates.js'

// @deepseek-ai/dsh-app-boot@0.2.2-rc.5 exposes ctx.profileContext.dir and installAnchor on Host profiles.
declare module '@deepseek-ai/cordis' {
  interface Context {
    profileContext: {
      readonly dir: string
      readonly installAnchor?: string
    }
  }
}

const reply = (value: unknown, status = 200) => Response.json(value, {
  status,
  headers: { 'Cache-Control': 'no-store' },
})

export function apply(ctx: Context): void {
  ctx.inject(['connection', 'pluginManager', 'profileContext'], scope => {
    const profileDir = scope.profileContext.dir
    const installAnchor = scope.profileContext.installAnchor

    scope.effect(() => scope.connection.fetch.register({
      path: AGGREGATES_ROUTE,
      methods: ['GET'],
      requestBody: 'buffered',
      async fetch() {
        try {
          const [aggregates, dshVersion] = await Promise.all([
            discoverInstalledAggregates(scope.pluginManager, profileDir),
            readDshRuntimeVersion(installAnchor),
          ])
          return reply({
            ok: true,
            value: aggregates,
            ...(dshVersion !== undefined ? { dshVersion } : {}),
          })
        } catch (error) {
          return reply({
            ok: false,
            error: 'discovery-failed',
            detail: error instanceof Error ? error.message : String(error),
          }, 500)
        }
      },
    }), `${AGGREGATES_ROUTE}: browser read`)

    scope.effect(() => scope.connection.fetch.register({
      path: ALIGNMENT_ROUTE,
      methods: ['GET'],
      requestBody: 'buffered',
      async fetch(request) {
        try {
          const atlasParam = request?.url
            ? new URL(request.url, 'http://127.0.0.1').searchParams.get('atlas')
            : null
          if (atlasParam !== null) {
            if (!Object.prototype.hasOwnProperty.call(ATLAS_BUNDLES, atlasParam)) {
              return reply({ ok: false, error: 'invalid-atlas' }, 400)
            }
            const [dshVersion, registries] = await Promise.all([
              readDshRuntimeVersion(installAnchor),
              scope.pluginManager.registries(),
            ])
            const target = await resolveAtlasInstallTarget({
              atlas: atlasParam as Atlas,
              ...(dshVersion !== undefined ? { dshVersion } : {}),
              registries: resolveRegistryList(registries),
            })
            if ('incompatible' in target) {
              return reply({ ok: false, error: 'no-compatible-version' }, 409)
            }
            return reply({ ok: true, value: target })
          }
          const dshVersion = await readDshRuntimeVersion(installAnchor)
          if (dshVersion === undefined) {
            return reply({ ok: false, error: 'dsh-version-unavailable' }, 500)
          }
          const [bundles, registries] = await Promise.all([
            scope.pluginManager.listBundles(),
            scope.pluginManager.registries(),
          ])
          const plan = await buildAlignmentPlan({
            dshVersion,
            bundles,
            registries: resolveRegistryList(registries),
          })
          return reply({ ok: true, value: plan })
        } catch (error) {
          return reply({
            ok: false,
            error: 'alignment-check-failed',
            detail: error instanceof Error ? error.message : String(error),
          }, 500)
        }
      },
    }), `${ALIGNMENT_ROUTE}: browser alignment check`)
  })
}
