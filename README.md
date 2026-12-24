# dsh-cue

[![npm version](https://img.shields.io/npm/v/dsh-cue?style=flat-square&color=5b7b99)](https://www.npmjs.com/package/dsh-cue)
[![CI](https://img.shields.io/github/actions/workflow/status/j1n91/dsh-cue/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/j1n91/dsh-cue/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-22%20%7C%2024-5f7a8c?style=flat-square)](https://nodejs.org/)
[![License: MITNC-1.0](https://img.shields.io/badge/license-MITNC--1.0-7b8794?style=flat-square)](https://github.com/j1n91/dsh-cue/blob/main/LICENSE)

DeepSeek Harness 的 macOS 通知插件。会话结束、出错，或者有授权、提问、方案评审在等你处理时，它会发一条系统通知；点通知会回到那个会话。插件不新增页面，配置就在插件页对应的行里。

适用于 DeepSeek Harness 0.3.x 桌面端 · [English](https://github.com/j1n91/dsh-cue/blob/main/README.en.md) · [更新日志](https://github.com/j1n91/dsh-cue/blob/main/CHANGELOG.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-zh-dark.webp">
  <img alt="dsh-cue：macOS 原生通知与插件行内配置" src="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-zh-light.webp" width="1280">
</picture>

> 独立社区插件，与 DeepSeek 及 DeepSeek Harness 官方无隶属或合作关系。

## 会提醒什么

| 会话状态 | 标题 | 正文 |
| --- | --- | --- |
| 回合完成 | `<会话> · 已完成` | 最后一段回复的纯文本摘要 |
| 输出达到上限 | `<会话> · 输出达上限` | 同一段摘要 |
| 运行出错 | `<会话> · 出错` | 失败原因 |
| 等待授权 | `<会话> · 等待确认` | 工具名 |
| 等待回答 | `<会话> · 等待回答` | 问题标题 |
| 方案待评审 | `<会话> · 方案待评审` | 无正文 |

`<会话>` 是会话标题。点通知会把窗口带到前台，并打开对应会话。

每个会话同时只保留一条通知：有新结果就替换旧的；请求处理完，或者你切回这个会话，旧通知会被收回。插件不传 `tag`，也不会在通知中心堆出一串历史。

## 何时保持安静

- 窗口在前台时默认不提醒；这个行为可以在配置里关掉。
- 授权和提问会先等 1200 ms 再提醒；这段时间里被放行、回答或自动处理掉的请求不会出现。
- 子代理会话默认不提醒，可以单独打开。
- 页面打开前已经结束的回合不补发；页面打开时正在运行的回合，结束时也不提醒一次，之后新开始的回合会提醒。
- 应用关闭时不会提醒；窗口放在后台或最小化都没关系。

## 通知里有什么

Host 在折叠会话日志时，就把最后一段回复整理成不超过 181 个 code point 的纯文本摘要。推理过程（reasoning）和工具参数不会进入通知。关闭「附带回复摘要」后，正文为空，但 Host 的投影状态里仍会保留这段清洗后的短摘要。

关闭「也通知子代理会话」时，子代理的回合结果直接在 Host 侧标为不通知，Client 收到的正文也是空的；授权和提问由 Client 按同一个开关再过滤一次。

插件没有打包步骤，也没有运行时依赖：Host 逻辑在 [`lib/`](https://github.com/j1n91/dsh-cue/tree/main/lib)，Client 端是单个手写的 [`client.js`](https://github.com/j1n91/dsh-cue/blob/main/client.js)，配置表单和通知逻辑互不影响。

## 不包含什么

没有通知历史、角标、提示音、Webhook 或手机转发，也没有插件内的勿扰时段和防窥模式。锁屏预览、共享屏幕时是否显示内容，交给 macOS 的专注模式和通知预览设置。

manifest 里没有平台限制，Windows 和 Linux 可以安装试用，但只在 macOS 上测过。

## 安装

需要 DeepSeek Harness `0.3.0-rc.1` 或更新的桌面端（不设版本上界，跟随后续版本）；下面的命令行安装需要可用的 `dsh` CLI。在 **插件** 页选择 **添加插件 → 安装第三方插件** 安装 `dsh-cue`，或在终端执行：

```sh
dsh plugin --profile desktop add dsh-cue
```

其他来源：

```sh
dsh plugin --profile desktop add github:j1n91/dsh-cue   # 从 GitHub 安装
dsh plugin --profile desktop add link:$PWD              # 从本地 checkout 安装
```

更新用 `dsh plugin --profile desktop add dsh-cue@latest`。卸载时先在 **插件** 页停用这一行，再执行 `dsh plugin --profile desktop remove dsh-cue`。

## 配置

打开 **插件 → 原生通知**，直接修改下面四项，改动作用于下一次决策；已经进入宽限计时的请求沿用开始时读到的延迟。

| 选项 | 默认 | 行为 |
| --- | --- | --- |
| 窗口聚焦时保持安静 | 开 | 窗口在前台时跳过通知 |
| 授权与提问的延迟（毫秒） | `1200` | 等这么久仍未处理才提醒；期间已处理或自动放行的请求不出现 |
| 也通知子代理会话 | 关 | 同时作用于子代理的回合结果与待处理交互 |
| 附带回复摘要 | 开 | 正文附带最后一段回复的清洗后纯文本摘要 |

行内配置区还有两个诊断入口：

- **发送测试通知**：点击时直接向系统请求通知权限，并尝试发一条测试通知。行内会显示「已发送测试通知 / 权限被系统拒绝 / 当前环境不支持 / 发送失败」。它绕过 Host 投影，用来区分系统权限问题和 Host 投影通路问题。
- **投影缺失提示**：当 Client 看到某个会话从 `running: true` 变成 `false`，但会话列表里的 `projectionValues.dshCue` 仍是 `undefined` 时，会等 500 ms 再查一次当前快照。如果仍然缺失，配置区会显示一条提示，控制台输出一次警告；之后任何快照里出现 `dshCue`，提示会自动消退。这通常说明 Host 的投影契约变了，可能和 DSH 版本有关。

## 权限与数据

### 系统权限

- macOS 第一次发通知时会询问权限。授权完成前发出的那一条会被系统静默丢弃，即使 `Notification.permission` 已经显示 `granted`，所以第一条提醒可能收不到。可以到 **系统设置 → 通知 → DeepSeek Harness** 里检查。
- 声音、横幅样式、通知中心、锁屏预览和专注模式都由 macOS 决定；插件不设置声音，也不替换图标。
- 如果「发送测试通知」能发出来，但会话结束时没有通知，先看配置区的投影缺失提示，再确认 DSH 版本有没有改动 Host 契约。

### 数据

- 开启「附带回复摘要」时，通知正文会按系统机制进入通知中心与 macOS 的本地通知存储（`usernoted`），也可能出现在锁屏或共享屏幕的预览里。可以在系统设置里调整通知预览策略，或者关闭这个开关。
- 关闭「附带回复摘要」只隐藏通知正文；Host 侧的本地投影 checkpoint 里仍然保留清洗后的短摘要，不包含完整回复、reasoning 或工具参数。插件不向外部服务发送数据。
- 窗口要保持打开；放在后台或最小化都可以。应用关闭后收不到通知。页面打开时已经在运行的回合不提醒，它的结束结果被豁免一次；之后开始的回合才会提醒。同一会话同时等多个请求时，应用只暴露一个，因此只提醒一条。

## 验证范围

- 在 macOS + DeepSeek Harness `0.3.0-rc.4` 上实机复核了插件页图标、详情预览、行内配置与通知行为；更早的完整测试记录来自 `0.3.0-rc.1`。
- Host/Client 契约和 locale 解析对照 DeepSeek Harness `0.3.0-rc.4` 的随附源码复核过，涉及 `uiSession.sessionStatus`、会话列表的 `projectionValues.dshCue`、locale 解析和插件 manifest 约定。相关包在 rc.2 到 rc.4 之间源码没有变化。
- 只在 macOS 上测过；Windows 和 Linux 没有实测，非 macOS 平台的配置区也会显示同样的范围说明。

## 架构与许可

- 架构说明：[docs/architecture.md](https://github.com/j1n91/dsh-cue/blob/main/docs/architecture.md) · [English](https://github.com/j1n91/dsh-cue/blob/main/docs/architecture.en.md)
- 许可：[MITNC-1.0](https://github.com/j1n91/dsh-cue/blob/main/LICENSE)（MIT + NO CLAUDE：排除 Anthropic 及其关联方的源码可用许可，非 OSI 开源）

dsh-cue 是独立的源码可用社区插件，与 DeepSeek 及 DeepSeek Harness 官方没有任何隶属、合作、背书或授权关系。文中提及的产品名称与商标仅用于说明兼容性，归各自权利人所有。
