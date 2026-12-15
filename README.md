# dsh-cue

[![npm version](https://img.shields.io/npm/v/dsh-cue?style=flat-square&color=5b7b99)](https://www.npmjs.com/package/dsh-cue)
[![CI](https://img.shields.io/github/actions/workflow/status/j1n91/dsh-cue/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/j1n91/dsh-cue/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-22%20%7C%2024-5f7a8c?style=flat-square)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-MIT-7b8794?style=flat-square)](https://github.com/j1n91/dsh-cue/blob/main/LICENSE)

DeepSeek Harness 的 macOS 原生通知插件：会话结束或需要你处理时发一条系统通知，不新增界面。适用于 DeepSeek Harness 0.3.x 桌面端 · [English](https://github.com/j1n91/dsh-cue/blob/main/README.en.md) · [更新日志](https://github.com/j1n91/dsh-cue/blob/main/CHANGELOG.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-zh-dark.webp">
  <img alt="dsh-cue：macOS 原生通知与插件行内配置" src="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-zh-light.webp" width="1280">
</picture>

> 独立社区插件，与 DeepSeek 及 DeepSeek Harness 官方无隶属或合作关系。

## 核心行为

- **通知是状态，不是消息流。** 每个会话同一时刻最多一条存活通知：新结果替换旧通知，请求处理完或切回该会话就撤回；不传 `tag`，不把通知中心堆成历史记录。
- **反打扰是默认行为。** 窗口在前台时静默；授权与提问有 1200 ms 宽限，快问快答或自动放行不会弹出通知；页面打开前已经结束的回合不补发。
- **源头裁剪，不泄细节。** Host 在折叠日志时就把回复清洗、截断成不超过 181 个 code point 的纯文本短摘录，推理过程（reasoning）和工具参数不会进入通知。子代理静默在 Host 侧直接拦截，Client 不会收到可展示的内容。
- **零依赖、零构建、可读可审计。** 没有打包器、没有 `node_modules`、没有构建产物；Host 逻辑在 [`lib/`](https://github.com/j1n91/dsh-cue/tree/main/lib)，Client 是单个手写模块。打开文件就能逐行看清它读取了哪些数据、会发出什么通知。

### 什么时候提醒

| 会话状态 | 标题 | 正文 |
| --- | --- | --- |
| 回合完成 | `<会话> · 已完成` | 最后一段回复的纯文本摘录 |
| 输出达到上限 | `<会话> · 输出达上限` | 同一段摘录 |
| 运行出错 | `<会话> · 出错` | 失败原因 |
| 等待授权 | `<会话> · 等待确认` | 工具名 |
| 等待回答 | `<会话> · 等待回答` | 问题标题 |
| 方案待评审 | `<会话> · 方案待评审` | 无正文 |

`<会话>` 是会话标题。点击通知会把窗口带到前台并打开对应会话。

## 刻意不做

- **不做角标、提示音、历史面板、Webhook / 手机转发。** 插件只做一件事：调用原生系统通知，不和其他通知机制叠加制造噪音。
- **不做插件内勿扰时段或防窥模式。** 默认附带回复摘要，与常见桌面通信软件一致；锁屏隐私与共享屏幕防打扰交给 macOS 原生的**专注模式**和**通知预览策略**，插件只留一个「附带回复摘要」开关。
- **不设平台安装硬门禁。** manifest 不写 `dsh.bundle.platforms` 限制字段，以免阻断其他平台试用；平台验证范围见下方「验证口径」。

## 安装

需要 DeepSeek Harness 0.3.x 桌面端与 DSH CLI。在 **Plugins** 里选择 **Add plugin** 安装 `dsh-cue`，或在终端执行：

```sh
dsh plugin --profile desktop add dsh-cue
```

其他来源：

```sh
dsh plugin --profile desktop add github:j1n91/dsh-cue   # 从 GitHub 安装
dsh plugin --profile desktop add link:$PWD              # 从本地 checkout 安装
```

更新用 `dsh plugin --profile desktop add dsh-cue@latest`。卸载时先在 Plugins 里关闭这一行，再执行 `dsh plugin --profile desktop remove dsh-cue`。

## 配置

打开 **Plugins → 原生通知**，直接修改以下四项，改动作用于下一次决策；已经进入宽限计时的请求沿用开始时读到的延迟。

| 选项 | 默认 | 行为 |
| --- | --- | --- |
| 窗口聚焦时保持安静 | 开 | 窗口在前台时跳过通知 |
| 授权与提问的延迟（毫秒） | `1200` | 等这么久仍未处理才提醒；期间已处理或自动放行的请求不出现 |
| 也通知子代理会话 | 关 | 同时作用于子代理的回合结果与待处理交互 |
| 附带回复摘要 | 开 | 正文附带最后一段回复的清洗后纯文本摘录 |

行内配置区还有两个诊断入口：

- **发送测试通知**：点击时直接向系统请求通知权限并尝试发一条测试通知，行内反馈「已发送测试通知 / 权限被系统拒绝 / 当前环境不支持 / 发送失败」。它绕过 Host 投影，用来区分系统权限问题和 Host 投影通路问题。
- **投影缺失提示**：当 Client 观察到某个会话经历了 `running: true → false`，但会话列表里的 `projectionValues.dshCue` 仍是 `undefined` 时，会等待 500 ms 再复查当前快照；确认仍缺失后，配置区显示一条轻量提示，控制台输出一次警告。之后任意快照收到 `dshCue`，提示会自动消退。这通常意味着宿主投影契约发生变化，可能受 DSH 版本变更影响。

## 权限、验证与数据边界

### 验证口径

- **真实环境实测**：macOS + DeepSeek Harness `0.3.0-rc.1`，覆盖通知发送、点击唤起、宽限、撤回与行内配置。
- **契约核对**：按 DeepSeek Harness `0.3.0-rc.2` 随附源码核对 `uiSession.sessionStatus`、会话列表的 `projectionValues.dshCue`、locale 解析与插件 manifest 约定；这不是在 rc.2 上的完整实机复测。
- 仅 macOS 实测；Windows / Linux 未实测，非 macOS 平台的行内配置区也会显示这一验证范围提示。

### 系统权限

- macOS 首次发出通知时会询问权限。授权完成前发出的那一条会被系统静默丢弃，即使 `Notification.permission` 已经是 `granted`，因此第一条提醒可能收不到。可在 **系统设置 → 通知 → DeepSeek Harness** 检查。
- 声音、横幅样式、通知中心、锁屏预览与专注模式由 macOS 决定；插件不设置声音，也不替换图标。
- 如果「发送测试通知」能发出，但会话结束时没有通知，重点检查配置区的投影缺失提示与宿主版本变化。

### 数据与隐私

- 开启「附带回复摘要」时，通知正文会按系统机制进入通知中心与 macOS 本地通知存储（`usernoted`），也可能出现在锁屏或共享屏幕预览中。可在系统设置里调整通知预览策略，或关闭该开关。
- 关闭「附带回复摘要」只隐藏通知正文；Host 侧本地投影 checkpoint 仍保留清洗后的短摘录，不包含完整回复、reasoning 或工具参数。插件不向外部服务发送数据。
- 窗口需要保持打开；放在后台或最小化都可以，应用关闭时不会收到通知。页面打开时已经在运行的回合不提醒（其结束结果豁免一次），之后开始的回合才会提醒；同一会话同时等待多个请求时应用只暴露一个，因此只提醒一条。

## 架构与许可

- 架构说明：[docs/architecture.md](https://github.com/j1n91/dsh-cue/blob/main/docs/architecture.md) · [English](https://github.com/j1n91/dsh-cue/blob/main/docs/architecture.en.md)
- 许可：[MIT](https://github.com/j1n91/dsh-cue/blob/main/LICENSE)

dsh-cue 是独立的开源社区插件，与 DeepSeek 及 DeepSeek Harness 官方没有任何隶属、合作、背书或授权关系。文中提及的产品名称与商标仅用于说明兼容性，归各自权利人所有。
