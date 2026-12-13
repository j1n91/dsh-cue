# 更新日志

本文件记录 dsh-cue 的所有重要变更。格式参考
[Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循
[语义化版本](https://semver.org/lang/zh-CN/)。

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

[0.1.1]: https://github.com/j1n91/dsh-cue/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/j1n91/dsh-cue/releases/tag/v0.1.0
