# dsh-cue

[![npm version](https://img.shields.io/npm/v/dsh-cue?style=flat-square&color=5b7b99)](https://www.npmjs.com/package/dsh-cue)
[![CI](https://img.shields.io/github/actions/workflow/status/j1n91/dsh-cue/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/j1n91/dsh-cue/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-22%20%7C%2024-5f7a8c?style=flat-square)](https://nodejs.org/)
[![License: MITNC-1.0](https://img.shields.io/badge/license-MITNC--1.0-7b8794?style=flat-square)](https://github.com/j1n91/dsh-cue/blob/main/LICENSE)

DeepSeek Harness 的 macOS 通知插件。会话结束、出错，或者有授权、提问、方案评审在等你处理时，它发一条系统通知；点通知回到那个会话。不新增页面。

**要求 DeepSeek Harness `0.3.0-rc.1` 或更新版本，不设上界** —— 0.4 及以后的版本同样适用。目前只在 macOS 上实测。

[English](https://github.com/j1n91/dsh-cue/blob/main/README.en.md) · [更新日志](https://github.com/j1n91/dsh-cue/blob/main/CHANGELOG.md) · [架构说明](https://github.com/j1n91/dsh-cue/blob/main/docs/architecture.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-zh-dark.webp">
  <img alt="dsh-cue：macOS 原生通知与会话结束提醒" src="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-zh-light.webp" width="1280">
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

`<会话>` 是会话标题。点通知会把窗口带到前台并打开对应会话。

每个会话同时只保留一条通知：有新结果就替换旧的，请求处理完或你切回该会话时收回，不会在通知中心堆出一串历史。

## 何时保持安静

- 窗口在前台时默认不提醒，可在设置里关掉。
- 授权和提问先等 1200 ms；这段时间里被放行或回答的请求不会出现。
- 子代理会话默认不提醒，可以单独打开。
- 页面打开前已经结束的回合不补发；应用关闭时不提醒（窗口放在后台或最小化都可以）。

## 设置

打开 **插件 → 原生通知**，在 **设置** 标签里直接改下面四项，改动作用于下一次决策。

| 选项 | 默认 | 行为 |
| --- | --- | --- |
| 窗口聚焦时保持安静 | 开 | 窗口在前台时跳过通知 |
| 授权与提问的延迟（毫秒） | `1200` | 等这么久仍未处理才提醒；期间已处理或自动放行的请求不出现 |
| 也通知子代理会话 | 关 | 同时作用于子代理的回合结果与待处理交互 |
| 附带回复摘要 | 开 | 正文附带最后一段回复的清洗后纯文本摘要 |

同一页还有两个诊断入口：

- **发送测试通知**：绕过 Host 投影，直接请求系统权限并发一条测试通知，用来区分系统权限问题和投影通路问题。
- **投影缺失提示**：会话结束后列表里仍拿不到 `dshCue` 投影时给出提示。这通常说明 Host 的投影契约变了。

## 安装

需要可用的 `dsh` CLI。在 **插件** 页选择 **添加插件 → 安装第三方插件** 安装 `dsh-cue`，或在终端执行：

```sh
dsh plugin --profile desktop add dsh-cue
```

其他来源：

```sh
dsh plugin --profile desktop add github:j1n91/dsh-cue   # 从 GitHub 安装
dsh plugin --profile desktop add link:$PWD              # 从本地 checkout 安装
```

更新用 `dsh plugin --profile desktop add dsh-cue@latest`。卸载前先在 **插件** 页停用这一行，再执行 `dsh plugin --profile desktop remove dsh-cue`。

## 权限与数据

- macOS 第一次发通知时会询问权限；授权完成前发出的那一条会被系统丢弃，所以第一条提醒可能收不到。可以到 **系统设置 → 通知 → DeepSeek Harness** 检查。
- 声音、横幅样式、通知中心和锁屏预览由 macOS 决定；插件不设置声音。
- 开启「附带回复摘要」时，摘要随通知进入系统通知中心，也可能出现在锁屏或共享屏幕预览里。关闭只隐藏正文：Host 的本地投影里仍保留清洗后的短摘要，不含完整回复、推理过程或工具参数。插件不向外部服务发送数据。
- 窗口要保持打开（后台或最小化都可以）；应用关闭后收不到通知。

## 不包含

没有通知历史、角标、提示音、Webhook 或手机转发，也没有插件内的勿扰时段。锁屏预览和共享屏幕时是否显示内容，交给 macOS 的专注模式与通知设置。

manifest 里没有平台限制，Windows 和 Linux 可以安装试用，但只在 macOS 上测过。

## 许可

[MITNC-1.0](https://github.com/j1n91/dsh-cue/blob/main/LICENSE)（MIT + NO CLAUDE：排除 Anthropic 及其关联方的源码可用许可，非 OSI 开源）。

dsh-cue 是独立的源码可用社区插件，与 DeepSeek 及 DeepSeek Harness 官方没有任何隶属、合作、背书或授权关系。文中提及的产品名称与商标仅用于说明兼容性，归各自权利人所有。