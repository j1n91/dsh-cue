# 更新日志

本文件记录 dsh-cue 的所有重要变更。格式参考
[Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循
[语义化版本](https://semver.org/lang/zh-CN/)。

## [0.3.4] - 2026-12-24

### 文档

- 重写中英文 README：开头直接写明「要求 `0.3.0-rc.1` 或更新，不设上界」，删掉重复的
  版本说明与实现细节（181 code point、checkpoint、500 ms 投影检查等），配置入口改为
  详情页的「设置」标签。

## [0.3.3] - 2026-12-24

### 变更

- 配置入口从 `plugins.row.config` 移到 `plugins.bundle.config`：打开插件详情页的「设置」
  标签即可直接看到四项开关，不再需要点进组件行。`plugins.bundle.config` 不向组件传
  `form`，因此表单改为通过 `configForms.get('dsh-cue')` 读取该 entry 的共享配置表单，
  订阅其 `getSnapshot()`，写入仍走 `mutate()`；entry 尚未写入任何配置时用 schema
  默认值渲染，而不是留空。
- row id 由 `native-notifications` 改为 `dsh-cue`（与包名一致），这是
  `plugins.bundle.config` 的 `entryKey` 能命中该 entry 的前提。已安装用户的四条设置会
  回到默认值。

## [0.3.2] - 2026-12-24

### 修复

- `@deepseek-ai/schemastery` 与 `zod` 从 optional peer 移入 `dependencies`。只声明为
  optional peer 时 pnpm 不会为 profile 安装它们，而 Host 从 profile 的包作用域解析裸模块，
  于是 `index.js` 的顶层 `import` 以 `ERR_MODULE_NOT_FOUND` 失败，插件行无法激活。
  DSH 自带插件（`dsh-tool-todo`、`dsh-goal`）同样把 schemastery 放在 `dependencies`。

## [0.3.1] - 2026-12-24

### 变更

- `engines.dsh` 由 `^0.3.0-rc.1` 放宽为无上限的 `>=0.3.0-rc.1`：前者在 0.x 上等于
  `<0.4.0`，`0.4.0-alpha.1` 被排除，DSH 会跳过整个组合包（`rows` 为空，Host 投影与
  Client 半侧都不加载）。去掉上界后不再随 DSH 每次发布被拒绝，代价是未来的破坏性变更
  不会被版本检查提前拦下，只能靠运行时暴露。本次对照 0.4.0-alpha.1 随附源码逐项复核了
  插件用到的接口：`sessionProjections.register`、会话列表的 `projectionValues`、
  `uiSession.sessionStatus` 的快照、`plugins.row.config` slot、`connection/reset` 事件
  均未变化。
- 客户端 `inject` 的关联服务键由 `uiSession.sessionStatus` 改为 `uiSession:sessionStatus`。
  0.4 起 Cordis 用 `:` 作为关联服务键分隔符，旧的点号写法目前由 `normalizeServiceName`
  静默兼容，但该兼容会在后续破坏性发布中移除。

### 文档与测试

- 架构文档的适用版本同步为 `0.3.1`，并记录 0.4.0-alpha.1 的接口复核口径。

## [0.3.0] - 2026-12-20

### 变更

- 许可由 MIT 改为 [MIT + NO CLAUDE License (MITNC-1.0)](https://github.com/the-shop/mitnc)：
  在 MIT 式授权之上排除 Anthropic, PBC 及其关联方、代表其行事者与其控制的模型和产品。
  这是源码可用许可，不是 OSI 开源许可；已发布的 0.2.1 及更早版本仍按 MIT 提供。
- `LICENSE` 换成 MITNC-1.0 全文并保留 `j1n91` 版权行；`package.json` 的 `license` 改为
  `SEE LICENSE IN LICENSE`，版本号升至 `0.3.0`。
- 中英文 README 的许可徽章与许可链接改指 `MITNC-1.0`，并把「开源」措辞改为「源码可用」；
  中英文架构文档的适用版本同步为 `0.3.0`。

### 文档与测试

- `manifest` 测试改为断言新的 `license` 字段，并核对 `LICENSE` 全文与两份 README 的许可徽章。

## [0.2.1] - 2026-12-17

### 变更

- 重绘 `icon.svg`、4 张 README 封面与 2 张插件详情预览图；详情预览补上测试通知按钮与状态，
  并把安全边距统一到 32 px。
- README 精简为「会提醒什么 / 何时保持安静 / 通知里有什么 / 不包含什么」，补充权限与数据边界，
  并同步 rc.4 实机复核与源码核对口径。
- 中文 README 改用 DSH 中文界面标签；`locale/*.json` 的描述补齐出错、输出达上限与方案评审，
  `package.json` 描述改为英文。
- 图标只通过 `exports["./icon"]` 声明，移除顶层重复字段。
- 版本号升至 `0.2.1`；同步中英文架构文档的适用版本与验证范围。

### 文档与测试

- 更新 `manifest` 测试：图标只允许 `./icon` 导出；其余版本、CHANGELOG、locale、预览 SVG
  与封面断言保持不变。

## [0.2.0] - 2026-12-15

### 变更

- 组件 `id` 由 `dsh-cue` 改为 `native-notifications`，与行内配置键
  `dsh-cue#native-notifications` 保持一致。**升级提示**：已安装旧版的用户升级后，原先
  绑定在 `id: dsh-cue` 下的 4 项自定义开关会恢复默认一次，需要在插件行内配置中重新勾选。
- DSH 详情图与 GitHub README 封面图分离：详情图按官方规范改为固定 `640×300`（32:15）
  布局（左侧四项行内配置 → 向右箭头 → 右侧原生通知卡片）；先按 2x（`1280×600`）渲染
  并压缩为高质量 WebP，再封装为自包含 SVG（内嵌 `data:image/webp;base64,...`，不含
  脚本、样式、文本或外部引用），保证 Retina 屏锐利且绝不触发滚动条。按官方命名落地为
  `docs/DETAIL.md` → `docs/preview.svg` 与 `docs/DETAIL.zh.md` → `docs/preview.zh.svg`，
  并删除旧的 `docs/DETAIL.en.md`、`docs/preview.webp`、`docs/preview.en.webp`；4 张
  GitHub README 封面图保持不变。
- 精简 `locale/*.json` 的展示描述，并在 `package.json` 顶层显式声明
  `"icon": "./icon.svg"`（保留 `exports["./icon"]`）。
- 版本号升至 `0.2.0`；同步中英文架构文档的适用版本号与组件行配置键。

### 文档与测试

- 更新中英文详情文档与 `manifest` 测试：校验中英文 locale 与详情文档、预览 SVG
  一一对应；预览 SVG 固定 `640×300`、自包含且无外部引用、中英文文件不同且合计
  小于 1 MiB；补充英文元数据 sentence case 与句末标点校验。
- 清除 README、架构文档、封面图脚本与测试中残留的旧文件名、旧尺寸、旧 row id 与
  旧版本号。

## [0.1.6] - 2026-12-15

### 变更

- 重绘 `icon.svg`：由描边铃铛改为蓝紫渐变胶囊通知气泡与圆点，保持 36×36 自包含
  SVG；封面图生成脚本直接内联同一份图标。
- 重构零依赖封面图生成脚本 `scripts/render-covers.mjs`：改为左右分栏构图（左侧双语
  标题与三条卖点，右侧 Liquid Glass 通知卡片与插件行内设置卡片），通过 CSS 变量切换
  浅色/深色主题；保持 1280×680 逻辑视口按 2x 输出 2560×1360 高质量 WebP
  （`-q 92 -m 6 -sharp_yuv`），浅色版本同步缩小导出 1280×680 的插件详情预览图。
- 重新导出 4 张双语深浅封面图 `assets/cover-{zh,en}-{light,dark}.webp` 与 2 张
  插件详情预览图 `docs/preview.webp`、`docs/preview.en.webp`。
- 运行时通知逻辑、Host/Client 行为、投影格式与配置项均未改动。

### 文档

- 同步中英文架构文档的适用版本号为 `0.1.6`，并补充 `manifest` 测试对 README 封面图
  GitHub Raw 路径与打包排除的校验说明。

## [0.1.5] - 2026-12-15

### 修复

- 投影状态与 wire 值新增 `closed` 字段：`assistant/message` 设为 `false`，`turn/end`
  （含 `stopped` / `aborted`）设为 `true`；`stateVersion` 从 2 升至 3，旧 checkpoint
  失效并重新折叠。Client 改为在基线之后首个 `closed: true` 的回合上消费 `preexisting`
  豁免，修复在飞回合被中止后紧接着的下一回合被静默吞掉的问题。
- `connection/reset` 不再清空 `running`：保留 `handled` 防止历史重播，同时保留本页已观察到的
  在飞回合追踪，断线前已在观察的回合完成后仍能正常通知。
- 摘要清洗收紧 `__` 粗体边界，不再破坏 `snake__case__name` 等词内双下划线标识符。
- `excerpt` 截断按句末、分句、空格优先级选择边界（同级取最近），与文档一致；
  明确 `graceMs` 在待处理请求布防时读取，已进入宽限的请求沿用开始时的延迟。

### 新增

- 投影缺失自检：仅当 Client 观察到会话经历 `running: true -> false` 且会话行仍无
  `projectionValues.dshCue` 时，等待 500 ms 后复查当前快照；确认仍缺失才在控制台输出
  一次性警告并在行内配置区显示轻量提示。任意后续快照收到 `dshCue` 会自动清除提示并
  取消待复查计时器，避免冷启动、空会话与晚到首帧误报。
- 行内配置区新增「发送测试通知」按钮：直接请求通知权限并发送测试通知，行内反馈
  已发送 / 权限被拒绝 / 当前环境不支持 / 发送失败；非 macOS 平台显示仅 macOS 验证提示，
  manifest 仍不写 `dsh.bundle.platforms`。

### 测试

- 新增在飞回合中止后下一回合通知、`connection/reset` 保留在飞追踪与消失会话清理、
  无 `assistant/message` 直接 `turn/end`、`snake__case__name` 清洗、投影缺失延迟诊断
  与自愈、测试通知按钮路径与非 macOS 提示等单测。
- 新增固定种子随机交错仿真测试 `test/dst.test.js`：随机下发快照、`running` 切换、
  回合中止/完成、计时器推进与 `connection/reset`，校验单会话至多一条存活通知、
  watch 前历史不通知、watch 后非豁免终态回合恰好通知一次。测试套件增至 94 项。

### 文档

- 重写中英文 README：统一 `flat-square` 徽章、简短定位句、GitHub Raw 浅色/深色封面图
  （`<picture>` 自动切换，封面文件不进入 npm 包）、核心机制与「刻意不做」、验证口径、
  数据隐私边界与文末商标免责声明。
- 同步中英文架构文档：`stateVersion: 3`、`closed` 字段、`connection/reset` 策略、
  投影缺失延迟复查与自愈、`turn/end` 直接结束及 rc.1 实测 / rc.2 源码核对口径。
- 重构零依赖封面图生成脚本 `scripts/render-covers.mjs`：1280×680 逻辑视口按 2x 输出
  2560×1360 高质量 WebP（`-q 92 -m 6 -sharp_yuv`），采用网格底板与 macOS 风格通知构图；
  浅色版本同步导出 1280×680 用于插件详情页。重绘极简铃铛图标 `icon.svg` 并统一到封面。

## [0.1.4] - 2026-12-14

### 变更

- Client 不再在会话运行时 retain 实时引用、订阅投影 face 或等待 400 ms settle；
  改为从 Host 全局控制流写入的会话列表快照读取 `dshCue`，晚到的收尾帧仍会处理。
- 投影 state 只保存清洗、截断后的回复摘要（不超过 181 个 code point）和失败消息，
  不再保存整条回复；`stateVersion` 提升到 2，旧 checkpoint 会失效并重新折叠。
- Host 端 `apply` 改为 `async` 并 await 投影注册；注册失败会让插件激活失败，
  而不是留下一个没有投影的存活插件。
- 行内表单写入不再固定旧 revision，连续修改会按最新 revision 衔接；
  快速连点不会因过期 revision 丢写。
- 待处理交互也遵守“通知子代理会话”开关；`uiWorkspace` 改为可选依赖，缺失时通知仍可用。
- 表单控件用 `aria-labelledby` / `aria-describedby` 关联标签与提示。

### 文档与显示

- 重排中英文 README 顶部元信息与简介，并链接更新日志；预览图改为无损 WebP，
  npm tarball 由约 390 KiB 降至约 144 KiB。
- 新增中英文单图插件详情文档 `docs/DETAIL.md` 与 `docs/DETAIL.en.md`；DSH 插件页
  只显示精简说明与预览图，locale 描述覆盖能力、宽限、四项配置与系统边界。

### 工程化

- CI 改为 Node 22 与 Node 24 矩阵。
- 测试套件增至 78 项，覆盖投影摘要有界、配置连写、子代理待处理交互等。

## [0.1.3] - 2026-12-14

### 修复

- `npm test` 与 `npm run check` 改为 `node --test "test/*.test.js"`，修复 Node 22 下目录
  参数导致的 `Cannot find module .../test` 报错。
- README 顶部元信息改为单行纯文本链接，修复 DSH 插件详情页中图片徽章竖排堆叠的问题。

### 文档

- 架构文档改为双语：`docs/architecture.md` 为中文，`docs/architecture.en.md` 为英文，
  两份 README 互链。

### 工程化

- CI 工作流升级至 `actions/checkout@v5` 与 `actions/setup-node@v5`，消除 Node 20 弃用提示。

## [0.1.2] - 2026-12-14

### 修复

- 结束回合的 settle 窗口由 40 ms 放宽至 400 ms，降低后台窗口或 IPC 抖动下最后一条
  `dshCue` 投影帧晚到导致的漏报风险。
- 收紧纯文本清洗的 HTML 标签正则，`当 x < 10 且 y > 20 时` 这类比较表达不再被误删。
- 中文摘要截断边界补充 `！` 与 `？`。
- 行内配置表单加固：`form.state` 缺失时不再抛异常；卸载时解绑 `connection/reset` 监听。

### 测试与工程化

- 新增零依赖的 `index.js` 单测（`node:module` loader hook 桩掉两个可选 peer）与行内配置
  表单单测，测试共 75 项。
- `manifest` 测试新增版本号 semver 校验，以及版本号与 `CHANGELOG.md` 的一致性校验。
- 新增 GitHub Actions CI 工作流：`push` 与 `pull_request` 时在 Node 22 上执行 `npm run check`。

### 文档

- 重构中英文 README，并加入原生通知与行内配置的预览图。
- 补充 macOS 锁屏与通知中心预览的隐私提示。
- 同步更新 `docs/architecture.md`。

## [0.1.1] - 2026-12-13

仅调整文档与元数据，无运行时代码变更。

### 变更

- 中文 README 成为主文件 `README.md`，英文版改为 `README.en.md`，两份文档顶部互相链接。
- 两份 README 在许可一节上方各加一行入口，指向 `docs/architecture.md`。
- `package.json` 版本升至 `0.1.1`，简介改为中文，`files` 以 `README.en.md` 替换
  `README.zh-CN.md`；`locale/*.json` 的 `meta.detail` 随之指向对应语言的 README。

## [0.1.0] - 2026-12-13

首个公开版本，已在 macOS + DeepSeek Harness `0.3.0-rc.1` 上实测。

### 新增

- 回合完成、输出达到上限、运行出错、等待授权、等待回答、方案待评审时发出原生通知。
- 每个会话同一时间只有一条通知，新的一条顶掉旧的。
- 窗口在前台时保持安静；授权与提问有 1.2 秒宽限。
- 回到窗口或请求被处理时，只撤回对应会话的那一条。
- 点击通知把窗口带到前台并打开该会话。
- 插件行内四项选项，在决策时读取，并跟随界面语言。
- 正文为纯文本：去除 Markdown，并在自然边界处截断。
- 插件详情跟随界面语言：每个 locale 的详情文档指向对应语言的 README。

### 说明

- 无打包器、无运行时依赖：Host 只用 Harness 自带的包，Client 是单个手写模块。

[0.3.0]: https://github.com/j1n91/dsh-cue/compare/v0.2.1...v0.3.0
[0.2.1]: https://github.com/j1n91/dsh-cue/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/j1n91/dsh-cue/compare/v0.1.6...v0.2.0
[0.1.6]: https://github.com/j1n91/dsh-cue/compare/v0.1.5...v0.1.6
[0.1.5]: https://github.com/j1n91/dsh-cue/compare/v0.1.4...v0.1.5
[0.1.4]: https://github.com/j1n91/dsh-cue/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/j1n91/dsh-cue/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/j1n91/dsh-cue/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/j1n91/dsh-cue/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/j1n91/dsh-cue/releases/tag/v0.1.0
