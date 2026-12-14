# 更新日志

本文件记录 dsh-cue 的所有重要变更。格式参考
[Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循
[语义化版本](https://semver.org/lang/zh-CN/)。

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

[0.1.4]: https://github.com/j1n91/dsh-cue/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/j1n91/dsh-cue/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/j1n91/dsh-cue/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/j1n91/dsh-cue/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/j1n91/dsh-cue/releases/tag/v0.1.0
