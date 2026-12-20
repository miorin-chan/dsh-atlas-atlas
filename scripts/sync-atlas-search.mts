import { readFile, writeFile } from 'node:fs/promises'
const { catalog } = await import(new URL('../src/lib/requests.ts', import.meta.url).href) as { catalog: Record<string, string> }
const languages = ['en', 'zh', 'ja', 'de', 'es', 'fr', 'pt', 'ru']
const entries = await Promise.all(Object.entries(catalog).map(async ([leaf, id]) => {
  const title: Record<string, string> = {}, description: Record<string, string> = {}
  for (const lang of languages) {
    const url = new URL(`../../${id}/locale/${lang}.json`, import.meta.url)
    const { meta } = JSON.parse(await readFile(url, 'utf8'))
    if (typeof meta.title !== 'string' || typeof meta.description !== 'string') throw new Error(`Invalid metadata: ${url}`)
    title[lang] = meta.title
    description[lang] = meta.description
  }
  return [leaf, { title, description }]
}))
await writeFile(new URL('../src/client/member-catalog.ts', import.meta.url), [
  "import type { Leaf } from '../lib/requests.js'",
  "import type { Language } from './labels.js'",
  '',
  '// Offline copy of each independent package’s locale metadata, including uninstalled members.',
  `export const MEMBER_CATALOG: Record<Leaf, Record<'title' | 'description', Record<Language, string>>> = ${JSON.stringify(Object.fromEntries(entries), null, 2)}`,
  '',
].join('\n'))
