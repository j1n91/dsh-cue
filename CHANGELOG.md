# 更新日志

记录 `dsh-cue` 的所有重要变更。格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [0.4.1] - 2026-12-26

### 变更

- 许可协议由 [MITNC-1.0](https://github.com/the-shop/mitnc/blob/v1.1/versions/MITNC-1.0/LICENSE) 升级至 [MIT + No Capture License (MITNC-1.1)](https://github.com/the-shop/mitnc/blob/v1.1/LICENSE)：将排除规则从点名 Anthropic 改为基于行为的通用条款（限制合法研究或 VIP 封闭前沿模型的 AI 实体及其关联方，含 30 天公开纠正恢复条款）；已发布的 `0.3.0`–`0.4.0` 仍按 `MITNC-1.0` 提供，`0.2.1` 及更早版本仍按 MIT 提供。
- 同步更新 `LICENSE`、中英文 README 徽章与说明及 `manifest` 校验测试。

### 维护

- 合并 `client.js` 中重复的 `listStyle` 与 `pageStyle` 定义（行为不变）。

## [0.4.0] - 2026-12-26

### 变更

- 最低支持版本调整为 DeepSeek Harness Desktop `>=0.4.0-alpha.1`（含 `0.4.0` 预发布与正式版），不再支持 `0.3.x`。通知与设置行为不变。

### 文档与视觉

- 重设计 4 张 README 封面图与 2 张插件详情预览图（`640×300`）：改用本机开源字体、平铺中性底色与无装饰排版，直接展示四项设置与两类通知示例，并消除英文标题截断。
- 重写中英文 README、商店简介与架构说明：统一章节顺序、补充代码结构与数据流速览，去掉冗余描述。
- 更新 `manifest` 测试以校验 `engines.dsh` 下界。

## [0.3.4] - 2026-12-24

### 文档

- 精简中英文 README，移除重复的版本说明和过细的实现参数，配置入口更新为详情页「设置」标签。

## [0.3.3] - 2026-12-24

### 变更

- 配置入口从组件行内（`plugins.row.config`）移至插件详情页「设置」标签（`plugins.bundle.config`），打开详情页即可直接修改四项设置；表单通过 `configForms.get('dsh-cue')` 读写共享配置，未保存过配置时显示 schema 默认值。
- **升级提示**：组件 row id 由 `native-notifications` 改为与包名一致的 `dsh-cue`（详情页插槽匹配所需），旧版用户的四项设置会恢复默认一次。

## [0.3.2] - 2026-12-24

### 修复

- 将 `@deepseek-ai/schemastery` 与 `zod` 从 optional peer 移入 `dependencies`，修复 pnpm 未安装这两个包时 `index.js` 因 `ERR_MODULE_NOT_FOUND` 无法加载的问题（与 DSH 自带插件声明方式一致）。

## [0.3.1] - 2026-12-24

### 变更

- `engines.dsh` 从 `^0.3.0-rc.1` 放宽为 `>=0.3.0-rc.1`，避免 `0.4.0-alpha.1` 被版本检查跳过整个组合包；同时对照 `0.4.0-alpha.1` 源码复核了全部用到的宿主接口。
- 客户端 `inject` 中的关联服务键从 `uiSession.sessionStatus` 改为 `uiSession:sessionStatus`，对齐 0.4 起 Cordis 的冒号分隔约定。

### 文档

- 同步中英文架构说明中的适用版本与 `0.4.0-alpha.1` 接口复核结果。

## [0.3.0] - 2026-12-20

### 变更

- 许可协议由 MIT 改为 [MIT + NO CLAUDE License (MITNC-1.0)](https://github.com/the-shop/mitnc)：源码可用，但排除 Anthropic, PBC 及其关联方与相关模型/产品；已发布的 `0.2.1` 及更早版本仍按 MIT 提供。
- 更新 `LICENSE`、`package.json`（`license: "SEE LICENSE IN LICENSE"`）、中英文 README 徽章与说明、`manifest` 校验及架构文档。

## [0.2.1] - 2026-12-17

### 变更

- 重绘 `icon.svg`、4 张 README 封面图与 2 张插件详情预览图，详情预览补上测试通知按钮与状态，并统一 32 px 安全边距。
- 精简中英文 README，补充权限、数据边界与 `0.3.0-rc.4` 核对记录；中文 README 对齐 DSH 中文界面标签。
- 图标改为仅通过 `exports["./icon"]` 导出，移除 `package.json` 顶层重复的 `icon` 字段；`package.json` 描述改为英文。
- `locale/*.json` 的描述补齐出错、输出达上限与方案评审场景。

## [0.2.0] - 2026-12-15

### 变更

- **升级提示**：组件 `id` 由 `dsh-cue` 改为 `native-notifications`，与行内配置键保持一致；升级后旧版用户的四项设置会恢复默认一次。
- 插件详情预览图与 GitHub README 封面图分离：详情图改为固定 `640×300` 自包含 SVG（内嵌 2x WebP，无脚本、样式、文本或外部引用），命名为 `docs/DETAIL.md` → `docs/preview.svg` 与 `docs/DETAIL.zh.md` → `docs/preview.zh.svg`，并删除旧预览文件。
- 精简 `locale/*.json` 文案并更新 `manifest` 测试（预览 SVG 尺寸/自包含/体积 `< 1 MiB` 校验、英文 sentence case 与句末标点校验）。

## [0.1.6] - 2026-12-15

### 变更

- 重绘 `icon.svg`（`36×36` 胶囊气泡与圆点），重做零依赖渲染脚本 `scripts/render-covers.mjs` 并重新导出 4 张双语深浅封面图与 2 张详情预览图；运行时通知逻辑不变。
- 同步架构文档版本号并补充封面图 GitHub Raw 路径校验说明。

## [0.1.5] - 2026-12-15

### 修复

- 投影新增 `closed` 字段区分回合进行中与已结束（含 `stopped` / `aborted`），修复运行中回合被中止后下一回合通知被误吞的问题（`stateVersion` 升至 3）。
- `connection/reset` 重连时保留已观察到的在飞回合追踪与已处理回合记录，防止历史重播和漏报。
- 收紧 Markdown `__` 粗体正则，避免误删 `snake__case__name` 等标识符；截断按「句末 → 分句符 → 空格」优先级选边界。

### 新增

- **投影缺失自检**：会话从运行变为结束后若仍缺失 `dshCue`，500 ms 后复查一次；确认缺失则控制台警告一次并在设置区提示，收到任意 cue 后自动清除。
- **发送测试通知**：设置区新增按钮，可直接触发系统授权并发送测试通知，即时反馈发送结果；非 macOS 平台显示未实测提示。

### 测试与文档

- 补充中止/重连/清洗/自检/测试按钮单测与固定种子随机交错仿真测试 `test/dst.test.js`（套件增至 94 项）。
- 重写中英文 README（`flat-square` 徽章、深浅 `<picture>` 封面、数据边界与免责声明）并同步架构文档。

## [0.1.4] - 2026-12-14

### 变更

- 改为从 Host 全局控制流写入的会话列表快照读取 `dshCue`，不再持有会话引用或等待 400 ms settle 窗口。
- 投影状态改为只保存清洗截断后的短摘要（≤ 180 Unicode code points）与失败信息，`stateVersion` 升至 2。
- Host `apply` 改为 `async` 并 `await` 投影注册，避免注册失败却静默激活。
- 配置写入不再固定旧 revision，避免连续点击丢写；待处理交互也遵守子代理开关；`uiWorkspace` 改为可选依赖；表单控件补齐 `aria-labelledby` / `aria-describedby`。

### 文档与工程化

- 新增中英文单图详情文档（`docs/DETAIL.md` / `docs/DETAIL.en.md`），预览图改用 WebP 减小 npm 包体积。
- CI 改为 Node 22 / 24 矩阵；测试增至 78 项。

## [0.1.3] - 2026-12-14

### 修复

- 测试脚本改为 `node --test "test/*.test.js"`，修复 Node 22 无法直接传目录参数的问题。
- README 顶部改为单行纯文本链接，避免插件详情页中徽章竖排堆叠。

### 文档与工程化

- 架构说明拆分为中英双语（`docs/architecture.md` / `docs/architecture.en.md`）。
- CI 升级至 `actions/checkout@v5` 与 `actions/setup-node@v5`。

## [0.1.2] - 2026-12-14

### 修复

- 结束回合 settle 窗口放宽至 400 ms，降低尾帧晚到时的漏报风险。
- 收紧 HTML 标签清洗正则，保留 `x < 10 且 y > 20` 等比较表达式；中文截断边界补上 `！` 与 `？`。
- 加固配置表单对缺失 `form.state` 的处理，卸载时解绑 `connection/reset` 监听。

### 测试与文档

- 新增 `index.js`、行内表单与版本号同步校验单测（共 75 项），并加入 GitHub Actions CI。
- 重构中英文 README，补充通知预览图与锁屏预览隐私提示，同步架构文档。

## [0.1.1] - 2026-12-13

### 变更

- 中文版成为主 `README.md`，英文版移至 `README.en.md` 并互相链接；两份 README 增加架构说明入口。
- 仅文档与元数据变更，无运行时代码改动。

## [0.1.0] - 2026-12-13

首个公开版本（在 macOS + DeepSeek Harness `0.3.0-rc.1` 实测）。

### 新增

- 支持 6 类提醒：回合完成、输出达上限、运行出错、等待授权、等待回答、方案待评审。
- 每个会话最多保留一条通知，新结果替换旧通知；切回会话或处理请求后自动撤回；点击通知唤起窗口并打开会话。
- 窗口聚焦时默认安静，授权与提问有 1.2 秒宽限，正文去除 Markdown 并在自然边界截断。
- 提供四项实时设置（跟随界面语言），零构建、无额外运行时依赖。

[0.4.1]: https://github.com/j1n91/dsh-cue/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/j1n91/dsh-cue/compare/v0.3.4...v0.4.0
[0.3.4]: https://github.com/j1n91/dsh-cue/compare/v0.3.3...v0.3.4
[0.3.3]: https://github.com/j1n91/dsh-cue/compare/v0.3.2...v0.3.3
[0.3.2]: https://github.com/j1n91/dsh-cue/compare/v0.3.1...v0.3.2
[0.3.1]: https://github.com/j1n91/dsh-cue/compare/v0.3.0...v0.3.1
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
