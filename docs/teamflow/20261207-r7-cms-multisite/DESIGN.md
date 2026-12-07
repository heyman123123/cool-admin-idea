# DESIGN · CMS 多站点内容管理模块

> 一句话：在 cool-admin 8.x 后台内新增「站点 → 栏目树 → 内容模型 → 多语言文章 → 一级审核发布 / 定时 → 多站分发 → 站点权限 → 对外只读 API」的后台可视化界面。本文件只写前端界面与视觉规范，不动后端、不写宿主 `docs/<role>/`。
> 技术底座：`cool-admin-vue`（Vue 3.5 + Element Plus 2.10.2 + Tailwind 3.4 + @cool-vue/crud 8.x）。所有页面沿用项目既有 CRUD 范式与主题，复用 `--el-*` 语义 token，不引入新设计系统、不新增重型 UI 依赖。

---

## 0. 观感意图（look & feel · 实现级）——下游按此实现，勿凭「好看」自由发挥

**定位**：内部运营中台（admin console），信息密度中高、克制专业、可长时间看表格。**不追求炫技动效**，追求「状态一眼看清、操作一键可达、跨站点不迷路」。

### 0.1 表面处理（surface）
| 元素 | 规格 |
|---|---|
| 内容卡片 / 表单分组 | 背景 `var(--el-bg-color)`；描边 `1px solid var(--el-border-color-lighter)`；圆角 **8px**；**平铺不加阴影**；内边距 16px；组间距 12px |
| 弹窗 `el-dialog` | 圆角 **12px**；阴影 `var(--el-box-shadow-light)`；`padding 20px`；宽度按内容（见各页） |
| 抽屉 `el-drawer` | 右滑；圆角仅左侧 12px；用于「审核预览 / 版本快照 / 分发」 |
| 页面内容区 | 背景 `var(--bg-color)`（= `--el-fill-color-lighter`）；卡片浮于其上形成层次 |
| 主按钮 | 圆角 **5px**；`background var(--el-color-primary)`（默认 `#4165d7`，随主题）；高 32px |
| 次 / 危险按钮 | 一律 `plain`；危险用 `type="danger"`；高 32px |
| 状态标签 `el-tag` | 一律 `effect="plain" disable-transitions`；圆角 **4px**；文字用同色系深色（见 §5.3 映射表）；**min-width 96px + 居中**（最长值「定时待发布」5 汉字 ≈ 65px + padding，96px 保证不换行不挤压） |
| 无渐变 / 无发光 / 无霓虹 | 后台语境，全部单色平面；不使用渐变色块、glow、光晕 |

### 0.2 状态反馈（state feedback · 必须有，不许裸可点）
- **hover**：表格行 `background var(--el-fill-color-light)`；可点图标按钮底色 `var(--el-fill-color-light)`；过渡 `0.2s ease`。
- **active / pressed**：沿用 Element Plus；主按钮按下 `filter brightness(0.92)`。
- **focus-visible（键盘）**：`outline: 2px solid var(--el-color-primary); outline-offset: 1px;` 补 Element Plus 默认不足；表格操作列按钮、图标按钮、站点切换器都必须可见 focus。
- **disabled**：`opacity .6; cursor: not-allowed;` 且不触发点击。
- **提交类 loading**：按钮内 loading 态、禁用重复提交；保存成功 `ElMessage.success`。
- **状态流转 flash**：审核台/列表审核通过或驳回后，该行背景 `var(--el-color-success-light-8)`（或 danger）一次性 600ms 渐隐，明确「刚发生了什么」。
- **越权 403**：请求被拒时不做静默失败，`ElMessage.error('无权访问该站点内容')` 并留在当前页。

### 0.3 动效与空状态（motion & empty）
- 弹窗 `fade + scale(0.96→1)` 默认；抽屉右滑 `0.3s`；语言 tab 切换不做横向滑动动画（直接切换，避免长表单抖动）。
- 列表加载：`v-loading`；首屏可选 `el-skeleton`（3 行）骨架。
- **空状态**：`el-empty` + 一句说明 + **一个主 CTA**（如「站点」空 → 「+ 新建站点」；「栏目」空 → 「+ 新建栏目」；「审核台」空 → 文案「暂无待审内容 🎉」不放按钮）。
- 错误态：保留上次数据不白屏 + 顶栏 `ElMessage.error`；提供「重试」按钮。
- 过渡统一 `0.2s ease`，不使用弹跳 / 长时缓动。

