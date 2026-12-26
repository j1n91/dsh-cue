# dsh-cue

[![npm version](https://img.shields.io/npm/v/dsh-cue?style=flat-square&color=5b7b99)](https://www.npmjs.com/package/dsh-cue)
[![CI](https://img.shields.io/github/actions/workflow/status/j1n91/dsh-cue/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/j1n91/dsh-cue/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-22%20%7C%2024-5f7a8c?style=flat-square)](https://nodejs.org/)
[![License: MITNC-1.1](https://img.shields.io/badge/license-MITNC--1.1-7b8794?style=flat-square)](https://github.com/j1n91/dsh-cue/blob/main/LICENSE)

DeepSeek Harness Desktop 的 macOS 原生通知插件。回合结束、出错，或等你确认、回答、评审时发一条系统通知；点击直达对应会话，不新增界面。

要求 **DeepSeek Harness Desktop `0.4.0` 及以上**（含 `0.4.0-alpha.1` 起的预发布版，不支持 0.3.x）；仅在 macOS 实测，Windows / Linux 可安装试用。

[English](https://github.com/j1n91/dsh-cue/blob/main/README.en.md) · [更新日志](https://github.com/j1n91/dsh-cue/blob/main/CHANGELOG.md) · [架构说明](https://github.com/j1n91/dsh-cue/blob/main/docs/architecture.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-zh-dark.webp">
  <img alt="dsh-cue：macOS 原生通知示例与详情页四项设置" src="https://raw.githubusercontent.com/j1n91/dsh-cue/main/assets/cover-zh-light.webp" width="1280">
</picture>

> 独立社区插件，与 DeepSeek 及 DeepSeek Harness 官方无隶属或合作关系。

## 安装

在 Desktop 中打开 **插件 → 添加插件 → 安装第三方插件**，搜索并安装 `dsh-cue`。

也可以使用 `dsh` CLI 安装、更新或卸载：

```sh
dsh plugin --profile desktop add dsh-cue                # 安装
dsh plugin --profile desktop add github:j1n91/dsh-cue   # 从 GitHub 安装
dsh plugin --profile desktop add link:$PWD              # 链接本地目录
dsh plugin --profile desktop add dsh-cue@latest         # 更新到最新版
dsh plugin --profile desktop remove dsh-cue             # 卸载（先在插件页停用）
```

## 会提醒什么

| 会话状态 | 通知标题 | 通知正文 |
| --- | --- | --- |
| 回合完成 | `<会话> · 已完成` | 最后一段回复的纯文本摘要 |
| 输出达到上限 | `<会话> · 输出达上限` | 同一段摘要 |
| 运行出错 | `<会话> · 出错` | 失败原因 |
| 等待授权 | `<会话> · 等待确认` | 工具名 |
| 等待回答 | `<会话> · 等待回答` | 问题标题 |
| 方案待评审 | `<会话> · 方案待评审` | 无正文 |

点击通知会把窗口带到前台并打开对应会话。每个会话同时只留一条通知：新结果会替换旧的，请求处理完或切回该会话时自动撤回。

## 何时保持安静

- 窗口在前台时默认不提醒（可在设置中关闭）。
- 授权和提问先等 **1.2 秒（1200 ms）**；期间已处理的不提醒。
- 子代理会话默认不提醒（可单独开启）。
- 页面打开前已结束的回合不补发。

## 设置

打开 **插件 → 原生通知 → 设置**，修改后对之后的通知立即生效：

| 选项 | 默认 | 说明 |
| --- | --- | --- |
| 窗口聚焦时保持安静 | 开 | 窗口在前台时跳过通知 |
| 授权与提问的延迟（毫秒） | `1200` | 超过该时间仍未处理才提醒（`0–60000`） |
| 也通知子代理会话 | 关 | 同时作用于回合结果和待处理请求 |
| 附带回复摘要 | 开 | 正文附带最后一段回复的纯文本摘要 |

同一页提供两项自检：

- **发送测试通知**：直接发一条系统通知，用于区分「系统未授权」和「插件与当前 DSH 版本不兼容」。
- **兼容性提示**：若 DSH 升级改变了状态接口、导致收不到回合结束信号，设置页会自动提示。

## 权限与数据

- 首次发送时 macOS 会询问通知权限；授权前的通知会被系统丢弃，第一条可能收不到。可在 **系统设置 → 通知 → DeepSeek Harness** 检查。
- 窗口需保持打开（后台或最小化均可）；应用退出后无法发送通知。
- 提示音、横幅与通知中心样式完全由 macOS 控制，插件不设置声音。
- 开启「附带回复摘要」时，摘要会进入通知中心，并可能出现在锁屏或共享屏幕预览中。关闭该开关只隐藏通知正文；插件本地状态仍只保留一段简短纯文本摘要（不含完整回复、思考过程或工具参数），不向外部发送任何数据。

## 不包含

没有通知历史、角标、自定义提示音、Webhook、手机转发或内置勿扰时段。锁屏与共享屏幕预览请通过 macOS 的专注模式与通知设置控制。

## 许可

[MITNC-1.1](https://github.com/j1n91/dsh-cue/blob/main/LICENSE)（MIT + No Capture：源码可用，排除对公众限制合法研究或 VIP 封闭前沿模型的 AI 实体及其关联方，非 OSI 开源许可）。文中产品名称与商标归各自权利人所有，仅用于说明兼容性。
