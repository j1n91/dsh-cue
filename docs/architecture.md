# 架构说明

简体中文 · [English](architecture.en.md)

适用于 dsh-cue `0.3.1`。通知发送、点击唤起、宽限、撤回与行内配置在 macOS + DeepSeek Harness
`0.3.0-rc.1` 上完整实机验证，并在 `0.3.0-rc.4` 上复核了插件页、详情预览、行内配置与通知行为；
Host / Client 契约与 locale 解析按 `0.3.0-rc.4` 随附源码复核，相关接口在 rc.2 到 rc.4 之间没有变化。
`0.3.1` 起 `engines.dsh` 只设下界、不设上界，并按 `0.4.0-alpha.1` 随附源码复核了同一批契约：
`sessionProjections.register`、会话列表 `projectionValues`、`uiSession.sessionStatus` 快照、
`plugins.bundle.config` slot 与 `connection/reset` 均未变化；客户端 `inject` 改用 `:` 关联服务键，
因为 0.4 起 `normalizeServiceName` 只对旧的点号写法做静默兼容。

README 说明这个插件做什么、怎么用；本文记录**为什么这么设计**：真实安装环境下实测到的行为、这些实测倒逼出的架构决策，以及随之而来的取舍。写给之后要改动本插件的人，避免在不知情的情况下破坏已经手工验证过的行为。

## 边界

只做一件事：在会话需要你时提醒一次，不新增任何界面。下文所有决策都由此推导，包括刻意不做的东西：没有通知历史、没有未读角标、不覆盖声音与图标、不做按会话规则、不接外部推送。

## 术语

| 术语 | 本文含义 |
| --- | --- |
| 通知（Notification） | 通过渲染进程的 `Notification` 构造函数发出的一条系统通知。 |
| 待处理交互（Pending interaction） | 会话中正在等待用户响应的请求：授权、提问或方案评审。应用对每个会话最多暴露一条。 |
| 宽限窗口（Grace window） | 待处理交互发出通知前必须持续的等待时长，期间已被处理的请求绝不出现。 |
| 基线读数（Baseline reading） | 页面为某个会话首次读到的 cue 值；它只记录回合号，不触发通知。 |
| 在飞豁免（In-flight excusal） | 页面开始观察时已经在运行的回合，其唯一一次结束结果不通知。 |
| 回合关闭（closed） | 投影状态字段：`assistant/message` 将当前回合置为打开（`false`），`turn/end`（含 `stopped` / `aborted`）置为关闭（`true`）。 |

## 实测事实

以下都是实测观察，不是假设。每一条都直接排除了某种看似合理的替代方案。

