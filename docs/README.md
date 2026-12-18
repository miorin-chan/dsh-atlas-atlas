# 模块模块化改良计划开发与验证

- [产品设计](../DESIGN.md)：总管理卡的问题、目标体验、安全边界与成功标准。
- [使用说明](../README.zh.md) · [English README](../README.md)：管理卡的安装与九个开关。
- 命名、行为、构建与实测记录见下文各节。

## 命名与本地化

中文管理器的正式名称为「模块模块化改良计划」。
开头重复的「模块」是有意设计的叠词，维护中文文案时保留完整名称。
英文正式名称为「Atlas Modular Improvement Plan」。
页签使用短名「模块」（英文 `Modules`），面板标题使用当前语言的 `meta.title`。
每个开关在对应语言下都与成员包的 `meta.title` 一致。

## 行为

管理卡通过 `plugins.tab` 注册「模块」页签（`id: dsh-atlas-atlas`，`order: -900`），不改写默认选择。
管理卡自带[页签排序适配](../src/client/tab-order.tsx)，与搜索、开发插件共用 `shell.overlay` 的一个位置。
只启用管理卡时，「模块」仍排在「已安装」之前。
页签和 `plugins.bundle.config` 的 `page` 视图共用管理面板及其清单、操作进度和订阅。
[通用页签组件](../src/client/plugin-tab.tsx)负责注册页签和渲染纯文字标题。
管理卡自身的详情入口保留在「已安装」。

管理卡本身不依赖第三方运行时 npm 包（仅随附内部伴随子插件 `@miorin/dsh-atlas-profile` 挂载原生设置页签，
可在组件行单独停用）。
面板按工作区、会话、列表、脉络、外观、插件、移动端、运行时、语音的顺序渲染九个开关。
只读 Host 路由 `GET /api/dsh-atlas-aggregates` 使用浏览器会话鉴权，
从已安装 profile 包的 `package.json` 读取 `dsh.aggregate` 声明以发现包括未启用聚合包在内的第三方聚合包。
管理卡从 `pluginManager.listBundles` 获取当前 profile 的整包状态，
并在收到 `plugin-manager/changed` 或连接恢复后同步刷新。
对已启用且暴露了 `dsh-aggregate.config:<bundleName>` Slot Factory 的聚合包（包含官方九个与自动发现的聚合包），
管理卡订阅 `plugins.bundle.config` 与成员子槽变更，
在唯一列表内直接将可配置成员的标题（及图标）作为展开/折叠开关（默认收起）：
点击标题后就在该行下方缩进并带竖向引导线原位展开全部活跃成员设置（内部各子插件同样以子标题控制折叠/展开）。
已安装聚合包标题右侧的跳转按钮在「模块」页签调用 `openPackage`，在总管理卡详情页沿用 `ctx.pluginNavigation.openBundle`。

开启尚未安装的成员包时，管理卡先通过 `GET /api/dsh-atlas-alignment?atlas=<key>` 查询与当前 DSH 版本兼容的精确版本，
再调用 DSH 的 `installBundle` 从配置的 registry 安装并保存精确版本；若注册表明确无兼容版本（例如仅存在已弃用旧版），
路由返回 `409` `no-compatible-version`，客户端直接报错提示且不调用 `installBundle`。
安装后先读取目标 bundle，检查行 ID 是否已由其他启用的 bundle 定义，再保存启用状态。
若启用在保存选择后失败，管理卡尝试恢复停用状态并报告结果。
开启和关闭已安装成员时直接调用 `setBundleEnabled`，完整保留已有安装来源（包括本地链接或 overlay）与逐项设置。

成员已安装、已停用且可卸载时，成员开关旁显示红色垃圾桶。
确认时重新检查成员状态，再调用 DSH 的 `removeBundle` 从当前 profile 移除成员，保留本地目录文件。

总管理卡在列表顶部展示当前运行的 DSH 版本（由只读 `GET /api/dsh-atlas-aggregates` 从 `profileContext.installAnchor`
一并读取，打开页面本身不发外网请求）并提供显式「检查版本对齐」按钮。
仅当用户点击检查时，客户端调用浏览器鉴权的 `GET /api/dsh-atlas-alignment`，按 `pluginManager.registries()` 配置的
注册表查询已从注册表安装的官方九个聚合包与本总管理卡自身的目标兼容版本（优先命中 `dsh-<版本线>` dist-tag，
否则按 `engines.dsh` 区间取最高兼容版本；跳过未安装、本地 `link:`/`file:` 与非注册表来源包）。
存在变更时弹出原生 `Modal` 列出目标 DSH 版本、全部升级/回退项及跳过项，
仅在用户确认后按「先九个主题包、最后总管理卡自身」顺序执行：升级调用 DSH 原生 `updateBundle`；
主题包降级调用 `removeBundle` + `installBundle`（保留原启停状态并在失败时尽量恢复原版本），
总管理卡自身的降级显式标为需手动处理以免中途卸载控制面。

本地源码切换、聚合包 overlay 组装以及逐个子插件的 npm/本地切换能力已拆出到独立开发者插件
[开发模块化改良计划](../../dsh-atlas-dev/docs/README.md)（`@miorin/dsh-atlas-dev`），使本管理器保持零运行时依赖，
同时让 `@miorin/dsh-atlas-dev` 能够直接切换 `@miorin/dsh-atlas-atlas` 自身的安装来源。
总管理卡在成员包列表标题行的右端尝试渲染 `dsh-atlas-dev.manager-shortcut` Factory。
开发插件启用时注册该 Factory，未注册时此处不渲染内容。
「模块」页签将 `openPackage` 传给该入口，使用户从开发插件详情返回「模块」。
总管理卡详情页保留原有跳转方式。

## 搜索子插件