### 0.4 排版角色（typography）
- 中文优先，系统字体栈：`-apple-system, "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`。
- 页面标题 16px / 600；卡片小标题 14px / 600；正文 14px / 400 / 行高 1.5；次要说明 13px `--el-text-color-secondary`；表格正文 13px。
- **数字对齐**：版本号、计数、定时时间、ID 一律 `font-variant-numeric: tabular-nums`（等宽数字），列内右对齐。
- 字重不超过 700；不用斜体。

### 0.5 本产品反模式（anti-patterns · 明确禁止）
1. ❌ 平铺无边框、无分组、无留白的裸矩形堆叠——每个信息块必须有卡片/分割线/间距三重之一区分。
2. ❌ 可点元素（表格操作列、图标按钮、站点切换器）无 hover / 无 focus 反馈。
3. ❌ 同一语义状态用不同颜色表达（如「已发布」有的绿有的蓝）——状态色**只认 §5.3 一张映射表**。
4. ❌ **站点切换器被藏起来**——每个 CMS 页顶部必须有、且清晰显示当前站点名（跨站操作是本模块最大迷路点，AC-13/14 的界面防线）。
5. ❌ 长字段（正文摘要、SEO description）挤单列硬截断而无 `showOverflowTooltip` / 展开——至少给 tooltip。
6. ❌ 审核、分发等跨站操作弹窗内不提示「当前站点 / 目标站点」，让用户盲操作。
7. ❌ 状态只用颜色区分——`el-tag` 必须带文字（色盲可达）。

---

## 1. 页面与信息架构（IA）

前端模块根：`cool-admin-vue/src/modules/cms/`（views / components / config.ts / locales / index.ts），路由前缀 `/cms`，菜单挂在「内容管理」一级下。

| # | 页面 / 组件 | 路由 | 核心职责 | 对应 AC |
|---|---|---|---|---|
| P1 | 站点管理 | `/cms/site` | 站点增删改查、`siteCode`、`defaultLang`、`langs`、站点级 SEO 默认、启停 | AC-1/2、AC-15、AC-19 |
| P2 | 栏目管理 | `/cms/channel` | 左树（按站点过滤）+ 右 CRUD；拖拽改 parentId/orderNum；启停/显隐；多语言 | AC-3、AC-15、AC-16 |
| P3 | 内容模型 | `/cms/model` | 字段设计器（11 种类型）+ 实时表单预览 | AC-4 |
| P4 | 文章管理 | `/cms/article` | 列表（站点/栏目/状态/语言/关键字）、行操作、批量 | AC-2、AC-6、AC-9、AC-13 |
| P5 | 文章编辑 | `/cms/article/edit` | 语言 tab、富文本、封面/多图、按模型动态字段、每语言 SEO、保存/提交审核 | AC-4/5、AC-15、AC-16 |
| P6 | 审核台 | `/cms/review` | 待审核列表 + 审核抽屉（预览/通过/定时发布/驳回） | AC-6/7、AC-10/11 |
| P7 | 站点用户授权 | `/cms/site-user` | 用户↔站点授权（`cms_site_user`） | AC-14、AC-20 |
| C1 | 站点切换器（全局组件） | — | CMS 各页顶部，切换当前站写 `x-cms-site-id` | AC-13、AC-14 |
| C2 | 分发弹窗 | — | 从 P4/P5 触发，多选目标站点 + 目标栏目 + 覆盖 SEO | AC-13 |
| C3 | 版本历史抽屉 | — | 文章 `cms_article_version` 快照列表与预览 | AC-8 |
| C4 | 状态标签（共享） | — | 状态机 7 态的 tag 映射（§5.3） | AC-6~AC-12 |

**跨页全局约定**：`C1 站点切换器`固定在每个 CMS 页顶部 toolbar 左侧，切换后该页所有列表/下拉按 `siteId` 重查；非超管只见授权站点；超管可切「全部站点」聚合视图（列表加「站点」列）。

---

## 2. 关键页线框（布局 / 组件 / 状态）

