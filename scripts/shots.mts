import { addSiblingPlugin, clickControl, openPackage, q, revealTarget, type Pilot } from '@miorin/dsh-plugin-shots'

const manager = q('[data-atlas-manager]')
const workspaceAtlas = '@miorin/dsh-atlas-workspace'
const toggle = q(`[data-atlas-settings-toggle="${workspaceAtlas}"]`)
const canonicalOrder = ['workspace', 'session', 'list', 'continuity', 'visual', 'plugin', 'mobile', 'runtime', 'voice']
const seededBundles = [
  'dsh-atlas-workspace', 'dsh-atlas-session', 'dsh-atlas-list', 'dsh-atlas-continuity',
  'dsh-atlas-visual', 'dsh-atlas-plugin', 'dsh-atlas-mobile', 'dsh-atlas-runtime', 'dsh-atlas-voice',
] as const
const titles = {
  zh: {
    workspace: '工作区模块化改良计划',
    session: '会话模块化改良计划',
    list: '列表模块化改良计划',
    continuity: '脉络模块化改良计划',
    visual: '外观模块化改良计划',
    plugin: '插件模块化改良计划',
    mobile: '移动端模块化改良计划',
    runtime: '运行时模块化改良计划',
    voice: '语音模块化改良计划',
  },
  en: {
    workspace: 'Workspace Modular Improvement Plan',
    session: 'Session Modular Improvement Plan',
    list: 'List Modular Improvement Plan',
    continuity: 'Continuity Modular Improvement Plan',
    visual: 'Visual Modular Improvement Plan',
    plugin: 'Plugin Modular Improvement Plan',
    mobile: 'Mobile Modular Improvement Plan',
    runtime: 'Runtime Modular Improvement Plan',
    voice: 'Voice Modular Improvement Plan',
  },
} as const

const pilot: Pilot = {
  locales: ['zh', 'en'],
  viewport: { width: 1440, height: 1500, deviceScaleFactor: 2 },
  async seed(fixture) {
    for (const bundle of seededBundles) await addSiblingPlugin(fixture, bundle)
  },
  scenes: [{
    id: 'main',
    async capture(page, context) {
      // The evaluation override is reset by the initial navigation; re-apply the taller frame here.
      // Keep DPR 1 because capture scales the clip by the pilot's deviceScaleFactor.
      await page.session.send('Emulation.setDeviceMetricsOverride', {
        width: 1440, height: 1500, deviceScaleFactor: 1, mobile: false,
      })
      await openPackage(page, '@miorin/dsh-atlas-atlas', context.locale)
      await page.waitFor(`(${toggle})?.getAttribute('aria-expanded') === 'false'`)
      await clickControl(page, toggle, 'Workspace Atlas member disclosure')
      const witness = await page.waitFor(`(() => {
        const panel = (${manager});
        const disclosure = (${toggle});
        const members = panel?.querySelector('[data-atlas-settings-body="${workspaceAtlas}"]');
        const rows = [...(panel?.querySelectorAll('[data-atlas]') ?? [])].map(row => {
          const text = row.querySelector('.dsh-atlas-manager-label').innerText.trim();
          return {
            id: row.dataset.atlas,
            title: text.replace(/\\s*\\n?\\s*\\d+$/u, ''),
            count: text.match(/\\d+$/u)?.[0] ?? '',
            status: row.querySelector('[data-atlas-status]').dataset.atlasStatus,
            checked: row.querySelector('[role="switch"]').getAttribute('aria-checked'),
          };
        });
        const memberSwitches = [...(members?.querySelectorAll('[role="switch"]') ?? [])].map(control => ({
          label: control.getAttribute('aria-label'), checked: control.getAttribute('aria-checked'),
        }));
        const order = rows.map(row => row.id);
        const expected = ${JSON.stringify(canonicalOrder)};
        const expectedTitles = ${JSON.stringify(titles[context.locale])};
        if (disclosure?.getAttribute('aria-expanded') !== 'true'
          || order.length !== expected.length || order.some((id, index) => id !== expected[index])
          || rows.some(row => row.title !== expectedTitles[row.id])
          || rows.some(row => row.checked !== 'true')
          || rows.find(row => row.id === 'session')?.count !== '13'
          || memberSwitches.length !== 6
          || memberSwitches.filter(member => member.checked === 'true').length !== 5
          || memberSwitches.at(-1)?.checked !== 'false') return false;
        return { heading: panel.querySelector('h4').innerText, rows, members: memberSwitches,
          memberText: members.innerText.trim(), expanded: disclosure.getAttribute('aria-expanded') };
      })()`)
      await revealTarget(page, manager)
      return { finder: manager, padding: 18, isolate: true, witness }
    },
  }],
}
export default pilot
