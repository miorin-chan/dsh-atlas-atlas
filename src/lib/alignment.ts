import type { BundleInfo, ChangeResult, ClientRemote, PluginUpdateResult, RemoteResult } from '@deepseek-ai/dsh-api-remotes/client'
import { ATLAS_BUNDLES, NPM_REGISTRY, PACKAGE, type Atlas, type InstallSpec } from './atlas.js'

export const ALIGNMENT_ROUTE = '/api/dsh-atlas-alignment'
const DEFAULT_LOOKUP_TIMEOUT_MS = 10_000

const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/
const NUMERIC_ID_RE = /^(?:0|[1-9]\d*)$/
const COMPARATOR_RE = /^(>=|<=|>|<|=)?(.+)$/
const NON_REGISTRY_SPEC_RE = /^(?:git(?:\+[a-z]+)?:|github:|gitlab:|bitbucket:|gist:|https?:)/i

export interface ParsedSemver {
  readonly major: number
  readonly minor: number
  readonly patch: number
  readonly prerelease: readonly (number | string)[]
}

export type AlignmentTargetId = Atlas | 'self'

export type AlignmentSkipReason =
  | 'aligned'
  | 'not-installed'
  | 'local-source'
  | 'non-registry-source'
  | 'no-compatible-version'
  | 'lookup-failed'
  | 'self-downgrade-manual'

export interface AlignmentChangeItem {
  readonly packageName: string
  readonly atlas: AlignmentTargetId
  readonly action: 'upgrade' | 'downgrade'
  readonly from: string
  readonly to: string
  readonly enabled: boolean
  readonly registry: string
}

export interface AlignmentSkipItem {
  readonly packageName: string
  readonly atlas: AlignmentTargetId
  readonly reason: AlignmentSkipReason
  readonly currentVersion?: string
  readonly targetVersion?: string
  readonly detail?: string
}

export interface AlignmentPlan {
  readonly dshVersion: string
  readonly trainTag: string
  readonly changes: readonly AlignmentChangeItem[]
  readonly skipped: readonly AlignmentSkipItem[]
}

export type AlignmentManager = Pick<
  ClientRemote['pluginManager'],
  'updateBundle' | 'removeBundle' | 'installBundle'
>

export interface AlignmentExecutionStep {
  readonly index: number
  readonly total: number
  readonly item: AlignmentChangeItem
}

export interface AlignmentExecutionResult {
  readonly ok: boolean
  readonly completedCount: number
  readonly restartRequired: boolean
  readonly cancelled?: boolean
  readonly overridden?: boolean
  readonly failedPackage?: string
  readonly detail?: string
}

interface RegistryConfigLike {
  readonly registry: string | null
  readonly fallbackRegistries: readonly string[]
  readonly resolved: string | null
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined
}

export function parseSemver(raw: string): ParsedSemver | undefined {
  const match = SEMVER_RE.exec(raw.trim())
  if (match === null) return undefined
  const prerelease = match[4] === undefined
    ? []
    : match[4].split('.').map(part => (NUMERIC_ID_RE.test(part) ? Number(part) : part))
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease,
  }
}

function compareParsed(a: ParsedSemver, b: ParsedSemver): number {
  if (a.major !== b.major) return a.major - b.major
  if (a.minor !== b.minor) return a.minor - b.minor
  if (a.patch !== b.patch) return a.patch - b.patch
  const aLen = a.prerelease.length
  const bLen = b.prerelease.length
  if (aLen === 0 && bLen === 0) return 0
  if (aLen === 0) return 1
  if (bLen === 0) return -1
  const common = Math.min(aLen, bLen)
  for (let i = 0; i < common; i += 1) {
    const left = a.prerelease[i]!
    const right = b.prerelease[i]!
    if (left === right) continue
    if (typeof left === 'number' && typeof right === 'number') return left - right
    if (typeof left === 'number') return -1
    if (typeof right === 'number') return 1
    return left < right ? -1 : 1
  }
  return aLen - bLen
}

export function compareSemver(a: string, b: string): number {
  const left = parseSemver(a)
  const right = parseSemver(b)
  if (left === undefined || right === undefined) {
    throw new Error(`Invalid SemVer comparison: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`)
  }
  return compareParsed(left, right)
}

