# 架构说明

简体中文 · [English](architecture.en.md)

本文写给维护和修改代码的人，记录实测结论、设计决策与宿主契约；使用说明见 [README.md](../README.md)。

**目标只有一个**：会话需要用户时发出一条原生通知，不新增任何页面。因此不做通知历史、未读角标、提示音/图标覆盖、按会话规则或外部推送。

## 兼容基线与数据流

- **适用版本**：`dsh-cue 0.4.1`，要求 DeepSeek Harness Desktop `>=0.4.0-alpha.1`（不支持 `0.3.x`）。
- **验证口径**：核心行为在 macOS + `0.3.0-rc.1` 实机验证；`0.4.0` 已对照 Desktop `0.4.0-alpha.2` 源码复核 `sessionProjections.register`、会话列表 `projectionValues`、`uiSession:sessionStatus`、`plugins.bundle.config`、`configForms` 与 `connection/reset`。

```text
回合结果：Session 日志 → index.js (dshCue 投影) → sessions.list 快照 ┐
                                                                      ├→ client.js → Notification / 详情页设置
待处理交互：官方 UI → ctx.uiSession.sessionStatus ────────────────────┘
```

## 代码结构

| 文件 | 职责 |
| --- | --- |
| `index.js` | Host 入口：声明 4 项 `volatile` 配置并注册 `dshCue` 投影单元。 |
| `lib/turn.js` | 纯函数：折叠会话事件、判定回合结果并生成 wire 值（带按状态缓存）。 |
| `lib/text.js` | 纯函数：清洗 Markdown / HTML 标签并在自然边界截断至 180 个 Unicode code point。 |
| `client.js` | Client 单文件：派发/撤回通知、管理宽限计时器与投影自检、注册详情页「设置」表单。 |
| `cordis.patch.yml` | 向宿主插入唯一组件行（`id: dsh-cue`）。 |
| `locale/*.json` | 插件商店展示的标题、简介与详情页入口（宿主未激活插件时也可读取）。 |

## 术语

| 术语 | 含义 |
| --- | --- |
| 待处理交互（Pending interaction） | 会话正在等待用户响应的请求：授权、提问或方案评审（每会话同时最多一条）。 |
| 宽限窗口（Grace window） | 待处理交互发通知前的等待时长；期间已处理的请求绝不提醒。 |
| 基线读数（Baseline reading） | 页面首次读到的某会话 cue 值；只记录回合号，不发通知。 |
| 在飞豁免（In-flight excusal） | 页面开始观察时已在运行的回合，其结束结果豁免一次不通知。 |
| 回合关闭（`closed`） | `assistant/message` 置为 `false`（进行中），`turn/end`（含 `stopped` / `aborted`）置为 `true`（已结束）。 |

## 实测事实

以下都是实测或源码核对结论，直接决定了后续设计：

