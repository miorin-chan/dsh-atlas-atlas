import { openPackage, q, revealTarget, type Pilot } from '@miorin/dsh-plugin-shots'
import { topics } from '../src/lib/atlas.ts'

const manager = q('[data-atlas-manager]')
const pilot: Pilot = {
  locales: ['zh', 'en'],
  viewport: { width: 1440, height: 1500, deviceScaleFactor: 2 },
  scenes: [{
    id: 'main',
    async capture(page, context) {
      await openPackage(page, '@miorin/dsh-atlas-atlas', context.locale)
      const witness = await page.waitFor(`(() => {
        const panel = (${manager});
        const rows = [...(panel?.querySelectorAll('[data-leaf]') ?? [])];
        if (!rows.some(row => row.dataset.leaf === 'acp') || !rows.some(row => row.dataset.leaf === 'byo')) return false;
        const topics = ${JSON.stringify(topics)};
        if (!topics.every(id => panel.querySelector('[data-action="' + id + '-master"]'))) return false;
        return { topics, rows: rows.map(row => ({ leaf: row.dataset.leaf, state: row.dataset.actual, sources: row.querySelector('[data-sources]').innerText })) };
      })()`)
      await revealTarget(page, manager)
      return { finder: manager, padding: 18, isolate: true, witness }
    },
  }],
}
export default pilot