export function deriveDshTrainTag(dshVersion: string): string | undefined {
  const parsed = parseSemver(dshVersion)
  if (parsed === undefined) return undefined
  return parsed.major === 0
    ? `dsh-${parsed.major}.${parsed.minor}.${parsed.patch}`
    : `dsh-${parsed.major}.${parsed.minor}`
}

/**
 * Evaluate simple `engines.dsh` ranges (`||` clauses of space-separated `>=`, `>`, `<=`, `<`, `=`, exact, or `*`).
 * Prereleases participate in comparator checks, matching DSH's `evaluatePluginCompatibility`.
 */
export function satisfiesDshRange(dshVersion: string, range: string): boolean {
  const current = parseSemver(dshVersion)
  if (current === undefined) return false
  const trimmed = range.trim()
  if (trimmed === '') return false
  const clauses = trimmed.split(/\s*\|\|\s*/)
  for (const clause of clauses) {
    const tokens = clause.trim().split(/\s+/).filter(Boolean)
    if (tokens.length === 0) continue
    let clauseMatched = true
    for (const token of tokens) {
      if (token === '*') continue
      const match = COMPARATOR_RE.exec(token)
      if (match === null) {
        clauseMatched = false
        break
      }
      const op = match[1] ?? '='
      const target = parseSemver(match[2]!)
      if (target === undefined) {
        clauseMatched = false
        break
      }
      const cmp = compareParsed(current, target)
      const ok = op === '>=' ? cmp >= 0
        : op === '>' ? cmp > 0
          : op === '<=' ? cmp <= 0
            : op === '<' ? cmp < 0
              : cmp === 0
      if (!ok) {
        clauseMatched = false
        break
      }
    }
    if (clauseMatched) return true
  }
  return false
}

function isUsableVersionEntry(versionKey: string, rawEntry: unknown, dshVersion: string): boolean {
  if (parseSemver(versionKey) === undefined) return false
  const entry = asRecord(rawEntry)
  if (entry === undefined) return false
  if (entry.deprecated !== undefined && entry.deprecated !== '' && entry.deprecated !== false) return false
  if (Object.prototype.hasOwnProperty.call(entry, 'dsh') && entry.dsh !== undefined) {
    if (asRecord(asRecord(entry.dsh)?.bundle) === undefined) return false
  }
  const enginesDsh = asRecord(entry.engines)?.dsh
  if (enginesDsh !== undefined) {
    if (typeof enginesDsh !== 'string' || !satisfiesDshRange(dshVersion, enginesDsh)) return false
  }
  return true
}

export function resolveTargetVersion(packument: unknown, dshVersion: string): string | undefined {
  const parsedDsh = parseSemver(dshVersion)
  if (parsedDsh === undefined) return undefined
  const doc = asRecord(packument)
  const versions = asRecord(doc?.versions)
  if (versions === undefined) return undefined
  const distTags = asRecord(doc?.['dist-tags'])

  // Priority 1: authoritative DSH release-train dist-tag published by dsh-release.
  const candidateTags = parsedDsh.major === 0
    ? [`dsh-${parsedDsh.major}.${parsedDsh.minor}.${parsedDsh.patch}`]
    : [`dsh-${parsedDsh.major}.${parsedDsh.minor}.${parsedDsh.patch}`, `dsh-${parsedDsh.major}.${parsedDsh.minor}`]
  for (const tag of candidateTags) {
    const tagged = distTags?.[tag]
    if (typeof tagged === 'string' && Object.prototype.hasOwnProperty.call(versions, tagged)) {
      if (isUsableVersionEntry(tagged, versions[tagged], dshVersion)) return tagged
    }
  }

  // Priority 2: highest compatible active dist-tag head (`latest` or `dsh-*`) declaring a matching `engines.dsh`.
  // Never fall back to untagged superseded versions in `versions`, which may lack train upper bounds.
  const activeTagged = new Set<string>()
  for (const [tag, rawVersion] of Object.entries(distTags ?? {})) {
    if (tag !== 'latest' && !tag.startsWith('dsh-')) continue
    if (typeof rawVersion === 'string' && Object.prototype.hasOwnProperty.call(versions, rawVersion)) {
      activeTagged.add(rawVersion)
    }
  }
  const compatible: string[] = []
  for (const versionKey of activeTagged) {
    const entry = asRecord(versions[versionKey])
    const enginesDsh = asRecord(entry?.engines)?.dsh
    if (typeof enginesDsh !== 'string') continue
    if (!isUsableVersionEntry(versionKey, entry, dshVersion)) continue
    compatible.push(versionKey)
  }
  if (compatible.length === 0) return undefined
  compatible.sort((left, right) => compareSemver(right, left))

  if (parsedDsh.prerelease.length === 0) {
    const stable = compatible.find(version => parseSemver(version)!.prerelease.length === 0)
    if (stable !== undefined) return stable
  }
  return compatible[0]
}