### P1 站点管理 `/cms/site`
```
┌ 站点切换器(超管:全部站点) ────────────────┐
│ [刷新][新增站点][批量删除]      [搜索名称] │  ← cl-row 工具条
├──────────────────────────────────────────┤
│ 名称 | siteCode | 默认语言 | 启用语言 | 状态 | 排序 | 操作 │ ← cl-table
└──────────────────────────────────────────┘
新增/编辑弹窗（width 640px，labelWidth 110px）：
  站点名称*、siteCode*（唯一，编辑禁用改）、域名、
  默认语言*(select)、启用语言*(多选 tags)、启用状态(switch)、排序、
  ── 站点级 SEO 默认（折叠面板）──
  title / keywords / description / canonical / robots  （多语言时可提示「默认语言生效」）
```
- 状态：空 →「+ 新建站点」；`siteCode` 重复 → 行内校验红字；删除前二次确认并提示「将影响该站全部栏目/文章」。

### P2 栏目管理 `/cms/channel`
```
┌ [当前站点 ▾] ─────────────────────────────┐
├ 左：栏目树(220px) ─┬ 右：栏目 CRUD ───────┤
│ ▸ 首页            │ 工具条：刷新/新增/删除 │
│ ▾ 新闻            │ 表格：名称|code|排序|  │
│    - 公司动态     │   启用|显示|操作       │
│    - 行业新闻     │                        │
└───────────────────┴────────────────────────┘
```
- 树：`cl-view-group` + `cl-table` 的 `toTree()`；拖拽改 `parentId/orderNum`，拖拽后 toast「已移动」；**树节点提供「上移/下移/升级/降级」右键菜单**作为键盘/触屏无障碍替代。
- 编辑：上级(树 select, checkStrictly)、code（站点内唯一）、名称、排序、图标、启用(switch)、显示(switch)、SEO（多语言折叠）。多语言用 tab（`channel_lang` 存名称/SEO）。

### P3 内容模型 `/cms/model`
```
┌ 左：字段列表（可拖拽排序） ┬ 右：实时表单预览 ┐
│ 字段名 | 标识 | 类型 | 必填 │  （按当前字段配置   │
│ [+ 添加字段]              │   渲染 el-form）    │
└───────────────────────────┴────────────────────┘
字段编辑器一行：字段名*、标识*(英文,唯一)、类型*(select:
  text/textarea/number/select/radio/checkbox/date/datetime/image/images/editor)、
  必填(switch)、默认值、选项(select/radio/checkbox 时展开：label=value 多行)
```
- 类型为 image/images → 使用 `cl-upload`；editor → `editor-wang`；选项类 → 显示「选项配置」子面板。
- 预览右侧随字段增删实时渲染，所见即所得。空字段名/标识非法 → 行内红字，保存禁用。

### P4 文章管理 `/cms/article`
```
┌ [当前站点 ▾]  栏目▾  状态▾  语言▾   [搜索标题] [刷新][新增][批量删除] ┐
├──────────────────────────────────────────────────────────────┤
│ 标题 | 站点 | 栏目 | 状态(tag) | 语言 | publishedAt | 更新时间 | 操作 │
│ 操作列: 编辑 | 提交审核 | 下线/重发布 | 分发 | 版本 | 删除          │
└──────────────────────────────────────────────────────────────┘
```
- 状态筛选下拉 = §5.3 枚举；每行状态用共享 `C4` tag。
- 行操作按角色/状态显隐（草稿可「提交审核」；已发布可「下线」；已下线可「重发布」）；内容编辑看不到发布类按钮（AC-20）。

### P5 文章编辑 `/cms/article/edit?id=`
```
┌ 顶栏：← 返回 | 标题(只读内联编辑) | 站点tag | 栏目 | 状态tag |   [保存草稿][提交审核][发布设置 ▾][分发] ┐
├ 语言 tab： 中文 | English | + （缺译标灰点）───────────────────────────────┤
│ 左主栏(8/12)：                                                           │
│   标题 / 副标题 / 摘要 / 正文(editor-wang 富文本) / 封面图(cl-upload)      │
│   / 多图(images) / 按内容模型动态字段区                                     │
│ 右侧栏(4/12) 卡片：SEO（当前语言：title/keywords/description/canonical/robots）│
└──────────────────────────────────────────────────────────────────────────┘
```
- 语言 tab 切换 = 切 `article_lang` 行；**各语言独立保存，切 tab 不清空**（正面验证反面目标 3）。
- 「发布设置」抽屉：定时发布 `scheduledPublishAt`（el-date-picker datetime，disable 过去时间）、定时下线 `scheduledOfflineAt`；仅审核角色可见。
- 保存草稿走 `保存`；提交审核走状态机；长正文用富文本工具栏，XSS 由后端白名单兜底（界面不渲染 `<script>`）。

