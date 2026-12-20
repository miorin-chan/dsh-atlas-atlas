import { readFile, writeFile } from 'node:fs/promises'
const { catalog } = await import(new URL('../src/lib/requests.ts', import.meta.url).href) as { catalog: Record<string, string> }
const icons = await Promise.all(Object.entries(catalog).map(async ([leaf, id]) => {
  const svg = await readFile(new URL(`../../${id}/icon.svg`, import.meta.url))
  if (svg.byteLength > 256 * 1024) throw new Error(`Oversized icon: ${id}`)
  return [leaf, `data:image/svg+xml;base64,${svg.toString('base64')}`]
}))
await writeFile(new URL('../src/client/published-icons.ts', import.meta.url), [
  "import type { Leaf } from '../lib/requests.js'",
  '',
  '// Offline icons from the corresponding independent plugin checkouts.',
  `export const icons: Record<Leaf, string> = ${JSON.stringify(Object.fromEntries(icons), null, 2)}`,
  '',
].join('\n'))
