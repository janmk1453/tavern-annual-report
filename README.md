# 2026 年度报告（酒馆扩展）

把这一年在酒馆里的聊天记录，做成一本可以翻阅的《2026 · 平行世界通行报告》。

<p align="center"><img src="preview/preview-0.png" width="240" alt="封面"> <img src="preview/preview-1.png" width="240" alt="宇宙星图"> <img src="preview/preview-12.png" width="240" alt="片尾"></p>

- 独立扩展：不依赖其他扩展（包括 Api-Usage），不读写它的数据。
- 兼容 SillyTavern（ST）与 TauriTavern（TT）。
- 报告计算全部在浏览器本地完成，聊天数据不上传；仅在启动时通过酒馆接口静默检查 `main` 分支更新。

## 安装

1. 推荐在酒馆的「扩展程序 → 管理扩展程序」里用 Git 安装 `https://github.com/janmk1453/tavern-annual-report`（ST 与 TT 均支持）；也可以把仓库 `git clone` 到酒馆用户扩展目录：
   - SillyTavern：`data/<你的用户>/extensions/tavern-annual-report/`（默认用户即 `data/default-user/extensions/`）
   - TauriTavern：其用户数据目录下对应的用户扩展目录
   - 目录名随意，扩展会从自身加载路径识别目录；但必须是带 `.git` 的 Git 仓库才能使用自动更新。
2. 刷新酒馆页面（或重启酒馆）。
3. 打开报告：顶部 Extensions（扩展）菜单里的「✦ 2026 年度报告」，或扩展设置面板里的「打开报告」按钮。

扩展不需要任何服务端改动，也没有额外依赖；`dev/`、`package.json` 只用于开发调试，可以不复制。手动复制文件夹（没有 `.git`）时不会提示或执行自更新，请改用扩展管理安装或手动更新。

## 使用

- 共 13 页，从封面一路翻到片尾：封面 → 宇宙星图 → 世界线重选 → 穿越时刻表 → 模型 → token → 尘世闲游 → 记忆与遗忘 → 你的化身 → 角色与内心戏 → 联合宇宙 → 年度成就 → 片尾。
- 翻页方式：左右滑动 / 鼠标滚轮（一页到底后再滚才翻页）/ 键盘 ← → ↑ ↓ PageUp PageDown / 底部左右箭头 / 顶部圆点 / 触屏横向拖动。移动端顶栏自动换成两行，13 个进度点显示在标题与按钮下方。
- 第一次打开会读取这一年（默认 2026 年）的聊天记录并聚合，有加载进度；结果缓存 12 小时，右上角依次是分享、重新统计、关闭三个按钮，重新统计可以强制重新生成；Esc 关闭。
- 星图页的星球会呼吸闪烁与缓慢漂浮，点选任意星球即可查看该角色/群聊的年度档案，被选中的星球带一圈实线呼吸光环，默认选中今年最常玩的角色卡。
- 第 3 页（重选世界线）与第 5 页（模型）各展示前 5 名榜单，窄屏下也会把 5 条榜单压缩进一屏。
- 第 6 页把 token 换算成「折算文字（对比《红楼梦》）」与「1M 上下文窗口」两张类比卡；第 10 页把角色输出总字数换算成《三体》三部曲的相当于几遍。角色与你的最长一条发言、金句都从原消息中段截取，避免只看到开头。
- 片尾可以「自定义分享卡」：进入编辑页，展开「年度称号」后可从今年已获得的称号中单选一个印上卡片，也可勾选自定义用户名、年度关键词（可逐个勾选要展示的关键词，带出现次数）、最活跃角色卡、最常用的模型、年度成就（可逐个勾选要展示的奖章）、结尾寄语（可自行填写），以及 6 项年度数据（世界数、消息数、重roll次数、会话数、活跃天数、总计token数）。桌面端左右分栏、移动端上下排列，实时预览；点「保存长图」导出 1080px 宽的 PNG（高度随内容自动延展），另可一键恢复默认。页脚带有 `2026 · SillyTavern/TauriTavern · 年度报告 · tavern-annual-report` 与 GitHub 标志。
- 第 12 页「年度成就」只展示今年已经点亮的徽章，底部展示今年第一条与最后一条你亲手发送的消息，不列出未达成的成就和称号；已获得的奖章与称号可在自定义分享卡中挑选上卡片。
- 全部数据来自酒馆本地聊天文件：消息、日期、字数、swipe 次数、模型、api 来源、token 估算、生成耗时、reasoning、首字延迟、prompt cache 等。片尾底部注明估算口径、数据不外传与统计仅供娱乐。
- 模型统计会先合并渠道标签（如 `[OR]`）、参数后缀（如 `?provider=…`）与厂商前缀（如 `deepseek-ai/`）再按模型去重；模型覆盖率按非用户消息（角色回复与系统生成内容）计算；接入来源取自每条回复的 `extra.api`，即酒馆当时使用的 API 类型，第三方中转的 Custom 接口只会记为 `custom`，无法区分具体中转商；统计只包含每条消息当前选中的那一版回复。
- token 来自酒馆记录的估算值，不等于真实账单；prompt cache 只有 TT 记录；首字延迟只有 ST 记录。
- 片尾只展示频率最高的年度关键词，并附累计 token、使用模型数、活跃天数、累计生成耗时四项速览；底部是 GitHub 图标与「项目仓库」文字链接，指向 https://github.com/janmk1453/tavern-annual-report ；分享卡底部那行信息靠右对齐。