| 实测事实 | 验证来源 | 倒逼出的约束 |
| --- | --- | --- |
| 发送第二条带有相同 `tag` 的通知，会把旧通知和新通知一起关掉。 | 本机实测；[dsh-notice 通道 ADR](https://github.com/ECHOUniverse/dsh-notice/blob/HEAD/docs/adr/0001-notification-channel.md) 也记录了相同现象。 | 绝不传 `tag`。按会话持有一个通知对象，先 `close()` 再构造下一条。 |
| 对已发出的通知调用 `close()`，约 1 ms 内会触发 `onclose`。 | 本机实测。 | 先关再发是安全的；Map 记录可以同步释放。 |
| 后台窗口的 `visibilityState` 仍为 `'visible'`。 | 本机实测。 | 聚焦静默不能用 `visibilityState`，必须用 `document.hasFocus()`。 |
| macOS 会把通知归属到发送它的应用 bundle；在用户完成授权前发出的通知会被静默丢弃，同时 `Notification.permission` 仍显示 `granted`。 | [dsh-notice 通道 ADR](https://github.com/ECHOUniverse/dsh-notice/blob/HEAD/docs/adr/0001-notification-channel.md) 中的 `usernoted` 日志。 | 首次授权前的第一条提醒可能丢失。这是如实记录的系统限制，而非需要掩盖的 bug。 |
| 授权与提问的 waterfall 会先被官方 UI 认领，后加载的第三方插件收不到。 | [dsh-notice 待处理交互 ADR](https://github.com/ECHOUniverse/dsh-notice/blob/HEAD/docs/adr/0003-pending-interactions-over-waterfall.md)。 | 不注册 waterfall 监听，改为订阅官方 UI 发布的 `uiSession.sessionStatus`。 |
| `sessionStatus` 暴露 `running` 以及单条 `pendingInteraction`（`kind` 为 `approval`、`question` 或 `plan-review`；方案评审本质是 intent 为 `plan-review` 的提问）。 | 核对 `0.3.0-rc.4` 随附的 `dsh-client-ui-session-status`、`dsh-client-ui-user-questions` 与 `dsh-plan-mode` 源码。 | 6 种通知场景归口到 2 个数据源，而不是 6 个监听器。 |
| Host 全局 Session 控制流会把所有 client-visible 投影（包括声明 `summary: false` 的）交给客户端，并保存在会话列表快照的 `projectionValues` 中。 | 核对 `0.3.0-rc.4` 随附的 `dsh-api-session-controller`、`dsh-session-projection` 源码与 README。 | 客户端可以直接从 `sessions.list` 读取 `dshCue`，不必持有单个会话引用或订阅其 face。 |
| 语言包按回退链查找：`zh-CN` → `zh-CN.json`（含大写地区变体）→ `zh.json` → `en.json`。 | 核对 `dsh-plugin-detail` 源码。 | 一份 `locale/zh.json` 即可覆盖所有中文地区标识。 |
| 当前版本不读取 `dsh.compatibility`，仅由 `engines.dsh` 做版本门槛校验。 | 核对 `dsh-app-boot` 的 `evaluatePluginCompatibility`。 | 不附带兼容性映射表，避免留下死元数据。 |
| `dsh.bundle.platforms` 会在其他宿主平台上直接报 `unsupported-platform` 并拒绝安装。 | 核对 `dsh-plugin-manager` 源码。 | 写死 `darwin` 会一刀切拦住未测平台；改为在文档中明确仅 macOS 实测。 |
| 若 `dsh.client.inject` 列出了宿主无法提供的包，客户端入口会永久挂起。 | [dsh-notify-me 兼容性说明](https://github.com/chromoany/dsh-notify-me/blob/HEAD/docs/compatibility.en.md)。 | 完全不声明 `dsh.client.inject`。 |

## 架构决策

### D1 — 通知在渲染进程发出

**背景。** 在 macOS 上，通知归属于发送它的应用 bundle，这种归属关系无法跨越 `exec`/`spawn` 传递。Host 运行在 Node 子进程中，触达不到 Electron 主进程；只有渲染进程的 `Notification` 构造函数同时具备应用身份、点击回调与窗口聚焦状态。

**决策。** Host 负责计算内容，Client 负责派发通知。Host 的投影声明 `summary: false`，会话列表摘要不会携带它；但 Host 全局 Session 控制流仍会把所有 client-visible 投影交给客户端，Client 从会话列表快照读取 cue。传输值只包含算好的 `{ turn, notify, kind, closed, body }`，Client 不对回合本身做任何业务判定。

**代价。** 窗口关闭后无法收到通知。这是可接受的取舍，已在 README 中写明。

### D2 — 一会话一条，绝不用 `tag`

**背景。** 用 `tag` 替换旧通知看似顺理成章，但恰恰在 macOS Electron 下会触发双杀（新旧两条同时消失）。

**决策。** 用 `Map<sessionId, { notification, kind }>` 为每个会话最多保存一个存活通知对象。发新通知前先关闭旧通知再新建；在 `onclose`、点击回调及精准撤回时移除 Map 条目。

**代价。** 不堆叠、无幽灵条目。只要维护好这一个 Map，通知对象就不会泄漏。

### D3 — 外观与声音交还给 macOS

**背景。** 设置 `silent` 或 `icon` 会覆盖用户在系统设置里选好的偏好，而且自定义图标永远无法对齐应用自身的系统归属样式。

**决策。** 构造通知时只传标题，且仅当正文非空时才传 `body`；无正文通知只传单参数，避免把空 `body` 传给系统。

**代价。** 插件无法承诺特定提示音或横幅样式，README 已如实说明。

### D4 — 用 `document.hasFocus()` 判定静默

**背景。** 窗口切到后台时 `visibilityState` 依然是 `'visible'`。

**决策。** 派发前检查配置是否开启聚焦静默，并直接读取 `document.hasFocus()`。

**代价。** 只有一个在决策瞬间读取的谓词，运行中修改开关会立刻对下一条通知生效。

### D5 — 观察待处理请求，而不是去抢占

**背景。** 承载授权与提问的 waterfall 会先被官方 UI 认领，后注册的第三方监听永远不会被调用。

**决策。** 订阅官方 UI 认领后发布的 `uiSession.sessionStatus`。按交互 `key` 启动宽限计时器；到期时重新读取实时快照；`key` 消失时立即撤回对应通知。

**代价。** 刷新页面不丢失状态，也不受 bundle 加载顺序影响。单会话并发多个请求时，受限于应用对外只暴露一条，因此每次只提醒一条。

### D6 — 文本只在 Host 侧算一次

**背景。** Client 不应该去折叠会话日志事件，同一条回复的通知正文应当在任意展示端保持一致。

**决策。** 状态折叠与纯文本管线作为纯函数放在 `lib/` 中。折叠时就把回复清洗、截断成通知摘要（不超过 181 个 code point），失败消息也同样处理，投影状态里不再保存整条回复；Host 将状态转为传输值，Client 仅拼接标签并展示。Markdown 清洗会剥离代码块（包括因输出达上限而被截断的未闭合围栏）、标题、标签与链接地址，折叠空白；超过 180 个 Unicode 字符时，在后半段按句末、分句、空格的优先级选择边界（同一级取最近一处）截断并补一个 `…`。`__` 粗体只在非词内边界剥离，保留 `snake__case__name` 这类标识符。投影状态与 wire 值都带 `closed` 字段；v0.1.5 新增该字段后 `stateVersion` 由 2 升到 3，旧 checkpoint 会失效并重新折叠。改变状态字段或折叠语义时继续提升 `stateVersion`。

**代价。** 同一回复永远产出同一摘要，且核心逻辑不依赖宿主即可用纯 Node 单测覆盖。

### D7 — 零构建、单文件客户端

**背景。** Client 侧必须是包裹在 `window.__ModuleLoader__.load` 中的浏览器经典脚本，而生成该包装层的打包预设属于 Harness 内部 monorepo，并未对第三方发布。

**决策。** 手写 loader 包装层，用 `React.createElement` 并从浏览器模块表获取 React，不引入打包器、TypeScript 或 `node_modules`。Host 侧纯逻辑因为是 ESM 可以拆进 `lib/`，Client 因为 loader 工厂无法 import 同级文件而保持单文件。

**代价。** 零构建步骤、无依赖升级负担；若将来 loader 契约变化，需要手工修改包装层。

### D8 — 四项实时配置

**背景。** 每个配置项都在决策瞬间读取，确保用户在插件行内修改后立即生效。

**决策。** `Config` 声明 4 个 `volatile` 字段。Client 拿到与 Host 相同的实时引用按需读取；行内表单直接调用行级 mutation API 写入，不另存副本。前台静默、子代理与摘要开关在各自派发/读取时取值；`graceMs` 在待处理交互首次被观察到并布防宽限计时器时读取，因此修改只影响之后布防的请求，已经进入宽限窗的请求沿用开始等待时的时长。

即时写入不传固定 revision：`ConfigForm` 会按最新的已排队或已镜像 revision 链式衔接连续写入，避免快速连点因过期 revision 被拒。子代理开关同时作用于回合结果和待处理交互；回合结果由 Host 过滤，交互由 Client 按会话行的 `origin` 过滤。
行内表单的「发送测试通知」入口与非 macOS 验证提示见 D12。

**代价。** 改动作用于下一次读取或布防；若宿主清空某字段，会回退到文档默认值而非 `undefined`。

### D9 — 从会话列表读取 cue，不持有会话引用

**背景。** 早期做法是在会话运行期间持有实时引用并订阅它的投影 face，停止后再用一段短暂等待窗口接收最后一条帧。这需要客户端维护引用生命周期，并把漏报风险押在一个时间窗口上。

**决策。** 依赖 Host 全局 Session 控制流：它的 baseline 和每次 `sessionProjections.onEventChanged` 帧都包含全部 client-visible 投影，客户端 manager 把它们写入会话列表的 `projectionValues` / `projectionsBySession`。本插件只订阅 `sessions.list`，扫描每行的 `projectionValues.dshCue`；不持有会话引用、不订阅 face，也没有额外等待计时器。首次读到的 cue 只建立基线；之后只在 `turn > handled` 且 `closed: true` 的回合上推进 `handled`，并在首个这样的回合消费一次 `preexisting` 豁免。这样被中止（`stopped`）的在飞回合也会消费豁免，不会静默吞掉同一运行区间里紧随其后的下一回合。运行状态仍来自 `uiSession.sessionStatus`，只用于标记豁免。

`connection/reset` 表示新的连接代际与投影重放：保留 `handled` 防止历史终态被重播二次通知；也保留 `running` 与 `preexisting`，因为它们记录的是本页已经观察到的在飞回合，而不是连接本身。重置时清空 `running` 会让紧随其后的 `reconcile` 把断线前已在运行的回合重新标成 `preexisting`，从而误吞其结束通知，所以只对当前状态快照重新 `reconcile` 并重新扫描列表。重连首帧的 `reconcile()` 清理循环会删除已从状态快照消失的会话对应的 `running` / `handled` / `preexisting`、宽限计时器与通知，断线期间结束或被移除的会话不会留下僵尸状态。

**投影缺失自检。** 触发条件、延迟复查与自愈机制见 D12。

**代价。** 依赖控制流中非摘要投影的保存行为；如果 Harness 改动这条路径，需要按断点表重新核对。换来的是不持有会话引用、不依赖时间窗口猜测，晚于 `running: false` 到达的 cue 帧仍然会被处理。

### D10 — 文案留在各自渲染域内

**背景。** 文案分布在三处：Client 里的通知标签、Client 里的表单文案，以及 `locale/*.json` 里的商店元数据。

**决策。** 运行时文案放在 Client 的两张表里（loader 工厂读不到 locale JSON）；商店元数据放在 `locale/*.json`（插件管理器不激活插件即可读取）。界面语言统一从 locale 快照推导（`zh`、`zh-CN`、`zh-Hans` 均解析为中文）。

**代价。** 改措辞需要改对应的渲染处，但为二十余条短文案引入共享词库并不划算。

### D11 — 两个 Schema 包保留为可选 Peer

**背景。** `index.js` 导入 `@deepseek-ai/schemastery` 和 `zod` 来声明 `Config` 与投影 Schema。DSH Host 在运行时直接提供这两者，因此本包既不打包它们也没有 `node_modules`。npm 7+ 会默认自动安装非 optional 的 peerDependencies，把第二份副本装进插件目录，从而引发双实例冲突或解析失败。

**决策。** 在 `peerDependencies` 中保留版本范围以明确契约，同时在 `peerDependenciesMeta` 中标记 `optional: true`，避免 npm 自动安装；模块解析交由 Host 负责。

**代价。** 裸 Node 进程无法直接 `import('./index.js')`。`test/index.test.js` 通过 `node:module` 的 loader hook 用可链式调用的桩替换这两个包，从而在零安装前提下完整覆盖 `index.js` 的真实加载与注册流程。

### D12 — 投影缺失自检与测试通知

**背景。** 宿主投影契约若发生变化，Client 会静默收不到 cue；用户也很难区分系统权限问题与 Host 投影通路问题。

**决策。** 只在观察到 `running: true -> false` 后对应会话行仍无 `projectionValues.dshCue` 时，延迟 500 ms 复查快照，避免冷启动、空会话与晚到首帧误报；确认缺失后一次性写入控制台警告，并共享给行内配置区显示轻量提示，任意后续 cue 到达即自动清除。表单提供「发送测试通知」按钮，直接请求权限并调用原生 `Notification` 构造，给出已发送 / 权限被拒绝 / 当前环境不支持 / 发送失败四种即时反馈。非 macOS 平台仅显示验证范围提示，不增加平台安装门禁。

**代价。** Client 多了一个与通知主路径解耦的诊断入口；仍然零依赖、无构建步骤、无独立设置页。

## 易碎面（Harness 侧契约）

以下接口均归 Harness 所有，而非本插件掌控。任一处变动都需要重跑测试并做一次手工验证，不要靠猜。

| 接口面 | 用途 | 若发生变更 |
| --- | --- | --- |
| `uiSession.sessionStatus` → `running`、`pendingInteraction.key` / `.kind` / `.toolName` / `.questions` | 所有待处理请求通知 | 更新 `arm`、`reconcile` 与文案测试。 |
| `sessions.list.byId[].retainedBy.mainView` | 判断当前正在查看的会话，用于精准撤回 | 替换 `currentSessionId`。 |
| `sessions.list` 快照里的 `byId[].projectionValues.dshCue`（由 Host 全局控制流下发） | 读取每个会话的 cue | 替换 `scanCues`、基线逻辑与投影缺失自检。 |
| `sessions.list.byId[].origin` | 判断子代理会话，过滤其待处理交互 | 更新 `isSubagent` 与相关测试。 |
| `plugins.bundle.config` 插槽（key 为包名 `dsh-cue`，与 row id 相同）及 `form.state` / `form.mutate` | 详情页顶部的四项配置与诊断/测试通知控件 | 表单会消失，但通知核心按设计不受影响。 |
| `window.__ModuleLoader__.load` 包装层 | 加载客户端代码 | 手工适配包装层。 |
| `Notification` 构造函数、`onclick`、`onclose` | 展示、跳转与撤回通知 | 调整通知策略前先重新实测。 |

## 测试

```sh
npm run check   # 语法检查 + node --test
npm run test    # 仅运行测试套件
```

测试套件只使用 Node 内置的 `node:test`：
- `test/text.test.js` 与 `test/turn.test.js` 直接导入 `lib/`；
- `test/client.test.js` 在 `node:vm` 沙盒中运行真实的 `client.js`，通过虚拟计时器、假 `Notification`、上下文服务与会话列表快照驱动（`test/helpers/client-harness.mjs`）；
- `test/dst.test.js` 用固定种子随机交错快照更新、`running` 切换、回合中止/完成、计时器推进与 `connection/reset`，校验单会话至多一条存活通知、watch 前历史不通知、watch 后非豁免终态回合恰好通知一次；
- `test/row-config.test.js` 用极简 React 桩驱动行内配置表单；
- `test/index.test.js` 通过 `node:module` loader hook 桩掉两个可选 peer，真实导入并验证 `index.js`；
- `test/manifest.test.js` 守卫发版与打包规则：可发布元数据、版本号与 `CHANGELOG.md` 一致性、仅含运行时与文档的 `files` 白名单、可读的 locale 标题、自包含 SVG 图标、README 封面图使用 GitHub Raw 路径且不进入 npm 包，以及不声明平台门槛、兼容性表与 `dsh.client.inject` 的清单约束。

仍需在运行中的应用里手工验证的部分：浅色/深色主题下的图标效果、macOS 系统横幅与首次权限弹窗、行内表单的实际排版、发送测试通知按钮的权限反馈与投影缺失提示，以及点击通知唤起窗口的行为。

## 刻意省略

- `dsh.bundle.platforms`：会在所有未验证宿主上直接拒绝安装。
- `dsh.compatibility`：Harness 当前已不再读取。
- 把完整 README 当作插件详情：`meta.detail` 指向各语言的单图详情文档，插件页保持精简；完整 README 留给 npm 与 GitHub。
- 原生辅助程序、`osascript` 或服务端推送通道：都会丢失应用自身的通知归属，或需要额外授予权限。
- 行内四项之外的任何独立设置页。