[搜索逻辑](../src/lib/search.ts)使用当前清单里的多语言标题、功能说明、模块名与行 ID。
与独立搜索页共用[功能别称和原文定位](../src/lib/search-match.ts)、[匹配说明](../src/client/search-evidence.tsx)、
[成员状态判断](../src/lib/search-state.ts)及[筛选按钮](../src/client/search-filters.tsx)。
这些源码由工作区 TypeScript 基座同步，两个插件均可独立构建。
空格分隔的词可以分别匹配包名与同一子插件的不同字段。
中文短语也可匹配说明中分开的词，如「文件预览」。
搜索在客户端完成，不向注册表发送查询。

已安装的包按当前版本的成员列表检索。
未安装的官方包从[离线目录](../src/client/member-catalog.ts)提供只读预览。
在完整工作区内运行 `npm run sync:atlas-search`，
即可根据同级官方包的 `dsh.aggregate.plugins` 与子插件的 `locale/*.json` 刷新目录。
普通构建直接使用仓库内的目录，支持单独检出管理卡。

[面板搜索](../src/client/member-search.tsx)复用聚合包的开关和设置，按 `data-dsh-aggregate-row` 在当前面板内筛选成员行。
[匹配标记](../src/client/match-highlights.tsx)在包名和预览中使用 `mark`，
在聚合包提供的行内使用 CSS Custom Highlight API。
高亮按原文位置绘制，保留原组件的事件和焦点。每个包只清理自己注册的范围和匹配说明。
在当前语言看不到完整命中词时，行内注明别称、译文或标识。
译文附带语言和匹配字段。

「已启用」与「已停用」通过 `pluginManager.listPlugins()` 的 `entryId` 对应到成员行，按成员开关的 `enabled` 值筛选。
已安装且整包停用时，成员一律归入「已停用」，保留逐项设置。
「未安装」使用尚未安装的官方包目录。只有筛选启停状态时才额外读取开关，输入关键词不触发请求。
插件管理事件刷新清单后重新读取，忽略过期响应。
未授权或缺少条目时隐藏无法判断的成员并提示。读取失败可重试，仍能搜索全部成员和未安装的包。
成员包因状态变化离开结果时，筛选栏下方保留操作进度、冲突和重启等提示。

## 成员图标

开关行显示各成员包的图标。日常构建和页面直接使用随插件保存的图标，成员尚未安装时也有图标。
[图标清单](../src/client/published-icons.ts)记录包名、版本和资源路径。
`npm pack` 在打包前执行 `npm run sync:atlas-icons`，从全部成员包的 `latest` 版本读取图标再构建客户端。

## 本地安装与开发检查

```sh
pnpm install --frozen-lockfile
npm test
npm run check
```

测试直接导入从 `src/lib/` 编译的 `lib/*.js` 产物，Git 忽略这些产物。
从工作区根目录运行 `node tools/new-dsh-plugin/cli.mts --check plugins/dsh-atlas-atlas`。
跨插件页签回归运行 `node tools/dsh-web-drive/verify-plugin-tabs.mts`，所需插件见工作区的 Web 驱动说明。
开关适配的官方代码版本和许可见[第三方声明](../THIRD-PARTY-NOTICES.md)。

## 一次性 profile 实测（0.1.0）

2026-11-23，使用 DSH `0.2.2-rc.5` 与 Chrome 驱动。
在一次性 `DSH_HOME` 安装管理插件的打包产物，模型引导使用回环夹具。

- 初始未安装项逐一开启后，profile 记录从 npm 安装的 `0.1.0` 及对应的 bundle 选择；
  关闭和重开时其余项与 lockfile 保持一致。
- 将 registry 指向返回 404 的回环夹具时，开关显示 npm 安装失败与重试提示；恢复 npm 后可用同一开关完成安装。
- 关闭或恢复整包均保留子插件开关设置；管理卡整体停用时控制入口全部卸载。

## 一次性 profile 实测（单一列表与行内子标题折叠设置）

2026-11-25，使用 DSH `0.2.2-rc.5` 与 `tools/dsh-web-drive` 在一次性 `web` profile 加载 `dsh-atlas-atlas`、
`dsh-atlas-list` 与 `dsh-atlas-workspace`。

- 管理卡仅保留单一成员包列表，点击 List Atlas 标题在行内下方缩进展开子插件设置，
  点击跳转按钮打开 `@miorin/dsh-atlas-list` 详情页；全程无控制台错误、未捕获异常或日志报错。

## 子插件搜索实测

2026-12-18，使用 DSH `0.3.0-rc.4` 和工作区 Web 驱动，在一次性配置中启用总管理卡、会话、列表与工作区三个主题包。
在浅色和深色界面分别验证「模块」页签与总管理卡详情页，检查桌面宽度及 390、320 像素触屏宽度。

- 「自动置顶」「撤回消息」「会话 Markdown」各显示一个匹配成员。
  搜索「未发送 铅笔」后可以切换并恢复「会话草稿」。
- 搜索「iOS 顶部」时，未安装的移动端包显示 `1/2` 和只读预览。
  搜索完整包名时，摘要明确说明仅匹配到成员包。
- 清空按钮保留搜索焦点。按 Esc 清除关键词时仍保留筛选状态，选中「全部」且搜索框为空时恢复之前展开的成员包。
  测试期间没有横向溢出、控制台报错或未捕获异常。
- 「会话」同时高亮三个异步加载的聚合包内的匹配词。
  「Unsaid」显示英语名称，「DRAFT」显示对应的名称或功能说明。
- 在启停筛选下实测切换、恢复「会话草稿」和整个会话包。
  成员按新状态移入或移出列表，保留关键词。
  在此测试配置中，三个包的 19 个已安装成员和其余五个包的 21 个未安装成员均可按状态找到。