### P6 审核台 `/cms/review`
```
┌ [当前站点 ▾]  待审核列表 ─────────────────────────────┐
├ 左列表(360px)：标题 / 栏目 / 提交人 / 提交时间        │
│ 右抽屉：预览正文(只读富文本) + SEO + 语言切换          │
│        底部操作：[驳回][通过][通过并定时发布]           │
└──────────────────────────────────────────────────────┘
```
- 「通过」→ 立即发布（status→2）；「通过并定时」→ 选时间→ status 5；「驳回」→ 弹出填 `reviewRemark`（必填）。
- 审核抽屉内切换语言可对照各语言版本再决定。

### P7 站点用户授权 `/cms/site-user`
```
┌ [刷新][新增授权]   [搜索用户] ┐
│ 用户 | 站点 | 角色(编辑/审核/管理员) | 操作 │
```
- 新增 = 选用户(`cl-select user`) + 多选站点 + 角色；同一用户对同站点唯一。

### C1 站点切换器（关键组件）
```
[🌐 当前站点：主站 ▾]  （超管多「全部站点」项）
```
- `el-select` filterable，min-width **220px**，站点名超长 ellipsis + tooltip；切换写 `localStorage['cms:siteId']` 与请求头 `x-cms-site-id`，触发 `mitt.emit('cms.site.change')` 让当前页刷新；**当前站点名必须常显**，不折叠成图标。

### C2 分发弹窗
- 目标站点多选 + 每站目标栏目 select（各站栏目树独立，AC-13）+ 「覆盖 SEO」开关；提交后 toast「已分发到 N 个站点」。

### C3 版本历史抽屉
- 表格：版本号(tabular-nums) / 动作 / 操作人 / 时间 / 查看快照；快照用只读富文本预览。

---

## 3. 交互与动效要点
- 站点切换：`el-select` 变更 → 全页 loading 重查；切换后所有下拉（栏目/语言）刷新，避免残留旧站数据。
- 栏目树拖拽：drag hover 目标节点高亮 `--el-color-primary-light-8`，落点指示横线 2px primary；失败回滚原位 + toast。
- 审核操作后：行/卡片 flash（§0.2），列表自动刷新，保持当前筛选。
- 表单校验：失焦 + 提交时统一校验，错误字段滚动到可视 + focus。
- 破坏性操作（删除站点/批量删除）：`ElMessageBox.confirm` 二次确认，红色主按钮。
- 定时时间：未来时间才可提交，过去时间禁用 + 提示；界面显示「将于 YYYY-MM-DD HH:mm 自动发布」。

---

## 4. 视觉规范（设计 token · 全部复用现有）

### 4.1 颜色（Element Plus 语义 token，不硬编码色值）
- 主色：`var(--el-color-primary)`（默认 `#4165d7`，可被主题插件覆盖，界面不写死）。
- 成功 `--el-color-success`、警告 `--el-color-warning`、危险 `--el-color-danger`、信息 `--el-color-info`。
- 文本：主 `--el-text-color-primary`、常规 `--el-text-color-regular`、次要 `--el-text-color-secondary`、占位 `--el-text-color-placeholder`。
- 背景：页面 `--el-fill-color-lighter`、卡片/弹窗 `--el-bg-color`、hover `--el-fill-color-light`、表头 `--el-fill-color-light`。
- 描边：`--el-border-color`、浅描边 `--el-border-color-lighter`。
- 深色模式：Element Plus `html.dark` 已接入，所有 token 自动翻转；自定义块（状态 tag 底色）用 `-light-8/-light-9` 变量，保证深色下对比度。

### 4.2 字体
系统字体栈（§0.4）；字号阶梯 13 / 14 / 16 / 20；行高 1.5；数字 `tabular-nums`。

### 4.3 间距 / 圆角 / 阴影（4-8 网格）
- 间距：4 / 8 / 12 / 16 / 24（Tailwind `gap-1/2/3/4/6`）；卡片内 16px，组间 12px。
- 圆角：按钮/输入 **5px**（`--el-border-radius-base`）、tag 4px、卡片 8px、弹窗 12px。
- 阴影：仅浮层（弹窗/抽屉/下拉）用 `--el-box-shadow-light`；平铺卡片不用阴影，靠描边分层。
- 表格：行高 48px；操作列 `fixed:right`；长文本列 `showOverflowTooltip`。

