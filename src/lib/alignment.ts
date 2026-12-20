import type { BatchStep } from './requests.js'

const NPM_REGISTRY = 'https://registry.npmjs.org/'
const DEFAULT_LOOKUP_TIMEOUT_MS = 10_000

const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/
const NUMERIC_ID_RE = /^(?:0|[1-9]\d*)$/
const COMPARATOR_RE = /^(>=|<=|>|<|=|\^|~)?(.+)$/

export interface ParsedSemver {
  readonly major: number
  readonly minor: number
  readonly patch: number
  readonly prerelease: readonly (number | string)[]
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
  if (typeof raw !== 'string' || raw.length > 256) return undefined
  const match = SEMVER_RE.exec(raw.trim())
  if (match === null || match.slice(1, 4).some(n => !Number.isSafeInteger(Number(n)))
    || match[4]?.split('.').some(id => /^0\d+$/.test(id) || (NUMERIC_ID_RE.test(id) && !Number.isSafeInteger(Number(id))))) return undefined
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

export function validVersion(value: unknown): value is string {
  return typeof value === 'string' && value === value.trim() && !!parseSemver(value)
}

export function validChange(value: BatchStep['version']) {
  return !!value && validVersion(value.from) && validVersion(value.to)
    && (value.missing === undefined || value.missing === true)
    && (value.kind === 'reinstall' ? value.missing === true && compareSemver(value.to, value.from) === 0
      : value.kind === 'upgrade' ? compareSemver(value.to, value.from) > 0
      : value.kind === 'downgrade' && compareSemver(value.to, value.from) < 0)
}

export function deriveDshTrainTag(dshVersion: string): string | undefined {
  const parsed = parseSemver(dshVersion)
  if (parsed === undefined) return undefined
  return parsed.major === 0
    ? `dsh-${parsed.major}.${parsed.minor}.${parsed.patch}`
    : `dsh-${parsed.major}.${parsed.minor}`
}

/**
 * Evaluate `||` clauses of space-separated comparisons with full versions, including ^ and ~.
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
      if (op === '^' || op === '~') {
        const sameMinor = current.minor === target.minor
        const inside = current.major === target.major && (op === '~' ? sameMinor : target.major > 0
          || (sameMinor && (target.minor > 0 || current.patch === target.patch)))
        if (!inside || cmp < 0) { clauseMatched = false; break }
        continue
      }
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

function isUsableVersionEntry(versionKey: string, rawEntry: unknown, dshVersion: string, name?: string): boolean {
  if (versionKey.trim() !== versionKey || parseSemver(versionKey) === undefined) return false
  const entry = asRecord(rawEntry)
  if (entry === undefined) return false
  if (name && (entry.name !== name || entry.version !== versionKey || !asRecord(asRecord(entry.dsh)?.bundle))) return false
  if (entry.deprecated !== undefined && entry.deprecated !== '' && entry.deprecated !== false) return false
  if (Object.prototype.hasOwnProperty.call(entry, 'dsh') && entry.dsh !== undefined) {
    if (asRecord(asRecord(entry.dsh)?.bundle) === undefined) return false
  }
  if (entry.engines !== undefined && !asRecord(entry.engines)) return false
  const enginesDsh = asRecord(entry.engines)?.dsh
  if (enginesDsh !== undefined) {
    return typeof enginesDsh === 'string' && satisfiesDshRange(dshVersion, enginesDsh)
  }
  if (entry.peerDependencies !== undefined && !asRecord(entry.peerDependencies)) return false
  for (const [peer, range] of Object.entries(asRecord(entry.peerDependencies) ?? {})) {
    if (typeof range !== 'string') return false
    if (/^@deepseek-ai\/dsh(?:-|$)/.test(peer) && !['workspace:^', 'workspace:~', 'workspace:*'].includes(range)
      && !satisfiesDshRange(dshVersion, range)) return false
  }
  return true
}

export function resolveTargetVersion(packument: unknown, dshVersion: string, name?: string): string | undefined {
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
      if (isUsableVersionEntry(tagged, versions[tagged], dshVersion, name)) return tagged
    }
  }

  // Other active tags need a matching DSH engine or DSH peer constraint.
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
    if (typeof enginesDsh !== 'string' && !Object.keys(asRecord(entry?.peerDependencies) ?? {}).some(peer => /^@deepseek-ai\/dsh(?:-|$)/.test(peer))) continue
    if (!isUsableVersionEntry(versionKey, entry, dshVersion, name)) continue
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
      const resolved = resolveTargetVersion(packument, dshVersion, packageName)
      if (resolved !== undefined) {
        return { status: 'found', version: resolved, registry }
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
    }
  }

  return answeredCleanly ? { status: 'no-match' } : { status: 'failed', detail: lastError }
}

export async function resolveInstallSpec(packageName: string, dshVersion: string,
  registries: readonly string[], fetchImpl = globalThis.fetch) {
  const result = await lookupTargetVersion(packageName, dshVersion, registries, fetchImpl, DEFAULT_LOOKUP_TIMEOUT_MS)
  if (result.status !== 'found') throw new Error(result.status === 'no-match' ? 'conflict' : 'failed')
  return { spec: `${packageName}@${result.version}`, registry: result.registry }
}
