import { randomUUID } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Store } from './controller.js'

// Development builds saved requests for the local reload plugin before Plugin search replaced it.
// Drop them so one leftover record cannot lock every other member. Remove this in the release after 0.2.12.
const RETIRED = 'reload'

export function profileStore(profileDir: string): Store {
  const file = join(profileDir, 'atlas-requests.json')
  return {
    read() {
      let text: string
      try { text = readFileSync(file, 'utf8') } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { leaves: {}, batches: [] }
        throw error
      }
      let data
      try { data = JSON.parse(text) } catch { throw new Error('unverified') }
      if (data?.version !== 1) throw new Error('unverified')
      const { leaves, batches = [] } = data
      if (!leaves?.[RETIRED]) return { leaves, batches }
      delete leaves[RETIRED]
      return { leaves, batches: Array.isArray(batches)
        ? batches.filter(batch => !batch?.steps?.some?.((step: { leaf?: unknown } | null) => step?.leaf === RETIRED)) : batches }
    },
    save({ leaves, batches }) {
      const temp = `${file}.${randomUUID()}.tmp`
      writeFileSync(temp, JSON.stringify({ version: 1, leaves, batches }), { mode: 0o600, flag: 'wx', flush: true })
      renameSync(temp, file)
    },
  }
}
