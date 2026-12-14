# dsh-cue

[![npm 版本](https://img.shields.io/npm/v/dsh-cue)](https://www.npmjs.com/package/dsh-cue) [![CI](https://github.com/j1n91/dsh-cue/actions/workflows/ci.yml/badge.svg)](https://github.com/j1n91/dsh-cue/actions/workflows/ci.yml) ![DSH 版本要求](https://img.shields.io/badge/DSH-0.3.x-6b7280) [![许可 MIT](https://img.shields.io/badge/license-MIT-6b7280)](LICENSE)

DeepSeek Harness 的原生系统通知。会话告一段落时提醒一次，不新增任何界面。

简体中文 · [English](README.en.md)

![dsh-cue 预览：macOS 原生通知与插件行内配置](docs/preview.png)

## 什么时候提醒

只有会话进入需要你处理的状态时，才会出现一条通知。

| 会话状态 | 标题 | 正文 |
| --- | --- | --- |
| 回合完成 | `<会话> · 已完成` | 最后一段回复的纯文本摘要 |
| 输出达到上限 | `<会话> · 输出达上限` | 同一段摘要 |
| 运行出错 | `<会话> · 出错` | 失败原因 |
| 等待授权 | `<会话> · 等待确认` | 工具名 |
| 等待回答 | `<会话> · 等待回答` | 问题标题 |
| 方案待评审 | `<会话> · 方案待评审` | — |

> `<会话>` 是会话标题。每个会话同一时间只有一条通知：新出现的先收回旧的；点击通知会把窗口带到前台并打开那个会话。

## 安装

需要 DeepSeek Harness `0.3.x` 桌面端，已在 `0.3.0-rc.1` 实测。

### 在 DSH 界面安装

在 **Plugins** 里选择 **Add plugin**，安装 `dsh-cue`，然后打开 **原生通知** 这一行。

### 通过 CLI 安装

在有 DSH CLI 的终端里安装，再到 Plugins 里选中这个 bundle：

```sh
dsh plugin --profile desktop add dsh-cue
```

其他来源：

```sh
dsh plugin --profile desktop add github:j1n91/dsh-cue   # 从 GitHub 安装
dsh plugin --profile desktop add link:$PWD              # 从本地 checkout 安装
```

### 更新与卸载

更新：

```sh
dsh plugin --profile desktop add dsh-cue@latest
```

卸载时先在 Plugins 里关掉这一行，再执行：

```sh
dsh plugin --profile desktop remove dsh-cue
```

## 配置

打开 **Plugins**，找到 **原生通知** 这一行，直接修改四项，改完立即生效。

| 选项 | 默认 | 说明 |
| --- | --- | --- |
| 窗口聚焦时保持安静 | 开 | 窗口在前台时跳过通知 |
| 授权与提问的延迟（毫秒） | `1200` | 等这么久仍未处理才提醒；期间已处理的不再出现 |
| 也通知子代理会话 | 关 | 子代理通常是短暂的后台工作 |
| 附带回复摘要 | 开 | 正文附带最后一段回复的纯文本摘要 |

界面跟随应用语言：中文或英文。

## 设计原则

- **你在看时不打扰。** 窗口在前台时不会发出通知。
- **1.2 秒宽限。** 在这段时间内已被回答或处理的授权与提问，绝不出现。
- **撤回精准。** 回到窗口、或某个请求被处理时，只收回那个会话的那一条；别的会话不动。
- **纯文本。** 代码块、标题、链接与标签都会被移除（链接保留文字、去掉地址），空白折叠。超过 180 个字符的回复，在后半段最近的句末、分句或空格边界处截断，并以一个 `…` 结尾。
- **一会话一条。** 下一条顶掉上一条，而不是叠起来。
- **不加界面。** 没有侧边栏、角标、提示音、图标替换、历史记录或外部服务。

**刻意不做：** 通知历史、未读计数、自定义提示音、按会话规则、Webhook，以及任何需要单独设置页的东西。

## 权限与限制

### 系统权限与隐私

- macOS 首次发出通知时会询问权限。在授权前发出的那一条会被系统丢弃，因此第一条提醒可能收不到。可在 **系统设置 → 通知 → DeepSeek Harness** 检查。
- 声音、横幅样式、通知中心与专注模式由 macOS 决定；插件不设置声音，也不替换图标。
- 默认开启的 **附带回复摘要** 会把最后一段回复的摘录放进通知正文，因此可能显示在 macOS 锁屏或通知中心预览中。办公或共享屏幕时，可以关闭这一项，或在 **系统设置 → 通知** 里调整预览方式。

### 运行边界

- 窗口需要开着；放在后台或最小化都可以。应用关闭时不会收到通知。
- 不回补历史：页面打开时已经在跑的任务不会提醒，之后开始的回合才会。
- 子代理会话默认静默，除非打开上面的选项。
- 同一个会话同时等待多个请求时，应用只对外暴露一个，因此只会提醒一条。
- 仅在 macOS + DeepSeek Harness `0.3.0-rc.1` 实测；其他桌面平台未验证。

> **快速验证：** 让一个会话跑一个几秒的任务，跑起来后切到别的应用，等它结束。

## 架构与许可

- 架构说明：[docs/architecture.md](docs/architecture.md) · [English](docs/architecture.en.md)
- 许可：[MIT](LICENSE)