## 自动检查更新

- 每次启动酒馆或刷新页面后，扩展会静默调用酒馆的扩展管理接口，确认本扩展在 `main` 分支上是否落后（只检查 `main`，不检查 `dev`）。
- 已是最新、非 `main` 分支、非 Git 安装、接口不可用或网络失败都完全静默：不弹提示、不写控制台、不显示按钮。
- 只有确认 `main` 有新提交时，扩展设置面板的「2026 年度报告」卡片里、`打开报告` 左侧才会出现「更新」按钮。点击后调用酒馆的 `/api/extensions/update` 拉取最新提交，成功后自动刷新页面；失败时按钮变为「更新失败，重试」。
- 检查更新只调用本地酒馆接口（由酒馆去访问 GitHub 获取 `main` 信息），不会把聊天数据发送到任何地方。

## 目录

```
manifest.json      扩展清单
index.js           扩展入口（扩展菜单 + 设置面板 + 启动时更新检查）
style.css          全部界面样式（含动画与响应式）
src/util.js        格式化与日期工具
src/collect.js     调用酒馆本地接口读角色/群聊/聊天文件
src/aggregate.js   按 2026 年聚合统计（buildReport）
src/charts.js      SVG/HTML 图形：星图、热力图、词云、分支、Q 版星球、时刻钟、环形、仪表盘、柱图、星团
src/report.js      报告渲染、翻页交互、缓存、分享卡与自定义分享卡编辑页
src/update.js      启动时静默检查 main 更新、调用酒馆接口自更新
AGENTS.md          仓库约定：所有更新先进入 dev，再合并到 main
assets/            内置背景图（NASA 公有领域素材，见下）
dev/               开发用：模拟数据、测试、演示页、静态服务器
```

## 素材来源与许可

三张背景图来自 NASA 图片库（images.nasa.gov），属 NASA 公有领域内容，依据 NASA Media Usage Guidelines 使用，仅作装饰，不代表 NASA 对本扩展的认可或背书。

- `assets/carina.jpg`：James Webb Space Telescope NIRCam Image of the “Cosmic Cliffs” in Carina Nebula（NASA, ESA, CSA, STScI）— https://images.nasa.gov/details/carina_nebula
- `assets/deepfield.jpg`：Hubble Deep Field Image Unveils Myriad Galaxies Back to the Beginning of Time（NASA/STScI）— https://images.nasa.gov/details/PIA12110
- `assets/pillars.jpg`：Hubble Goes High Def to Revisit the Iconic “Pillars of Creation”（NASA, ESA, and the Hubble Heritage Team, STScI/AURA）— https://images.nasa.gov/details/GSFC_20171208_Archive_e000842

已为网页使用重新缩放并压缩为 JPEG，未改变画面内容。

## 开发与自测

- 分支流程：**所有更新必须先进入 `dev` 分支，验证通过后再合并到 `main`**；发布与自动更新只认 `main`。详见 [AGENTS.md](AGENTS.md)。
- `node dev/test.mjs`：对聚合逻辑做模拟数据断言（不需要酒馆）。
- `node dev/test-update.mjs`：对更新检查、分支限制、静默失败与自更新逻辑做模拟断言（不需要酒馆）。
- `node dev/test-year.mjs`：验证跨年边界、2027 年打开时仍只统计 2026 年数据、时间格式解析与跨年缓存失效。
- `node dev/serve.mjs 8791` 启动静态服务器，打开 `http://127.0.0.1:8791/dev/demo.html`（`#0`～`#12` 直接跳到对应页），用假数据渲染整份报告。

## 已知限制

- 报告固定统计 2026 年：统计范围由 `src/report.js` 的 `YEAR` 决定，不跟随当前年份；2027 年及以后打开仍统计 2026 年（可用 `globalThis.__AR2026_YEAR__` 覆盖）。
- 只读 `data/` 下的角色与群聊；不读酒馆自带的全时累计统计。
- 规则的文字模板生成，没有调用任何 AI。
- 界面为暖色星空风格：每页「一句重点数据 + 一张大图形 + 少量胶囊标签与最多前五名榜单」，图形全部由本地 SVG 实时绘制。

## 开源协议

本项目采用 **MIT + NO CLAUDE License (MITNC-1.0)**（SPDX：`LicenseRef-MITNC-1.0`），完整条款见 [LICENSE](LICENSE)。