### 4.4 几何自洽（有界形状内放文字，按最长值校验）
- 状态 tag `min-width: 96px`：最长「定时待发布」5 汉字(≈65px)+左右 padding 16px ≈ 81px < 96px，不换行；7 态统一 96px。
- 站点切换器 `min-width: 220px`：容纳「🌐 当前站点：<站点名> ▾」，站点名 ellipsis，超出 tooltip。
- 版本号列固定 `width: 90px`、右对齐、tabular-nums（版本号 ≤ 9999 足够）。
- 文章编辑两栏：主栏 8/12、右栏 4/12，最小工作宽 1280px 下右栏 ≥ 300px，SEO textarea 不被压到 < 200px。

---

## 5. 状态机与组件映射

### 5.1 状态枚举（PRD §5，前后端一致）
`0 草稿 / 1 待审核 / 2 已发布 / 3 已下线 / 4 已驳回 / 5 定时待发布 / 6 定时待下线`

### 5.2 状态机（界面按钮显隐依据，勿在 UI 里自造非法流转）
草稿(0)/已驳回(4) —提交审核→ 待审核(1) —通过→ 已发布(2)｜—通过+未来时间→ 定时待发布(5)｜—驳回→ 已驳回(4)；
定时待发布(5) —到点→ 已发布(2)｜—取消→ 待审核(1)；
已发布(2) —下线→ 已下线(3)｜—设定时下线→ 定时待下线(6)；
定时待下线(6) —到点→ 已下线(3)｜—取消→ 已发布(2)；
已下线(3) —重新发布→ 已发布(2)。

### 5.3 状态标签色映射（唯一来源，全站统一）
| 状态 | 码 | tag type | 说明 |
|---|---|---|---|
| 草稿 | 0 | `info` | 灰 |
| 待审核 | 1 | `warning` | 橙 |
| 已发布 | 2 | `success` | 绿 |
| 已下线 | 3 | `info`（plain，稍深） | 灰 |
| 已驳回 | 4 | `danger` | 红 |
| 定时待发布 | 5 | `primary` | 蓝 |
| 定时待下线 | 6 | `warning`（plain，描边） | 橙 |

### 5.4 组件复用清单
`cl-crud / cl-row / cl-flex1 / cl-table / cl-upsert / cl-add-btn / cl-refresh-btn / cl-multi-delete-btn / cl-search-key / cl-view-group / cl-select(树/用户) / cl-upload / cl-upload-space / editor-wang / el-tabs / el-tag / el-drawer / el-dialog / el-empty`。不新增 UI 依赖。

---

## 6. 无障碍要点（WCAG 2.2 AA 底线）
- 所有图标按钮（`cl-svg`/el-icon）配 `aria-label` + `title`；纯图标操作不可无文字标签。
- 状态**不只靠颜色**：tag 始终带文字；对比度正文 ≥ 4.5:1（`--el-text-color-regular` on `--el-bg-color`）。
- 键盘可达：表格操作按钮、站点切换器、语言 tab 均可 Tab 聚焦，**focus-visible 可见**（§0.2）。
- 栏目树拖拽须有键盘/按钮替代（右键「上移/下移/升级/降级」），不强制鼠标拖拽才能用。
- 弹窗/抽屉焦点陷阱 + Esc 关闭（`el-dialog`/`el-drawer` 自带），打开后焦点首落内容区。
- 表单 label 与控件关联（Element Plus 默认），必填项 `*` + `aria-required`。
- 语言 tab 用 `el-tabs`（自带 role=tablist/aria-selected），缺译 tab 用文字「(缺译)」而非仅灰点。

---

## 7. 响应式与适配
- 内部后台，主工作宽 1280–1920；≤1280 时表格横向滚动、文章编辑两栏收为上下堆叠（右栏 SEO 落到正文下方）。
- 沿用 cool-admin h5 能力但不作为本次验收重点；移动端保证列表可读、按钮可点（≥ 32px 点击区）。

---

## 8. 落地提示（供技术/开发阶段对齐，不含实现）
- 前端新增模块路径：`cool-admin-vue/src/modules/cms/`；页面 `views/*.vue`，共享组件 `components/`（站点切换器、分发弹窗、版本抽屉、状态 tag）。
- 状态 tag、状态机按钮显隐、栏目树操作建议抽为共享组件/常量，避免各页重复且色映射走样。
- 所有请求经 `service.cms.*`；站点切换器统一注入 `x-cms-site-id`，页面不自拼 header。
- 语言 tab 与动态字段必须接后端 `article_lang` / 模型 `fields` 的真实结构，不做前端臆造的字段。