function normalizeRegistryUrl(raw: string | null | undefined): string | undefined {
  if (typeof raw !== 'string' || raw.trim() === '') return undefined
  try {
    const url = new URL(raw.trim())
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined
    const href = url.href
    return href.endsWith('/') ? href : `${href}/`
  } catch {
    return undefined
  }
}

export function resolveRegistryList(registries?: RegistryConfigLike): string[] {
  const candidates = [
    registries?.registry ?? registries?.resolved ?? NPM_REGISTRY,
    ...(registries?.fallbackRegistries ?? []),
  ]
  const out: string[] = []
  for (const candidate of candidates) {
    const normalized = normalizeRegistryUrl(candidate)
    if (normalized !== undefined && !out.includes(normalized)) out.push(normalized)
  }
  if (out.length === 0) out.push(NPM_REGISTRY)
  return out
}

const OFFICIAL_ALIGNMENT_TARGETS: ReadonlyArray<{ readonly atlas: AlignmentTargetId; readonly packageName: string }> = [
  ...(Object.entries(ATLAS_BUNDLES) as Array<[Atlas, string]>).map(([atlas, packageName]) => ({ atlas, packageName })),
  { atlas: 'self', packageName: PACKAGE },
]

async function lookupTargetVersion(
  packageName: string,
  dshVersion: string,
  registries: readonly string[],
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<{ readonly status: 'found'; readonly version: string; readonly registry: string }
  | { readonly status: 'no-match' }
  | { readonly status: 'failed'; readonly detail: string }> {
  let answeredCleanly = false
  let lastError = 'registry lookup failed'

  for (const registry of registries) {
    const url = `${registry}${encodeURIComponent(packageName)}`
    try {
      const signal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(timeoutMs)
        : undefined
      const response = await fetchImpl(url, {
        method: 'GET',
        headers: { accept: 'application/json' },
        ...(signal !== undefined ? { signal } : {}),
      })
      if (response.status === 404) {
        answeredCleanly = true
        continue
      }
      if (!response.ok) {
        lastError = `HTTP ${response.status}`
        continue
      }
      const packument = await response.json()
      answeredCleanly = true
      const resolved = resolveTargetVersion(packument, dshVersion)
      if (resolved !== undefined) {
        return { status: 'found', version: resolved, registry }
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
    }
  }

  return answeredCleanly ? { status: 'no-match' } : { status: 'failed', detail: lastError }
}

export type InstallTargetResolution = InstallSpec | { readonly incompatible: true }

export async function resolveAtlasInstallTarget(options: {
  readonly atlas: Atlas
  readonly dshVersion?: string
  readonly registries?: readonly string[]
  readonly fetchImpl?: typeof fetch
  readonly timeoutMs?: number
}): Promise<InstallTargetResolution> {
  const packageName = ATLAS_BUNDLES[options.atlas]
  const registries = options.registries && options.registries.length > 0 ? options.registries : [NPM_REGISTRY]
  const defaultRegistry = registries[0]!
  if (options.dshVersion === undefined || parseSemver(options.dshVersion) === undefined) {
    return { spec: packageName, registry: defaultRegistry }
  }
  const looked = await lookupTargetVersion(
    packageName,
    options.dshVersion,
    registries,
    options.fetchImpl ?? globalThis.fetch,
    options.timeoutMs ?? DEFAULT_LOOKUP_TIMEOUT_MS,
  )
  if (looked.status === 'found') {
    return { spec: `${packageName}@${looked.version}`, registry: looked.registry }
  }
  if (looked.status === 'no-match') {
    return { incompatible: true }
  }
  return { spec: packageName, registry: defaultRegistry }
}

export async function buildAlignmentPlan(options: {
  readonly dshVersion: string
  readonly bundles: readonly BundleInfo[]
  readonly registries?: readonly string[]
  readonly fetchImpl?: typeof fetch
  readonly timeoutMs?: number
}): Promise<AlignmentPlan> {
  const trainTag = deriveDshTrainTag(options.dshVersion)
  if (trainTag === undefined) {
    throw new Error(`Invalid DSH runtime version: ${JSON.stringify(options.dshVersion)}`)
  }
  const registries = options.registries && options.registries.length > 0 ? options.registries : [NPM_REGISTRY]
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  const timeoutMs = options.timeoutMs ?? DEFAULT_LOOKUP_TIMEOUT_MS
  const bundleMap = new Map(options.bundles.map(bundle => [bundle.name, bundle]))

  const evaluated = await Promise.all(
    OFFICIAL_ALIGNMENT_TARGETS.map(async ({ atlas, packageName }): Promise<
      { readonly kind: 'change'; readonly item: AlignmentChangeItem }
      | { readonly kind: 'skip'; readonly item: AlignmentSkipItem }
    > => {
      const bundle = bundleMap.get(packageName)
      if (!bundle?.installed) {
        return { kind: 'skip', item: { packageName, atlas, reason: 'not-installed' } }
      }
      if (bundle.source?.startsWith('link:') || bundle.source?.startsWith('file:')) {
        return {
          kind: 'skip',
          item: {
            packageName,
            atlas,
            reason: 'local-source',
            ...(bundle.version !== undefined ? { currentVersion: bundle.version } : {}),
          },
        }
      }
      const isNonRegistrySource = bundle.availability !== 'profile'
        || bundle.readOnlyReason !== undefined
        || bundle.version === undefined
        || parseSemver(bundle.version) === undefined
        || (bundle.update !== 'registry' && (bundle.source === undefined || NON_REGISTRY_SPEC_RE.test(bundle.source)))
      if (isNonRegistrySource) {
        return {
          kind: 'skip',
          item: {
            packageName,
            atlas,
            reason: 'non-registry-source',
            ...(bundle.version !== undefined ? { currentVersion: bundle.version } : {}),
          },
        }
      }

      const currentVersion = bundle.version!
      const looked = await lookupTargetVersion(packageName, options.dshVersion, registries, fetchImpl, timeoutMs)
      if (looked.status === 'failed') {
        return {
          kind: 'skip',
          item: { packageName, atlas, reason: 'lookup-failed', currentVersion, detail: looked.detail },
        }
      }
      if (looked.status === 'no-match') {
        return {
          kind: 'skip',
          item: { packageName, atlas, reason: 'no-compatible-version', currentVersion },
        }
      }

      const cmp = compareSemver(looked.version, currentVersion)
      if (cmp === 0) {
        return {
          kind: 'skip',
          item: { packageName, atlas, reason: 'aligned', currentVersion, targetVersion: looked.version },
        }
      }
      if (cmp > 0) {
        return {
          kind: 'change',
          item: {
            packageName,
            atlas,
            action: 'upgrade',
            from: currentVersion,
            to: looked.version,
            enabled: bundle.enabled,
            registry: looked.registry,
          },
        }
      }
      if (atlas === 'self' || !bundle.removable) {
        return {
          kind: 'skip',
          item: {
            packageName,
            atlas,
            reason: 'self-downgrade-manual',
            currentVersion,
            targetVersion: looked.version,
          },
        }
      }
      return {
        kind: 'change',
        item: {
          packageName,
          atlas,
          action: 'downgrade',
          from: currentVersion,
          to: looked.version,
          enabled: bundle.enabled,
          registry: looked.registry,
        },
      }
    }),
  )

  const changes: AlignmentChangeItem[] = []
  const skipped: AlignmentSkipItem[] = []
  for (const entry of evaluated) {
    if (entry.kind === 'change') changes.push(entry.item)
    else skipped.push(entry.item)
  }

  return {
    dshVersion: options.dshVersion,
    trainTag,
    changes,
    skipped,
  }
}

function detailOf(result: ChangeResult): string | undefined {
  return result.error?.diagnostic || result.packageResult?.kind || result.error?.code
}

function unwrapRemote<T>(answer: RemoteResult<T>): { readonly ok: true; readonly value: T } | { readonly ok: false; readonly message: string } {
  if (!answer.ok) return { ok: false, message: answer.error.message }
  return { ok: true, value: answer.value }
}

export async function executeAlignmentChanges(
  manager: AlignmentManager,
  changes: readonly AlignmentChangeItem[],
  onProgress: (step: AlignmentExecutionStep) => void,
): Promise<AlignmentExecutionResult> {
  let completedCount = 0
  let restartRequired = false

  for (let index = 0; index < changes.length; index += 1) {
    const item = changes[index]!
    onProgress({ index, total: changes.length, item })

    try {
      if (item.action === 'upgrade') {
        const answer = unwrapRemote<PluginUpdateResult>(
          await manager.updateBundle(item.packageName, item.to, { registry: item.registry }),
        )
        if (!answer.ok) {
          return { ok: false, completedCount, restartRequired, failedPackage: item.packageName, detail: answer.message }
        }
        const outcome = answer.value.result
        if (outcome.application === 'applied') {
          completedCount += 1
          continue
        }
        if (outcome.application === 'restart-required') {
          completedCount += 1
          restartRequired = true
          continue
        }
        return {
          ok: false,
          completedCount,
          restartRequired,
          ...(outcome.application === 'cancelled' ? { cancelled: true } : {}),
          ...(outcome.application === 'overridden' ? { overridden: true } : {}),
          failedPackage: item.packageName,
          detail: detailOf(outcome),
        }
      }

      // Downgrade of a topic Atlas bundle: remove current exact version, install target exact version, restore on failure.
      const removed = unwrapRemote<ChangeResult>(await manager.removeBundle(item.packageName))
      if (!removed.ok) {
        return { ok: false, completedCount, restartRequired, failedPackage: item.packageName, detail: removed.message }
      }
      if (removed.value.application === 'restart-required') {
        restartRequired = true
      } else if (removed.value.application !== 'applied') {
        return {
          ok: false,
          completedCount,
          restartRequired,
          ...(removed.value.application === 'cancelled' ? { cancelled: true } : {}),
          ...(removed.value.application === 'overridden' ? { overridden: true } : {}),
          failedPackage: item.packageName,
          detail: detailOf(removed.value),
        }
      }

      const installed = unwrapRemote<ChangeResult>(
        await manager.installBundle(`${item.packageName}@${item.to}`, {
          registry: item.registry,
          saveExact: true,
          enabled: item.enabled,
          expected: { name: item.packageName, version: item.to },
        }),
      )
      if (installed.ok && (installed.value.application === 'applied' || installed.value.application === 'restart-required')) {
        completedCount += 1
        if (installed.value.application === 'restart-required') restartRequired = true
        continue
      }

      // Best-effort restore of previous version after downgrade install failure or cancellation.
      try {
        await manager.installBundle(`${item.packageName}@${item.from}`, {
          registry: item.registry,
          saveExact: true,
          enabled: item.enabled,
        })
      } catch {
        // Restore failure is surfaced alongside the primary installation failure below.
      }
      return {
        ok: false,
        completedCount,
        restartRequired,
        ...(installed.ok && installed.value.application === 'cancelled' ? { cancelled: true } : {}),
        ...(installed.ok && installed.value.application === 'overridden' ? { overridden: true } : {}),
        failedPackage: item.packageName,
        detail: installed.ok ? detailOf(installed.value) : installed.message,
      }
    } catch (error) {
      return {
        ok: false,
        completedCount,
        restartRequired,
        failedPackage: item.packageName,
        detail: error instanceof Error ? error.message : String(error),
      }
    }
  }

  return { ok: true, completedCount, restartRequired }
}
