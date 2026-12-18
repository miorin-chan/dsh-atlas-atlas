import type { BundleInfo } from '@deepseek-ai/dsh-api-remotes/client'

type BundleRow = BundleInfo['rows'][number]
export type SearchMember = Pick<BundleRow, 'moduleName' | 'meta'> & { readonly rowId?: string }

// Alternate ways to describe an action when the plugin has a figurative title or uses a different term.
const featureTerms = new Map<string, string>([
  ['@miorin/dsh-workspace-switcher', '搜索会话 切换项目 查找对话 最近会话 搜索旧标题 Mod+K Mod+Shift+K Ctrl+Tab'],
  ['@miorin/dsh-preview-file-navigation', '文件管理器 文件树 打开文件 查找文件 file explorer'],
  ['@miorin/dsh-workspace-title-badge', '工作区徽标 工作区标记 标题栏 项目名'],
  ['@miorin/dsh-workspace-default-preset', '默认模式 默认智能体'],
  ['@miorin/dsh-next-actions', '后续操作 推荐问题 快捷回复 follow-up'],
  ['@miorin/dsh-session-caesura', '私人笔记 会话备注 结束语 总结 closing notes'],
  ['@miorin/dsh-preset-switch', '切换预设 切换智能体 agent preset'],
  ['@miorin/dsh-session-sounds', '提示音 通知音 响铃 音效 完成通知 审批通知 notification chime'],
  ['@miorin/dsh-session-title-history', '旧标题 恢复标题 改名 重命名 rename restore'],
  ['@miorin/dsh-session-rewind', '撤回消息 撤销 回滚 对话 重发 重新编辑 undo rollback unsend'],
  ['@miorin/dsh-message-translate', '译文 翻译对话 翻译回复 translate chat'],
  ['@miorin/dsh-composer-queue-indicator', '消息队列 排队提示 排队图标'],
  ['@miorin/dsh-auto-pin-session', '自动置顶 新建会话 新对话 auto pin new chat'],
  ['@miorin/dsh-session-list-toggle', '列表筛选 折叠 未读消息 待办'],
  ['@miorin/dsh-session-draft', '草稿标记 未发消息'],
  ['@miorin/dsh-session-workspace-label', '会话列表 工作区名称 时间戳'],
  ['@miorin/dsh-watched-sessions', '收藏会话 固定会话 关注会话 favorites bookmarks'],
  ['@miorin/dsh-background-jobs-sidebar', '后台进程 后台命令 background tasks'],
  ['@miorin/dsh-collapsed-sidebar-status', '折叠侧栏 收起侧栏 数量 角标'],
  ['@miorin/dsh-repo-atelier', '版本控制 版本管理 代码仓库 查看改动 分支管理 VCS jj'],
  ['@miorin/dsh-sideby-note', '便签 便利贴 笔记 备忘录 随手记 sticky notes memo'],
  ['@miorin/dsh-resonance', '共读 文档批注 论文阅读 annotation'],
  ['@miorin/dsh-claudelike-ui', '主题 配色 字体 换肤 theme'],
  ['@miorin/dsh-sidebar-brand', '标志 图标 logo'],
  ['@miorin/dsh-aggressive-sidebar', '放大右侧栏 最大化 全屏'],
  ['@miorin/dsh-subtle-sidebar', '折叠侧栏 隐藏左侧栏 自动收起'],
  ['@miorin/dsh-sidebar-shortcut-swap', '对调快捷键 互换快捷键 左右侧栏 swap hotkeys'],
  ['@miorin/dsh-peak-clock', '峰谷时间 优惠时段 降价 折扣 价格 pricing off-peak'],
  ['@miorin/dsh-hide-signed-in-card', '账户卡片 用户信息 隐藏账号'],
  ['@miorin/dsh-quiet-context-menu', '右键复制 禁用右键 弹出菜单'],
  ['@miorin/dsh-plugin-panel-toggle', '打开插件页 插件热键 Ctrl+Shift+, Cmd+Shift+,'],
  ['@miorin/dsh-plugin-entry', '默认页签 默认标签页 插件首页 default tab'],
  ['@miorin/dsh-plugin-tab-order', '拖拽 页签顺序 标签页排序 reorder tabs'],
  ['@miorin/dsh-plugin-search', '查找子插件 搜索插件 筛选插件 插件检索'],
  ['@miorin/dsh-local-plugin-reload', '重新加载 本地链接 重装插件 reinstall'],
  ['@miorin/dsh-plugin-security-audit', '安全检查 更新风险 security review'],
  ['@miorin/dsh-swipe-back', '右滑返回 返回手势'],
  ['@miorin/dsh-ios-top-clearance', '刘海 状态栏 安全区 safe area'],
  ['@miorin/dsh-byo-service-hosts', '托管服务 终端 herdr wezterm tmux pm2'],
  ['@miorin/dsh-acp-agents', '外部智能体 子代理 外部代理 多轮会话'],
])

function values(text: string | Readonly<Record<string, string>> | undefined): string[] {
  return typeof text === 'string' ? [text] : Object.values(text ?? {})
}

function normalize(text: string): string {
  return text.normalize('NFKD').toLowerCase().replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC')
    .replace(/[\s_-]+/gu, '').replaceAll('侧边栏', '侧栏')
}

function bundleMembers(bundle: BundleInfo): BundleRow[] {
  return bundle.rows.filter(row => row.moduleName !== bundle.name && !row.moduleName.startsWith(`${bundle.name}/`))
}

export function indexBundle(
  name: string, titles: readonly string[], bundle?: BundleInfo, offline: readonly SearchMember[] = [],
) {
  const members = bundle?.installed || bundle?.rows.length ? bundleMembers(bundle) : offline
  return {
    name,
    title: normalize([name, ...titles, ...values(bundle?.meta?.title)].join('\0')),
    description: normalize([...values(bundle?.meta?.description), bundle?.description].join('\0')),
    members: members.map(row => ({
      row,
      text: normalize([
        row.moduleName, row.rowId, ...values(row.meta?.title), ...values(row.meta?.description),
        featureTerms.get(row.moduleName)?.replaceAll(' ', '\0'),
      ].join('\0')),
    })),
  }
}

// Chinese search phrases often join words separated in the description, e.g. 自动…置顶.
// Require each part to contain at least two characters and bound the work on pasted text.
function matches(text: string, term: string): boolean {
  if (text.includes(term)) return true
  if (!/^\p{Script=Han}{4,20}$/u.test(term)) return false
  const ends = new Set([0])
  for (const start of ends) {
    for (let end = start + 2; end <= term.length; end++) {
      if (!text.includes(term.slice(start, end))) break
      if (end === term.length) return true
      ends.add(end)
    }
  }
  return false
}

export function searchBundles(index: readonly ReturnType<typeof indexBundle>[], query: string) {
  const terms = query.trim().split(/\s+/u).map(normalize).filter(Boolean)
  if (!terms.length) return undefined
  const results = new Map<string, readonly SearchMember[]>()
  for (const group of index) {
    const memberTerms = terms.filter(term => !matches(group.title, term))
    // A bundle name can qualify a search. Never pool descriptions of unrelated siblings.
    const required = memberTerms.length ? memberTerms : terms
    const hits = group.members.filter(member => required.every(term => matches(member.text, term)))
    if (hits.length || !memberTerms.length || group.description.includes(memberTerms.join(''))) {
      results.set(group.name, hits.map(hit => hit.row))
    }
  }
  return results
}