| 事实 | 来源 | 带来的约束 |
| --- | --- | --- |
| 连续发送两条相同 `tag` 的通知会同时关掉新旧两条。 | 本机实测；[dsh-notice ADR 0001](https://github.com/ECHOUniverse/dsh-notice/blob/HEAD/docs/adr/0001-notification-channel.md)。 | 绝不传 `tag`；每会话维护一个对象，先 `close()` 再新建。 |
| `close()` 约 1 ms 内触发 `onclose`。 | 本机实测。 | 先关再发安全，可同步清理 Map 条目。 |
| 窗口在后台时 `visibilityState` 仍为 `'visible'`。 | 本机实测。 | 聚焦静默必须用 `document.hasFocus()`。 |
| macOS 在用户授权前发出的通知会被静默丢弃，同时 `Notification.permission` 仍为 `'granted'`。 | [dsh-notice ADR 0001](https://github.com/ECHOUniverse/dsh-notice/blob/HEAD/docs/adr/0001-notification-channel.md)（`usernoted` 日志）。 | 首次授权前的第一条可能丢失，作为系统限制如实告知用户。 |
| 授权与提问的 waterfall 会先被官方 UI 认领，后加载插件收不到。 | [dsh-notice ADR 0003](https://github.com/ECHOUniverse/dsh-notice/blob/HEAD/docs/adr/0003-pending-interactions-over-waterfall.md)。 | 改为订阅官方 UI 发布的 `ctx.uiSession.sessionStatus`。 |
| `sessionStatus` 暴露 `running` 与单条 `pendingInteraction`（`approval` / `question` / `plan-review`）。 | `0.4.0-alpha.2` 源码。 | 6 种场景只需 2 个数据源，无需抢占 waterfall。 |
| 全局控制流会把 `summary: false` 的 client-visible 投影写入会话列表 `projectionValues`。 | `0.4.0-alpha.2` 源码。 | Client 直接读 `sessions.list`，不持有会话引用。 |
| 语言包回退链为 `zh-CN` → `zh.json` → `en.json`。 | `dsh-plugin-detail` 源码。 | 一份 `locale/zh.json` 覆盖所有中文变体。 |
| 宿主不读 `dsh.compatibility`，只按 `includePrerelease: true` 检查 `engines.dsh`。 | `0.4.0-alpha.2` `plugin-compatibility.ts`。 | 不写兼容性表；下界写 `>=0.4.0-alpha.1` 以放行 `0.4.0-alpha.x`。 |
| `dsh.bundle.platforms` 会在非声明平台直接拒绝安装。 | `dsh-plugin-manager` 源码。 | 不加平台门控，只在文档中注明仅 macOS 实测。 |
| `dsh.client.inject` 若包含宿主无法提供的包，客户端入口会永久挂起。 | [dsh-notify-me 兼容性说明](https://github.com/chromoany/dsh-notify-me/blob/HEAD/docs/compatibility.en.md)。 | 不声明 `dsh.client.inject`。 |

## 架构决策

### D1 — 在渲染进程发通知
macOS 将通知归属到发送它的应用 bundle，Node 子进程（Host）无法跨越 `exec`/`spawn` 传递该身份。只有渲染进程的 `Notification` 同时具备应用身份、点击回调与焦点状态。因此 Host 只负责算好 `{ turn, notify, kind, closed, body }`，Client 只负责派发和撤回。**代价**：应用退出后无法接收通知。

### D2 — 一会话一条，绝不用 `tag`
macOS Electron 下相同 `tag` 会把新旧通知双杀。改为用 `Map<sessionId, { notification, kind }>` 管理存活通知：发新的前先 `close()` 旧的；在 `onclose`、点击回调及撤回时删除条目。**代价**：仅需维护好这个 Map 的生命周期即可保证不堆积、不泄漏。

### D3 — 外观与声音交还给 macOS
传 `silent` 或 `icon` 会覆盖用户的系统设置且无法对齐原生归属样式。构造通知时仅传标题，正文非空时才传 `{ body }`。**代价**：插件不承诺特定提示音或横幅样式。

### D4 — 用 `document.hasFocus()` 判定聚焦静默
因为后台窗口的 `visibilityState` 仍是 `'visible'`，派发前直接读取聚焦静默开关与 `document.hasFocus()`，修改开关会立即作用于下一条通知。

### D5 — 观察待处理请求，不抢占 waterfall
订阅官方 UI 发布的 `ctx.uiSession.sessionStatus`。按交互 `key` 启动宽限计时器；到期后重读实时快照再通知；`key` 消失立即撤回。**优势**：不受加载顺序影响，刷新页面也不丢状态；**代价**：单会话并发多请求时受宿主暴露上限限制，一次只提醒一条。

### D6 — 文本只在 Host 侧清洗与截断一次
`lib/` 中的纯函数在折叠时把回复和报错清洗为单行纯文本，并在超过 `180` 个 Unicode code point 时于后半段按「句末 → 分句符 → 空格」优先级截断加 `…`。`__` 仅在非词内边界剥离，保留 `snake__case__name`；状态只存摘要不存全文。规则或状态字段变化时递增 `stateVersion`（当前为 `3`）。

### D7 — 零构建、单文件客户端
Client 必须是包裹在 `window.__ModuleLoader__.load` 中的经典脚本，官方打包预设未对第三方发布。因此手写包装层并直接调用 `React.createElement`，不引入构建工具、`TypeScript` 或 `node_modules`。Host 侧可拆至 `lib/`；Client 因无法 `import` 同级文件而保持单文件。

### D8 — 四项实时配置
`Config` 将四个字段声明为 `volatile`。详情页表单优先用 `props.form`，否则从 `configForms.get('dsh-cue')` 获取共享表单；通过 `subscribe` / `getSnapshot` 读取、`form.mutate` 写入（不固定 revision，避免快速连点丢写）。未存储配置（`value === undefined`）时展示 schema 默认值；显式 `value === null` 时不渲染表单。开关每次判断时现读，`graceMs` 在布防计时器时捕获（修改不影响已在等待的请求）。子代理开关同时控制 Host 侧回合结果和 Client 侧待处理交互。

### D9 — 从会话列表读 cue，不持有会话引用
Client 只订阅 `sessions.list` 读取 `projectionValues.dshCue`，不 retain 会话对象。首次读数只建立基线；仅当 `turn > handled` 且 `closed: true` 时推进 `handled` 并判定通知。页面打开时已在运行的回合带一次 `preexisting` 豁免，结束（含中止）即消费豁免。`connection/reset` 重连时保留 `handled`、`running` 与 `preexisting`（防重播也防误豁免），只重新 `reconcile`、重扫快照并清理已消失会话的计时器与通知。

### D10 — 文案留在各自渲染域内
Client 运行时文案放在 `client.js` 两张表中（loader 工厂无法读取 JSON）；商店元数据放在 `locale/*.json`（供插件管理器未激活时读取）。语言快照统一按前缀推导（`zh*` → 中文，其余 → 英文）。不为二十余条短文案额外维护共享词库。

### D11 — 两个 Schema 包放在 `dependencies`
Host 从插件所在的 profile 目录解析 `@deepseek-ai/schemastery` 和 `zod`，不会回退到自身副本。此前设为 optional peer 曾导致 pnpm 未安装而报 `ERR_MODULE_NOT_FOUND`。现与官方插件一致放入 `dependencies`（`^3.18.4`、`^4.0.0`），测试时用 `node:module` loader hook 桩掉。

### D12 — 投影缺失自检与测试通知
会话 `running` 从 `true` 变为 `false` 且会话行仍无 `dshCue` 时，等待 `500 ms` 复查一次；确认缺失则打一次控制台警告并在设置页显示提示，收到任意 cue 后自动清除。「发送测试通知」绕过派发规则直接请求权限并发送一条系统通知，即时反馈结果（区分系统权限问题与宿主接口不兼容）；非 macOS 仅显示未实测提示。

## 宿主契约（易碎面）

以下接口由 Harness 掌控；若升级后出现变动，请重跑测试并做一次实机验证：

| 接口面 | 用途 | 变动影响 |
| --- | --- | --- |
| `ctx.uiSession.sessionStatus`（客户端 `inject` 键为 `uiSession:sessionStatus`） | 读取 `running` 与 `pendingInteraction` | 更新 `arm`、`reconcile` 与文案测试。 |
| `sessions.list.byId[].retainedBy.mainView` | 识别当前查看的会话以撤回通知 | 替换 `currentSessionId`。 |
| `sessions.list.byId[].projectionValues.dshCue` | 读取 Host 下发的回合 cue | 替换 `scanCues`、基线与投影自检。 |
| `sessions.list.byId[].origin` | 识别子代理会话 | 更新 `isSubagent` 与测试。 |
| `plugins.bundle.config`（key `dsh-cue`，仅 `view: 'page'`）、`props.form`、`configForms.get('dsh-cue')` | 详情页设置表单与测试按钮 | 表单消失，通知本身不受影响。 |
| `window.__ModuleLoader__.load` | 加载 Client 脚本 | 手工适配包装层。 |
| `Notification`、`onclick`、`onclose` | 展示、跳转与撤回通知 | 重新实测后再调整策略。 |

## 测试

```sh
npm run check   # 语法检查 + node --test
npm run test    # 仅运行测试
```

套件仅依赖 Node 内置 `node:test`：
- `test/text.test.js`、`test/turn.test.js`：直接测试 `lib/` 纯函数。
- `test/client.test.js`：在 `node:vm` 中用 `test/helpers/client-harness.mjs` 驱动真实 `client.js`。
- `test/dst.test.js`：固定种子随机交错仿真（快照、中止、重连、计时器），验证核心不变量。
- `test/row-config.test.js`：极简 React 桩驱动详情页设置表单与测试按钮。
- `test/index.test.js`：通过 loader hook 桩掉两个 schema 包，验证真实 `index.js`。
- `test/manifest.test.js`：校验发版元数据、`engines.dsh`、版本与 CHANGELOG 同步、白名单、locale、图标、预览 SVG、封面地址及禁用字段。

仍需在运行中的应用里手测：深浅主题图标、系统横幅与首次权限弹窗、设置页排版、测试通知反馈、兼容性提示以及点击通知唤起窗口。

## 刻意省略

- `dsh.bundle.platforms`：会拒绝在未验证平台安装。
- `dsh.compatibility`：Harness 已不再读取。
- 将完整 README 作为插件详情：`meta.detail` 指向单图详情文档，保持插件页精简。
- 原生辅助进程、`osascript` 或服务端推送：会丢失应用通知归属或需要额外权限。
- 四项配置之外的独立设置页。
