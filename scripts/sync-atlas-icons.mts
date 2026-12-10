import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, extname, join, posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const { ATLAS_BUNDLES } = await import(new URL('../src/lib/atlas.ts', import.meta.url).href) as {
  ATLAS_BUNDLES: Readonly<Record<string, string>>
}

interface PackedPlugin {
  name: string
  filename: string
  version: string
  files: { path: string, size: number }[]
}

const MAX_ICON_BYTES = 256 * 1024
const MIME_TYPES = new Map([
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
])
const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/
const NUMERIC_ID_RE = /^(?:0|[1-9]\d*)$/

function parseSemver(raw: string): { major: number; minor: number; patch: number; prerelease: (number | string)[] } | undefined {
  const match = SEMVER_RE.exec(raw.trim())
  if (match === null) return undefined
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] === undefined ? [] : match[4].split('.').map(part => (NUMERIC_ID_RE.test(part) ? Number(part) : part)),
  }
}

function compareSemver(a: string, b: string): number {
  const left = parseSemver(a)
  const right = parseSemver(b)
  if (left === undefined || right === undefined) return 0
  if (left.major !== right.major) return left.major - right.major
  if (left.minor !== right.minor) return left.minor - right.minor
  if (left.patch !== right.patch) return left.patch - right.patch
  if (left.prerelease.length === 0 && right.prerelease.length === 0) return 0
  if (left.prerelease.length === 0) return 1
  if (right.prerelease.length === 0) return -1
  const common = Math.min(left.prerelease.length, right.prerelease.length)
  for (let i = 0; i < common; i += 1) {
    const l = left.prerelease[i]!
    const r = right.prerelease[i]!
    if (l === r) continue
    if (typeof l === 'number' && typeof r === 'number') return l - r
    if (typeof l === 'number') return -1
    if (typeof r === 'number') return 1
    return l < r ? -1 : 1
  }
  return left.prerelease.length - right.prerelease.length
}

function readNewerSiblingIcon(
  name: string,
  publishedVersion: string,
): { version: string; path: string; mime: string; bytes: Buffer } | undefined {
  if (!name.startsWith('@miorin/')) return undefined
  const siblingDir = resolve(fileURLToPath(new URL('../..', import.meta.url)), name.slice('@miorin/'.length))
  const manifestPath = join(siblingDir, 'package.json')
  if (!existsSync(manifestPath)) return undefined
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    name?: string, version?: string, icon?: unknown, exports?: Record<string, unknown>
  }
  if (manifest.name !== name || typeof manifest.version !== 'string') return undefined
  if (compareSemver(manifest.version, publishedVersion) <= 0) return undefined
  const resource = manifest.icon ?? manifest.exports?.['./icon']
  const path = typeof resource === 'string' ? posix.normalize(resource) : ''
  const mime = MIME_TYPES.get(extname(path).toLowerCase())
  if (posix.isAbsolute(path) || path.startsWith('../') || mime === undefined) {
    throw new Error(`No supported icon in local ${name}@${manifest.version}`)
  }
  const iconFile = resolve(siblingDir, path)
  if (!existsSync(iconFile)) throw new Error(`Missing icon ${path} in local ${name}@${manifest.version}`)
  const bytes = readFileSync(iconFile)
  if (!bytes.length || bytes.length > MAX_ICON_BYTES) {
    throw new Error(`Invalid icon size in local ${name}@${manifest.version}`)
  }
  return { version: manifest.version, path, mime, bytes }
}

const targets = Object.entries(ATLAS_BUNDLES)
const directory = await mkdtemp(join(await realpath(tmpdir()), 'dsh-atlas-icons-'))

try {
  const cli = process.env.npm_execpath
  const npm = cli && basename(cli) === 'npm-cli.js' ? cli : undefined
  const packages = JSON.parse(execFileSync(npm ? process.execPath : 'npm', [
    ...(npm ? [npm] : []),
    // Always write the input archives, including during the manager's own npm pack --dry-run.
    'pack', '--ignore-scripts', '--dry-run=false', '--json', '--registry=https://registry.npmjs.org/',
    '--pack-destination', directory, '--cache', join(directory, 'cache'),
    ...targets.map(([, name]) => `${name}@latest`),
  ], { cwd: directory, encoding: 'utf8', timeout: 60000 })) as PackedPlugin[]

  const entries = targets.map(([atlas, name]) => {
    const pack = packages.find(item => item.name === name)
    if (!pack || typeof pack.filename !== 'string' || basename(pack.filename) !== pack.filename || !pack.filename.endsWith('.tgz')) {
      throw new Error(`No npm archive for ${name}`)
    }
    const localNewer = readNewerSiblingIcon(name, pack.version)
    if (localNewer !== undefined) {
      const url = `data:${localNewer.mime};base64,${localNewer.bytes.toString('base64')}`
      console.log(`${name}@${localNewer.version} (local): ${localNewer.path} (${localNewer.bytes.length} bytes)`)
      const source = JSON.stringify(`${name}@${localNewer.version}/${localNewer.path}`)
      return `  // ${source}\n  ${atlas}: ${JSON.stringify(url)},`
    }
    const archive = join(directory, pack.filename)
    const readMember = (path: string, maxBuffer: number) => execFileSync('tar', ['-xOf', archive, `package/${path}`], {
      maxBuffer, timeout: 10000,
    })
    const manifest = JSON.parse(readMember('package.json', MAX_ICON_BYTES).toString('utf8')) as {
      name: string, version: string, icon?: unknown, exports?: Record<string, unknown>
    }
    if (manifest.name !== name || manifest.version !== pack.version) throw new Error(`Unexpected manifest for ${name}`)
    const resource = manifest.icon ?? manifest.exports?.['./icon']
    const path = typeof resource === 'string' ? posix.normalize(resource) : ''
    const mime = MIME_TYPES.get(extname(path).toLowerCase())
    const file = pack.files.find(item => item.path === path)
    if (posix.isAbsolute(path) || path.startsWith('../') || mime === undefined || !file || file.size > MAX_ICON_BYTES) {
      throw new Error(`No supported icon in ${name}@${pack.version}`)
    }
    const bytes = readMember(path, MAX_ICON_BYTES)
    if (!bytes.length || bytes.length !== file.size) throw new Error(`Incomplete icon in ${name}@${pack.version}`)
    const url = `data:${mime};base64,${bytes.toString('base64')}`
    console.log(`${name}@${pack.version}: ${path} (${bytes.length} bytes)`)
    const source = JSON.stringify(`${name}@${pack.version}/${path}`)
    return `  // ${source}\n  ${atlas}: ${JSON.stringify(url)},`
  })

  await writeFile(new URL('../src/client/published-icons.ts', import.meta.url), [
    '// Generated by scripts/sync-atlas-icons.mjs from the icons in published npm packages.',
    "import type { Atlas } from '../lib/atlas.js'",
    '',
    'export const ATLAS_ICONS = {',
    ...entries,
    '} satisfies Record<Atlas, string>',
    '',
  ].join('\n'))
} finally {
  await rm(directory, { recursive: true, force: true })
}
