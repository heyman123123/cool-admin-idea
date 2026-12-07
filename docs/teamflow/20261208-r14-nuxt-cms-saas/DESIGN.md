# DESIGN · Nuxt3 SSR CMS 前台 + 站点会员客户端（R14）

> 一句话：新建 `cool-admin-nuxt/` 杂志风内容前台（首页 / 栏目 / 文章 / 404 / 登录 / 注册 / 个人中心），并在 `cool-admin-vue` 增加「站点会员」管理页。本文件只定义界面、交互、状态与视觉规范，不接后端 API、不改实体与业务规则。
> 需求依据：本目录 `PRD.md`（owner 已逐项确认，AC 编号沿用 PRD）。
> 技术边界：数据一律经 Nuxt Nitro server route 代理 `GET /open/cms/*`；浏览器不直连 8001。SaaS 接口前缀 `/app/saas/*`。

---

## 0. 观感意图（look & feel）——下游按此实现，勿凭「好看」自由发挥

### 0.1 两个界面域，两套语汇

| 界面域 | 定位 | 语汇 |
|---|---|---|
| `cool-admin-nuxt`（访客前台） | 公开内容站，首屏即内容，SEO 优先 | **杂志编辑部**：暖纸底色、衬线大标题、细分割线、图片主导、非对称网格 |
| `cool-admin-vue`（运营后台新增页） | 内部管理，长时间看表格 | **沿用 r7 后台规范**：Element Plus 语义 token、卡片 8px 圆角、无渐变无发光、密集可扫读 |

前台**不复用**后台的 Element Plus 组件与主题；后台**不引入**前台的设计语汇。两套视觉只在「品牌一致性」上共享站点名与 Logo。

### 0.2 前台表面处理

| 元素 | 规格 |
|---|---|
| 页面底色 | `--paper #F7F4EE`，全站统一，不做区块底色拼贴 |
| 内容容器 | 最大宽 `1280px`，左右留白 24px（移动 16px）；正文栏最大 `720px` |
| 分隔 | 以 **1px 细线 + 留白** 分隔内容，不靠卡片阴影堆层次 |
| 图片 | 直角 2px 圆角，**无阴影**；卡片封面统一比例（首页主图 4:3、次条 16:10、列表缩略图 16:10） |
| 强调色 | 朱砂红 `--accent #B03A1E`，只用于栏目标签（kicker）、链接 hover、当前项、焦点环；**不做大面积色块** |
| 主按钮 | 墨黑底白字、4px 圆角、高 44px（移动端全宽）；hover 提亮 6% |
| 次按钮 | 1px 墨线描边、透明底 |
| 禁止 | ❌ 渐变 hero、❌ 玻璃拟态、❌ 等大圆角卡片网格 + 投影、❌ 自动轮播、❌ 无限滚动（AC-3 要求分页）、❌ 首屏骨架闪一下（SSR 首屏必须有内容） |

### 0.3 排版角色

- **标题衬线**：`--font-display`（Noto Serif SC / Source Han Serif SC / Songti SC / Georgia）。不下载 Web Font，使用系统字体栈，保证 SSR 首屏零字体阻塞。
- **正文无衬线**：`--font-sans`（PingFang SC / HarmonyOS Sans SC / Microsoft YaHei / system-ui）。正文 17px / 1.85，长文可读优先。
- **栏目标签（kicker）**：13px / 600 / 字距 `0.08em` / 朱砂红 / 全大写（英文）或短中文。
- **元信息**：13px `--muted`，数字 `font-variant-numeric: tabular-nums`。
- 标题字重 600–700，**不使用斜体**；中文标题不加大字距（避免松散）。

### 0.4 动效

- 只有三种动效：链接/按钮 `120ms` 颜色过渡；封面 hover `scale(1.02)` `320ms`；移动端菜单 `200ms` 淡入上移 8px。
- `prefers-reduced-motion: reduce` 下全部关闭，包括图片缩放与骨架 shimmer。
- 不做滚动视差、不做进场逐项动画。

### 0.5 前台反模式（明确禁止）

1. ❌ 没有封面就用空白/破图——必须走占位图组件（§6.4）。
2. ❌ 用纯颜色区分状态（登录错误、禁用会员）——必须带文字与图标。
3. ❌ 把 404 渲染成 200 页面（PRD 反目标 2）；404 页不做自动跳转。
4. ❌ 登录成功后只做前端路由跳转——必须整页跳转，让 SSR 重新带出登录态（AC-19）。
5. ❌ 正文区用 14px / 1.5 的「后台字号」——前台正文 17px / 1.85。
6. ❌ 表单只用 placeholder 当标签；标签必须常显，错误必须有 `aria-live`。
7. ❌ 首页为了「杂志感」塞入无数据支撑的栏目瀑布——只渲染接口真实返回的内容。

---

## 1. 信息架构与页面清单

### 1.1 前台 `cool-admin-nuxt/`（全新）

| # | 页面 | 路由 | 类型 | 对应 AC | 数据来源（经 Nitro） |
|---|---|---|---|---|---|
| N1 | 首页（杂志风） | `/` | 新增 | AC-2/3/7 | site + channel tree + article list(size=12) |
| N2 | 栏目列表 | `/{channelPath}?page=` | 新增 | AC-3/7/11 | site + channel tree + article list(channelCode, size=10) |
| N3 | 文章详情 | `/article/{slug}` | 新增 | AC-2/3/4/5 | site + channel tree + article detail(slug) |
| N4 | 登录 | `/login?redirect=` | 新增 | AC-16/19/20 | `POST /app/saas/auth/login` |
| N5 | 注册 | `/register` | 新增 | AC-16/17 | `POST /app/saas/auth/register` |
| N6 | 个人中心 | `/account` | 新增 | AC-19/20 | `GET /app/saas/me`、改资料/改密 |
| N7 | 404 | 任意未命中路由 / 内容不存在 | 新增 | AC-5/7 | `error.vue`（HTTP 404） |
| N8 | 限流提示 | 429 响应 | 新增 | AC-10 | `error.vue`（HTTP 429，带 Retry-After） |
| N9 | 站点不存在 | 域名与 code 均未命中 | 新增 | AC-7 | 404 变体 |

**非可视路由（无界面，截图清单不列）**：`/sitemap.xml`、`/robots.txt`（AC-6）、`/server/api/**`（代理层）。

### 1.2 后台 `cool-admin-vue`（仅新增一个页面）

| # | 页面 | 路由 | 类型 | 对应 AC | 说明 |
|---|---|---|---|---|---|
| A1 | 站点会员 | `/saas/member` | 新增 | AC-21 | 按站点列会员、详情、启停、重置密码；**无新增/无硬删除** |
| A2 | 菜单入口 | 「系统管理」下 | 新增 | AC-21 | `viewPath: modules/saas/views/member.vue`，菜单可达 |

**复用不修改**：CMS 站点切换器（`modules/cms/components/site-switch.vue` + `useCmsSite`）、`cl-crud` / `cl-table` / `cl-pagination` 范式、r7 后台视觉规范、`/open/cms/*` 既有页面行为。

### 1.3 页头 / 页脚（全站共享）

- **页头**：站点字标（Logo 图存在则用图，高 28px；否则站点名衬线 24px）→ 一级栏目导航（≤7 个直出，>7 折叠「更多」）→ 右侧：语言切换（`site.langs.length > 1` 才出现）+ 账号入口（登录 / 会员首字母头像）。
- **页脚**：站点名、一级栏目、语言、版权（`© {year} {site.name}`）。不做社交图标（无数据来源）。
- 页头**不吸顶**（杂志阅读优先，减少遮挡）；移动端汉堡菜单全屏抽屉。

### 1.4 设计覆盖索引（AC → 界面落点）

| AC | 界面落点 | 说明 |
|---|---|---|
| AC-2 / AC-3 | N1 / N2 / N3 | 首屏直出内容；首页杂志版式、栏目分页、文章正文 |
| AC-4 | N3 §4.3 | 三级 SEO 回退与 OG 输出 |
| AC-5 | N7 | 真 404 版式（HTTP 404） |
| AC-6 | 无界面 | `sitemap.xml` / `robots.txt` 为文本响应，不列入截图 |
| AC-7 | N9 + 页头 | 站点未知 404；站点字标/语言/SEO 随站点变化 |
| AC-8 / AC-9 / AC-11 | 无界面（仅结果态） | 预校验/负缓存/归一不产生新界面；失败统一落 N7 |
| AC-10 | N8 | 429 限流页 + Retry-After 倒计时 |
| AC-12 | 无界面 | 可观测为日志/只读端点，不占界面 |
| AC-13 ~ AC-15 | 无界面 | 表结构、token、站点隔离由后端保证；界面只消费结果 |
| AC-16 / AC-17 | N4 / N5 | 登录/注册表单、统一错误文案、字段校验 |
| AC-18 | N6 + A1 详情 | `profile` 扩展资料展示、角色 tag（落地时） |
| AC-19 / AC-20 | N6 | httpOnly + SSR 登录态、改资料/改密、未登录 302 |
| AC-21 | A1 | 站点会员列表/详情/启停/重置密码，无新增无硬删除 |
| AC-22 / AC-23 | 无界面 | lint/type-check/build 与 `.gitignore`，由工程收口验证 |

---

## 2. 关键用户流程与页面跳转

### 2.1 访客浏览

```
首页 `/`
  ├─ 点主图/标题 → `/article/{slug}`
  ├─ 点栏目导航 → `/{channelPath}`
  └─ 点栏目 chip → `/{channelPath}`

栏目 `/{channelPath}?page=n`
  ├─ 点列表项 → `/article/{slug}`
  ├─ 点子栏目 tab → `/{childChannelPath}`
  └─ 分页 → 同路由 `?page=n+1`（保留 lang；切换后焦点回到列表标题，滚动到列表顶部）

文章 `/article/{slug}`
  ├─ 面包屑「首页 / 栏目名 / 标题」→ 上两级
  ├─ 正文内链 → 站内/站外（外链 `rel="noopener noreferrer"`）
  └─ 底部「返回栏目」→ `/{channelPath}`

不存在 → 404（状态码 404，不跳转、不软 404）
超限 → 429（状态码 429，展示 Retry-After 倒计时）
```

### 2.2 注册 / 登录 / 个人中心

```
页头「登录」→ /login?redirect=<当前路径>
  ├─ 登录成功 → 整页跳转 redirect（仅接受站内相对路径，否则 /account）
  ├─ 登录失败 → 表单顶部统一错误（不区分账号不存在/密码错误）
  └─ 「还没有账号？注册」→ /register

/register
  ├─ 注册成功 → 自动登录成功则整页跳 /account；仅注册成功则跳 /login?registered=1
  └─ 「已有账号？登录」→ /login

/account（SSR 守卫）
  ├─ 无有效 cookie / token → 302 `/login?redirect=%2Faccount`
  ├─ token 过期 → 302 `/login?redirect=%2Faccount&expired=1`，登录页提示「登录已过期」
  ├─ 「资料」tab → 改昵称/手机/邮箱 → 保存成功回显
  ├─ 「安全」tab → 改密码 → 成功提示；若后端返回 401 则跳登录
  └─ 「退出登录」→ 清 cookie（服务端）→ 整页跳 `/`
```

**跳转硬规则**：登录、退出、改密后如涉及登录态变化，一律 **整页导航**（`window.location.assign` / 表单 POST 302），禁止仅 `router.push`，否则 SSR 首屏会闪「未登录」（PRD 反目标 6）。

### 2.3 后台站点会员

```
系统管理 → 站点会员 `/saas/member`
  ├─ 顶部站点切换器（复用 C1）→ 列表按 siteId 重查、回到第 1 页
  ├─ 关键字搜索（用户名/手机/邮箱）+ 状态筛选 → 查询
  ├─ 行「详情」→ 右侧抽屉（480px）：基本信息 / 资料 / 角色；无密码
  ├─ 行「禁用/启用」→ 二次确认 → 状态标签即时更新 + toast
  └─ 行「重置密码」→ 弹窗输入新密码 + 确认 → 成功 toast，不显示密码
```

---

## 3. 组件映射

### 3.1 前台（Vue SFC + Tailwind，无第三方 UI 库）

| 组件 | 文件（建议） | 实现要点 |
|---|---|---|
| `SiteHeader` | `components/SiteHeader.vue` | 字标 + `ChannelNav` + `LangSwitch` + 账号入口；`<header>` + `<nav aria-label="栏目导航">` |
| `MobileMenu` | `components/MobileMenu.vue` | 全屏抽屉：焦点陷阱、Esc 关闭、关闭后焦点回到汉堡键、背景滚动锁 |
| `SiteFooter` | `components/SiteFooter.vue` | 栏目/语言/版权；`<footer>` |
| `ChannelNav` | `components/ChannelNav.vue` | 一级栏目；当前项 `aria-current="page"`；溢出折叠「更多」`el` 无障碍下拉 |
| `LangSwitch` | `components/LangSwitch.vue` | `<button>` 组，非 select；写入 `?lang=` + cookie；保留当前 path 与 page |
| `ArticleCard` | `components/ArticleCard.vue` | 封面（`CoverImage`）+ kicker + 标题 + 摘要（2 行截断）+ 元信息；整卡一个 `<a>`，内部不再嵌套可点元素 |
| `ArticleRow` | `components/ArticleRow.vue` | 栏目页横向列表项：缩略图 280px + 文本；移动端上下堆叠 |
| `BriefList` | `components/BriefList.vue` | 首页「编辑推荐」纯文字列表：序号 + 衬线标题，无图，填充次条栏留白 |
| `CoverImage` | `components/CoverImage.vue` | 有 cover → `<img>`（宽高属性防 CLS）；无 cover → 占位图（§6.4）；首页首图 `fetchpriority="high"`，其余 `loading="lazy"` |
| `KickerMeta` | `components/KickerMeta.vue` | 栏目标签 + 作者 + `<time datetime>`；日期格式 `YYYY-MM-DD` |
| `PaginationBar` | `components/PaginationBar.vue` | `<nav aria-label="分页">`；上一页/页码窗口/下一页；当前页 `aria-current="page"`；触控目标 ≥44px |
| `SiteBreadcrumb` | `components/SiteBreadcrumb.vue` | `<nav aria-label="面包屑">`，最后一项不可点 |
| `EmptyState` | `components/EmptyState.vue` | 标题 + 一句说明 + 可选 CTA；用于首页/栏目空 |
| `SkeletonGrid` | `components/SkeletonGrid.vue` | **仅客户端路由切换**时使用；SSR 首屏不出现 |
| `AuthShell` | `components/AuthShell.vue` | 桌面左右分栏（左品牌叙述 5/12，右表单 7/12 居中 max 420px）；移动仅表单 |
| `FormField` | `components/FormField.vue` | 常显 `<label for>`；错误 `aria-live="polite"` + `aria-invalid` + `aria-describedby` |
| `PasswordField` | `components/PasswordField.vue` | 显示/隐藏按钮（`aria-label="显示密码"`，`aria-pressed`），`autocomplete` 正确 |
| `FormAlert` | `components/FormAlert.vue` | 顶部错误/成功条：图标 + 文案；`role="alert"`（错误）/`role="status"`（成功） |
| `NuxtLoadingIndicator` | `app.vue` | 顶部 2px 朱砂进度条，颜色 `--accent` |
| `error.vue` | `error.vue` | 按 `statusCode` 渲染 404 / 429 / 500 三种版式 |

**不引入**：Element Plus、Nuxt UI、图标字体库、轮播库。图标仅有少量内联 SVG（箭头、菜单、关闭、眼睛）。

### 3.2 后台（Element Plus + @cool-vue/crud）

| 组件 | 来源 | 用途 |
|---|---|---|
| `cl-crud` | @cool-vue/crud | 页面容器与请求编排（`service.saas.member.page`） |
| `cl-row` / `cl-flex1` / `cl-refresh-btn` | @cool-vue/crud | 工具条布局 |
| `cl-search-key` | @cool-vue/crud | 关键字（用户名/手机/邮箱） |
| `cl-select`（`prop="status"`） | @cool-vue/crud | 状态筛选（全部/启用/禁用），自动带查询参数 |
| `cl-table` | @cool-vue/crud | 列表；列配置见 §4.7 |
| `cl-pagination` | @cool-vue/crud | 分页（默认 20/页） |
| `el-drawer` | Element Plus | 会员详情（480px，右侧） |
| `el-dialog` | Element Plus | 重置密码（420px） |
| `el-tag` | Element Plus | 状态标签（`effect="plain" disable-transitions`） |
| `el-button`（text） | Element Plus | 行内「禁用/启用」文字按钮（点击后二次确认；不用 switch，避免误触直接改状态） |
| `el-descriptions` | Element Plus | 详情基本信息 |
| `el-empty` | Element Plus | 空态 |
| `site-switch` | `modules/cms/components/site-switch.vue` | **复用**当前站点切换器 |
| `useCmsSite` | `modules/cms/hooks/use-cms-site.ts` | 当前 `siteId`，写请求头 `x-cms-site-id` |

> 不使用 `cl-upsert`：本期无新增/编辑主表单，只有「重置密码」对话框和「启停」确认，避免为空表单引入不必要的 upsert。

---

## 4. 页面布局与字段编排（线框级）

### 4.1 N1 首页

```
┌ SiteHeader ──────────────────────────────────────────────┐
│ 字标            栏目A 栏目B 栏目C …         [中文▾] [登录] │
├───────────────────────────────────────────────────────────┤
│ HERO（桌面 12 栏 / gap 32）                                │
│ ┌─ 主稿 7 栏 ─────────────┬─ 次条 5 栏 ────────────────┐ │
│ │ [封面 4:3]              │ ┌ 缩略图16:10 ┬ 文本 ──────┐ │ │
│ │ KICKER 栏目             │ │             │ 标题 20px  │ │ │
│ │ H1 40–52px 衬线         │ │             │ 摘要 2 行  │ │ │
│ │ 摘要 2–3 行（20px）     │ └─────────────┴────────────┘ │ │
│ │ 作者 · 日期             │ ┌ 缩略图16:10 ┬ 文本 ──────┐ │ │
│ │                         │ └─────────────┴────────────┘ │ │
│ │                         │ 编辑推荐（无图，01/02/03）  │ │
│ └─────────────────────────┴────────────────────────────┘ │
├───────────────────────────────────────────────────────────┤
│ 最新 ────────────────────────────────────────（细线通栏） │
│ ┌ 卡片 ┬ 卡片 ┬ 卡片 ┐                                     │
│ │ 封面16:10 / kicker / H2 20px / 摘要2行 / 日期            │
│ └──────┴──────┴──────┘  ×2 行（共 6）                     │
├───────────────────────────────────────────────────────────┤
│ 栏目 chips：栏目A / 栏目B / 栏目C …（点击进栏目页）        │
└ SiteFooter ───────────────────────────────────────────────┘
```

- **取数**：`/open/cms/article?code&lang&page=1&size=12`（后端已按 `isTop → orderNum → publishedAt` 排序）。
- **版式自适应规则**（禁止留空坑）：
  - 0 篇 → 仅渲染 `EmptyState`（「本站内容正在筹备」+ 栏目 chips），不渲染 hero 骨架。
  - 1 篇 → 主稿独占 12 栏（图 16:9，文本最大 720px）。
  - 2–4 篇 → 1 主稿 + 1–3 条次条（次条区按实际数量收缩，编辑推荐与「最新」均隐藏）。
  - 5–8 篇 → 主稿 1 + 次条 2 + 「最新」剩余篇数（≤6），编辑推荐隐藏。
  - ≥9 篇 → 主稿 1 + 次条 2 + 「编辑推荐」3 条纯文字列表（01/02/03，无图）+「最新」6。
  - 「编辑推荐」取「最新」之外的第 4–6 篇，不重复已出现在 hero/最新的文章。
- **无封面**：主稿与卡片都使用占位图，比例不变、不塌陷（§6.4）。
- 首页不做分页；「更多」通过栏目页承接。

### 4.2 N2 栏目列表页

```
┌ SiteHeader ───────────────────────────────────────────────┐
│ 面包屑：首页 / （父栏目 /）当前栏目                        │
│ H1 36px 衬线（栏目名）                                     │
│ 导语（channel.seo.description 存在才显示，16px muted）     │
│ 子栏目 tabs（有 children 才显示；当前项下划线 2px accent） │
├───────────────────────────────────────────────────────────┤
│ ┌ 缩略图 280×175 ┬ 标题 24px / 摘要 2 行 / 作者·日期 ───┐ │
│ └────────────────┴──────────────────────────────────────┘ │
│  ×10（列表行之间 1px 细线）                                │
├───────────────────────────────────────────────────────────┤
│                        ‹ 1 2 3 … 8 ›                       │
└ SiteFooter ───────────────────────────────────────────────┘
```

- **取数**：先由栏目树按 `path`（缺省 `code`）定位栏目 → `/open/cms/article?code&channelCode&page&size=10`。
- **分页**：10/页；`total ≤ 10` 不显示分页条；页码窗口 `1 … 当前±2 … 末页`；切换时 URL 写 `?page=`（保留 `lang`）。
- **子栏目**：点击切换到 `/{childPath}` 同一版式，不新开页面。
- **空态**：`EmptyState`「该栏目暂无内容」+ 兄弟栏目 chips。
- 栏目不存在 / 路径未命中 → **HTTP 404**（N7）。

### 4.3 N3 文章详情页

```
┌ SiteHeader ───────────────────────────────────────────────┐
│ 面包屑：首页 / 栏目名 / 标题（截断 1 行）                  │
│ KICKER 栏目名                                             │
│ H1 32–52px 衬线（标题）                                   │
│ 副标题 20px muted（有才显示）                             │
│ 作者 · 2026-12-08 · 标签（最多 3 个，其余折叠）            │
├───────────────────────────────────────────────────────────┤
│ 封面（有才显示；max 1080，16:9，无占位图）                 │
├───────────────────────────────────────────────────────────┤
│        正文 720px（p 17/1.85；h2 28 衬线；图/引用/代码）   │
├───────────────────────────────────────────────────────────┤
│ 标签 · 返回栏目 →                                           │
└ SiteFooter ───────────────────────────────────────────────┘
```

- **取数**：`/open/cms/article/detail?code&lang&slug`；`content` 为净化后的 HTML，直接 `v-html`（后端已 XSS 处理）。
- **SEO**：`useSeoMeta` 输出 `title / description / og:title / og:description / og:image / og:type=article / og:url`。回退链：**文章 → 栏目 → 站点**（与后端 `mergeSeo` 结果一致，不另造规则）。
  - `title` 空回退：文章 `seo.title` → 文章标题 → 栏目名 → 站点名，**禁止空 `<title>`**。
  - `description` 空回退：`seo.description` → `summary` → 栏目 SEO → 站点 SEO。
  - `og:image` 空回退：封面 → 站点 Logo → 内置默认分享图（同占位图）。
- **正文格式**：`contentFormat=HTML` 直接渲染；非 HTML 格式本期不承诺正文渲染（显示摘要 + 「内容格式暂不支持展示」提示），由 TECHNICAL 决定是否降级。
- **无封面**：不渲染封面块，直接标题 + 正文，避免假图。
- 相关推荐**不做**（无对应接口与 PRD 要求）。

### 4.4 N4 登录 / N5 注册（AuthShell）

```
桌面（≥1024）：
┌──────────────────────────────┬──────────────────────────────┐
│ 左：品牌叙述 5/12            │ 右：表单 7/12（max 420）     │
│   ┌ 站点字标                 │   返回首页 ←                 │
│   └ 一句站点宣传（site.seo.  │   H1 登录 / 创建账号 32px    │
│      description 或站点名）   │   [表单字段]                 │
│   纸面纹理 / 无图            │   [主按钮]                   │
│                              │   [切换到注册/登录]          │
└──────────────────────────────┴──────────────────────────────┘
移动（<1024）：只保留右栏，顶部字标 + 返回首页。
```

**登录字段**

| 字段 | 控件 | 规则/无障碍 |
|---|---|---|
| 账号 | `text` | 标签「用户名 / 手机号 / 邮箱」；`autocomplete="username"`；必填 |
| 密码 | `PasswordField` | `autocomplete="current-password"`；必填；显示/隐藏 |
| 提交 | 主按钮 | 全宽 44px；loading 时文案「登录中…」并禁用 |

**注册字段**

| 字段 | 控件 | 规则/无障碍 |
|---|---|---|
| 用户名 | `text` | `autocomplete="username"`；必填；提示 3–32 位（实际以后端校验为准） |
| 手机号 | `tel` | 选填；`autocomplete="tel"`；格式错误行内提示 |
| 邮箱 | `email` | 选填；`autocomplete="email"`；格式错误行内提示 |
| 密码 | `PasswordField` | `autocomplete="new-password"`；常显规则说明 + 4 段强度条；规则常量与后端同源（见 §7.4） |
| 确认密码 | `PasswordField` | `autocomplete="new-password"`；失焦即校验一致性 |
| 提交 | 主按钮 | loading「创建中…」 |

- **错误呈现**：字段错误贴字段下方（红 13px）；服务端错误（标识重复、统一凭证错误）置顶 `FormAlert role="alert"`。登录失败文案**统一**「账号或密码错误」，不区分账号是否存在（AC-17）。
- **成功呈现**：登录成功不停留 toast，直接整页跳转；注册成功若自动登录则跳 `/account`，否则跳 `/login?registered=1` 并显示成功条「注册成功，请登录」。
- 登录页 `/login?expired=1` 显示「登录已过期，请重新登录」；`?registered=1` 显示成功条。

### 4.5 N6 个人中心

```
┌ SiteHeader ───────────────────────────────────────────────┐
│ ┌ 头像首字母 64 ┬ 用户名 28px 衬线 / 会员自 2026-12-08     │
│ │               └ 手机/邮箱（脱敏）        [退出登录]      │
│ └─────────────────────────────────────────────────────────┘
│ Tabs：资料 | 安全                                          │
│ ┌ 表单卡片（max 560，白底 1px 线，圆角 4）───────────────┐ │
│ │ 昵称 / 手机号 / 邮箱        [保存修改]                  │ │
│ │ ── 或 ──                                               │ │
│ │ 当前密码 / 新密码 / 确认新密码   [更新密码]             │ │
│ └────────────────────────────────────────────────────────┘ │
└ SiteFooter ───────────────────────────────────────────────┘
```

- **SSR 守卫**：`/account` 由服务端读取 httpOnly cookie 并请求 `/app/saas/me`；失败 302 登录（§2.2）。首屏直接渲染会员信息，**不出现「未登录」闪态**。
- **资料**：昵称、手机号、邮箱；保存后字段回显服务端返回值（`role="status"` 成功条「资料已更新」）。
- **安全**：当前密码、新密码、确认；成功后成功条「密码已更新」；若接口返回 401 → 清 cookie 跳登录并提示。
- **退出**：服务端 POST `/app/saas/auth/logout` 清 cookie 并吊销 refresh，整页跳 `/`。
- 手机/邮箱在个人中心**脱敏展示**（`138****1234` / `a***@example.com`），编辑时输入框显示完整值（用户本人可见）。
- 无头像上传（PRD 未要求），用用户名首字符圆形色块。

### 4.6 N7/N8/N9 错误页（`error.vue`）

| 状态 | 视觉 | 内容 | 动作 |
|---|---|---|---|
| 404 | 巨号描边衬线「404」+ 纸底 | 「页面走丢了」+ 说明「链接可能已失效或内容已下线」 | 「回首页」主按钮 + 频道 chips |
| 站点不存在（404 变体） | 同上 | 「站点不存在或已停用」 | 「回首页」不可用（无站点上下文）→ 仅文字 |
| 429 | 巨号「429」 | 「访问过于频繁」+「请在 N 秒后重试」（读 `Retry-After`） | 倒计时结束后启用「重试」；**不自动刷新** |
| 500 | 巨号「500」 | 「内容暂时无法加载」 | 「重试」（客户端重新取数）+「回首页」 |

- 错误页保留 SiteHeader/Footer（站点可解析时），确保用户能继续浏览。
- 404 **必须**是 HTTP 404（AC-5、反目标 2），页面不得自动跳转。

### 4.7 A1 站点会员（后台）

```
┌ [当前站点 ▾]  [状态▾]  [搜索用户名/手机/邮箱]        [刷新] ┐
├─────────────────────────────────────────────────────────────┤
│ 会员(头像+用户名+ID) | 站点* | 手机号 | 邮箱 | 状态 | 注册时间 | 最后登录 | 操作 │
│ 操作：详情 | 启用/禁用 | 重置密码                            │
├─────────────────────────────────────────────────────────────┤
│                                              [共 N 条] ‹1 2› │
└─────────────────────────────────────────────────────────────┘
*「站点」列仅在超管「全部站点」聚合视图显示；单站视图隐藏。
```

**列定义**

| 列 | prop（以后端 TECHNICAL 为准） | 宽 | 呈现 |
|---|---|---|---|
| 会员 | `username` / `id` | 200 | 36px 首字母圆形 + 用户名（14px/600）+ `#id`（12px muted） |
| 站点 | `siteId` | 140 | 站点名 tag（仅聚合视图） |
| 手机号 | `phone` | 140 | 脱敏 `138****1234`；空显示 `—` |
| 邮箱 | `email` | 200 | 脱敏 `a***@example.com`；空显示 `—` |
| 状态 | `status` | 96 | tag：启用=success / 禁用=info（**文字必须有**，`min-width:96px` 居中） |
| 注册时间 | `createTime` | 170 | `YYYY-MM-DD HH:mm`，等宽数字 |
| 最后登录 | `lastLoginTime` | 170 | 同上；空 `—` |
| 操作 | — | 200 | 「详情」「禁用/启用」「重置密码」文字按钮；禁用时「启用」为 success 文字按钮 |

**工具条**：站点切换器（必显）→ 状态筛选 → 关键字搜索 → 右侧刷新。**无新增、无批量删除、无导入导出、无硬删除按钮**（AC-21）。
**查询语义**：关键字匹配用户名/手机/邮箱；状态 `0/1` 过滤；任何筛选变化回到第 1 页；站点切换写入 `x-cms-site-id` 并重查。
**分页**：默认 20/页，显示总数。

**详情抽屉（480px）**
- 头部：头像首字母 + 用户名 + 状态 tag。
- 基本信息 `el-descriptions :column="1" border`：ID、用户名、手机号（完整）、邮箱（完整）、状态、注册时间、最后登录。
- 资料：`profile` JSON 以 key-value 列表渲染；未知 key 原样展示；空 → 「暂无扩展资料」。
- 角色：若 AC-18 落地，显示角色 tag 列表；未落地则不渲染该区块。
- **绝不渲染密码/散列字段**；前端列白名单，不用 `JSON.stringify(row)` 整包展示。
- 底部：「重置密码」「关闭」。

**重置密码弹窗（420px）**
- 标题「重置密码 · {username}」；说明「重置后该会员需使用新密码登录，旧密码立即失效」（若后端吊销会话）。
- 字段：新密码、确认新密码（均 `el-input type="password" show-password`，规则与前台注册一致，前端读取同一份 `PASSWORD_RULES` 常量）。
- 按钮：取消 / 确定重置（danger plain，loading「重置中…」）。
- 成功：关闭弹窗 + `ElMessage.success('密码已重置')`；**不展示、不回显新密码**。
- 失败：弹窗内 `el-alert` 展示后端可读错误，不关闭。

**启停确认**：`ElMessageBox.confirm`，禁用文案「禁用后该会员将无法登录本站，确认禁用？」/启用文案「确认启用该会员？」；确认按钮 danger（禁用）/primary（启用）。成功后行内 tag 立即变化 + toast。

---

## 5. 状态设计（loading / 空 / 错 / 无权限 / 禁用 / 成功）

### 5.1 前台

| 场景 | 设计 |
|---|---|
| **SSR 首屏 loading** | 不显示骨架屏——首屏 HTML 必须已含内容（AC-2）。仅显示顶部 2px 进度条（若服务端耗时）。 |
| **客户端路由 loading** | `NuxtLoadingIndicator` 顶部进度条 + 目标页骨架（`SkeletonGrid`：封面块 + 2 行文字条，`--surface` 底 + `shimmer`）；`prefers-reduced-motion` 下静态灰块。 |
| **空数据（首页）** | `EmptyState`：衬线标题「本站内容正在筹备」+ 说明「先去栏目看看」+ 栏目 chips；不渲染空卡片框。 |
| **空数据（栏目）** | 「该栏目暂无内容」+ 兄弟栏目 chips。 |
| **取数失败（500/网络）** | `error.vue` 500 版式；文案不暴露堆栈；「重试」重新取数；保留站点页头。 |
| **内容不存在** | HTTP 404 + N7；不自动跳转。 |
| **站点未知** | HTTP 404 + N9；**不兜底默认站点**（AC-7）。 |
| **限流 429** | N8；读 `Retry-After` 倒计时；倒计时期间「重试」禁用；不自动刷新。 |
| **未登录访问 `/account`** | 服务端 302 → `/login?redirect=%2Faccount`；登录页不闪表单错误。 |
| **登录失败（凭证）** | 顶部统一错误条「账号或密码错误」；字段不标红（避免暗示哪个字段错）。 |
| **账号被禁用** | 默认与凭证错误共用「账号或密码错误」文案，不在 UI 侧暴露「该账号存在但被禁用」；若后端明确返回禁用文案且产品允许提示，才展示后端原文，前端不自行判断。 |
| **登录成功** | 无停留 toast，整页跳 `redirect`/`/account`；首屏直接是登录态。 |
| **改资料/改密成功** | 表单上方 `role="status"` 成功条（4s 自动消失，可手动关闭）；字段回显服务端值。 |
| **表单校验失败** | 字段下方红字 + 顶部错误摘要；首个错误字段自动聚焦；`aria-invalid`。 |
| **禁用控件** | 提交中按钮 `disabled` + loading；`opacity .6` + `cursor:not-allowed`；防重复提交。 |

### 5.2 后台

| 场景 | 设计 |
|---|---|
| 列表 loading | `v-loading`；首次加载 `el-skeleton` 5 行（可选） |
| 空数据 | `el-empty`「该站点暂无会员」+ 说明「会员由前台注册产生」；**不放新增按钮** |
| 查询无结果 | 「没有找到匹配的会员」+「清除筛选」文字按钮 |
| 错误 | 保留上次数据不白屏 + `ElMessage.error(message)`；提供「重试」 |
| 无权限（403/无授权站点） | 页面内卡片：「无权访问该站点会员」+「请切换有权限的站点」；不清空整页、不跳走 |
| 会员已禁用 | 状态 tag「禁用」（info）+ 行内操作变「启用」；不禁用「详情」 |
| 重置中 | 确认按钮 loading、弹窗不可关闭（`close-on-click-modal=false`） |
| 成功 | `ElMessage.success`；列表行即时更新（启停）或抽屉关闭（重置） |
| 列表/详情敏感字段 | 密码与散列**永不渲染**；手机/邮箱列表脱敏、详情完整 |

---

## 6. 响应式与可访问性

### 6.1 断点与布局

| 断点 | 首页 | 栏目页 | 文章页 | 认证/个人中心 | 后台 |
|---|---|---|---|---|---|
| `<640` 移动 | 单列：主稿 → 次条纵列 → 最新 1 列 | 单列：缩略图 16:10 在上，文本在下 | 正文 17px，左右 16px，封面全宽 | 仅表单；页头简化 | 工具条换行；表格横向滚动；抽屉全宽 |
| `640–1023` 平板 | 单列：主稿 12 栏 + 次条纵向 2 条（缩略图左、文右） | 单列列表（缩略图左、文右） | 正文 720 居中 | 仅表单 | 表格保留 |
| `≥1024` 桌面 | 7/5 非对称 hero + 3 列最新 | 列表行（图左文右） | 正文 720 + 大图 1080 | 左右分栏 | 标准 |
| `≥1440` | 容器仍 1280 居中，不拉伸 | 同 | 同 | 同 | 同 |

- 导航：`<1024` 汉堡菜单；`≥1024` 水平栏目导航。
- 触控目标：所有按钮/链接 ≥44×44px（文字链接行高补足）；表格行操作文字按钮 padding 8px/12px。
- 文章正文图片 `max-width:100%`、`height:auto`；宽表格外层 `overflow-x:auto` 并 `tabindex="0"`。

### 6.2 键盘与焦点

- 每页首个可聚焦元素是「跳到正文」跳过链接（视觉隐藏，聚焦时显示）。
- 移动菜单：打开聚焦关闭键，焦点困在抽屉内，Esc 关闭，关闭后焦点回汉堡键；背景 `inert`/滚动锁。
- 语言切换、密码显示切换均为原生 `<button>`，可空格/回车触发，带 `aria-pressed`。
- 文章卡片整卡用一个链接；禁止卡片内出现嵌套链接。
- 焦点环统一：`outline: 2px solid var(--accent); outline-offset: 2px;`（浅底对比 ≥3:1），不用 `outline:none`。
- 分页切换后焦点移到列表标题（`tabindex="-1"` + `focus()`），屏幕阅读器可感知内容变化。

### 6.3 语义与屏幕阅读器

- 地标：`header` / `nav[aria-label]` / `main` / `footer`；每页唯一 `h1`（文章标题、栏目名、页面标题）。
- 文章页用 `<article>`，发布时间 `<time datetime="ISO">`；作者用 `<span>` 不伪造 `<address>`。
- 状态与错误：错误 `role="alert"`，成功 `role="status"`；加载区域 `aria-busy="true"`。
- 图片：文章封面 `alt="{标题}"`；卡片中与标题重复的缩略图 `alt=""`；占位图 `alt=""` 且 `aria-hidden="true"`。
- 颜色不作为唯一信息：状态 tag 带文字；链接有下划线（正文内）或 hover 下划线（导航）。
- 对比度目标（AA）：正文/纸底 ≥12:1；`--muted` ≥4.5:1；朱砂链接/纸底 ≥4.5:1；按钮白字/墨底 ≥15:1。
- 表单：`label for` 常显；错误用 `aria-describedby` 关联；必填 `required` + 文案「必填」；密码强度条同时输出文字（`role="status"`「密码强度：中」）。

### 6.4 占位图规范（无封面）

- 组件 `CoverImage` 在 `cover` 为空时渲染 CSS 占位，不发额外请求：
  - 底色按 `item.id % 4` 取 `--paper-2 / --paper-3 / --accent-soft / --line`；
  - 中央显示栏目名首字（衬线 28–40px，`--muted`）+ 细斜纹（`repeating-linear-gradient` 45°，透明度 4%）；
  - 比例与真实封面一致（首页 4:3 / 次条与卡片 16:10 / 列表 16:10），容器固定 `aspect-ratio`，**不塌陷、不留白**；
  - `aria-hidden="true"`（标题已在旁边提供信息）。
- 默认分享图：同一占位风格的 1200×630 静态 SVG，放 `public/og-default.svg`。

### 6.5 后台可访问性

- 沿用 r7：可见 focus、tag 带文字、站点切换器常显、图标按钮带 `aria-label`、弹窗焦点陷阱。
- 启停/重置确认框可 Esc 关闭（重置进行中除外）；确认按钮文案明确动作。

---

## 7. 视觉 token 与落地方式

### 7.1 前台 token（`cool-admin-nuxt/assets/css/tokens.css`）

```css
:root {
  /* 颜色（角色命名，禁止在组件里写十六进制） */
  --paper: #F7F4EE;
  --paper-2: #F1ECE2;
  --paper-3: #E9E2D4;
  --surface: #FFFFFF;
  --ink: #161512;
  --ink-soft: #33302A;
  --muted: #6A6357;
  --faint: #9A9284;
  --line: #DED7C9;
  --line-strong: #C2B9A7;
  --accent: #B03A1E;
  --accent-ink: #8E2C14;
  --accent-soft: rgba(176, 58, 30, 0.09);
  --success: #1D6B43;
  --success-soft: rgba(29, 107, 67, 0.10);
  --danger: #A32A1D;
  --danger-soft: rgba(163, 42, 29, 0.10);
  --warning: #8A5A12;
  --focus: var(--accent);

  /* 字体 */
  --font-display: "Noto Serif SC", "Source Han Serif SC", "Songti SC", Georgia, serif;
  --font-sans: "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", system-ui, -apple-system, sans-serif;
  --font-mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;

  /* 字号（1.2 左右阶梯） */
  --fs-12: 12px; --fs-13: 13px; --fs-14: 14px; --fs-16: 16px;
  --fs-17: 17px; --fs-20: 20px; --fs-24: 24px; --fs-32: 32px;
  --fs-40: 40px; --fs-52: 52px;

  /* 间距（4 的倍数） */
  --sp-1: 4px; --sp-2: 8px; --sp-3: 12px; --sp-4: 16px;
  --sp-5: 24px; --sp-6: 32px; --sp-7: 48px; --sp-8: 64px; --sp-9: 96px;

  /* 圆角 / 阴影 / 动效 */
  --r-img: 2px; --r-input: 4px; --r-pill: 999px;
  --shadow-pop: 0 12px 40px rgba(20, 19, 15, 0.12);
  --dur-fast: 120ms; --dur: 200ms; --dur-img: 320ms;
  --ease: cubic-bezier(.22, 1, .36, 1);

  /* 布局 */
  --shell: 1280px; --reading: 720px; --gutter: 24px;
}

@media (max-width: 639px) { :root { --gutter: 16px; } }
@media (prefers-reduced-motion: reduce) {
  :root { --dur-fast: 0ms; --dur: 0ms; --dur-img: 0ms; }
  * { scroll-behavior: auto !important; }
}
```

### 7.2 Tailwind 接入（`cool-admin-nuxt/tailwind.config.ts`）

```ts
export default {
  content: ['./components/**/*.vue', './layouts/**/*.vue', './pages/**/*.vue', './error.vue'],
  theme: {
    extend: {
      colors: {
        paper: 'var(--paper)', surface: 'var(--surface)',
        ink: 'var(--ink)', 'ink-soft': 'var(--ink-soft)',
        muted: 'var(--muted)', faint: 'var(--faint)',
        line: 'var(--line)', 'line-strong': 'var(--line-strong)',
        accent: 'var(--accent)', 'accent-ink': 'var(--accent-ink)',
        success: 'var(--success)', danger: 'var(--danger)',
      },
      fontFamily: {
        display: 'var(--font-display)',
        sans: 'var(--font-sans)',
        mono: 'var(--font-mono)',
      },
      maxWidth: { shell: 'var(--shell)', reading: 'var(--reading)' },
      borderRadius: { img: 'var(--r-img)', input: 'var(--r-input)' },
    },
  },
  plugins: [],
};
```

- 使用 **Tailwind 3.4 + `@nuxtjs/tailwindcss`**，与 `cool-admin-vue` 同大版本，不引入 Tailwind v4 的配置差异。
- 颜色**只经 token**：组件里用 `text-ink`、`bg-paper`、`border-line`；禁止 `text-[#161512]`。
- 复杂排版（正文、标题 clamp、细线）写进 `assets/css/main.css` 的少量语义类，避免 utility 长串：
  - `.container-shell`（max 1280 + gutter 居中）
  - `.headline-display`（衬线，`clamp(32px, 5vw, 52px)`，`line-height:1.12`，`letter-spacing:-0.01em`）
  - `.kicker`（13/600/字距 .08em/accent）
  - `.dek`（20px/1.5/ink-soft，最多 3 行 `-webkit-line-clamp`）
  - `.meta`（13px muted + tabular-nums）
  - `.rule`（1px `border-top: 1px solid var(--line)`）
  - `.prose-article`（§7.3）
  - `.cover-frame`（`aspect-ratio` + `overflow:hidden` + hover `scale(1.02)`）

### 7.3 正文排版（`.prose-article`）

| 元素 | 规格 |
|---|---|
| 段落 | 17px / 1.85 / `--ink-soft`；段间距 `1.2em`；段首不缩进 |
| h2 | 28px / 衬线 / 600 / 上间距 2em / 下间距 .6em |
| h3 | 22px / 衬线 / 600 / 上间距 1.6em |
| a | `--accent-ink` + 下划线（`text-underline-offset: 3px`），hover 变 `--accent` |
| img | 100% 宽、2px 圆角、上下间距 1.5em；不懒加载首图 |
| blockquote | 左 3px `--accent`、`--accent-soft` 底、padding 16px、衬线 20px |
| code | `--font-mono` 14px、`--paper-2` 底、4px 圆角、padding 2px 6px |
| pre | `--ink` 底 / 纸色字 / 16px padding / 横向滚动 |
| table | 1px `--line` 网格；表头 `--paper-2`；单元格 8px 12px；外层横向滚动 |
| hr | 1px `--line`，上下 2em |
| 列表 | 与段落同字号；`ul` 圆点、`ol` 数字；左内边距 1.5em |

### 7.4 表单与认证 token

- 输入框：高 44px、白底、1px `--line-strong`、4px 圆角、内边距 12px；聚焦 `border-color: var(--accent)` + `box-shadow: 0 0 0 3px var(--accent-soft)`；错误 `--danger` 边框 + 下方 13px 红字。
- 密码强度条：4 段、2px 高、间距 4px；弱/中/强映射 `danger/warning/success`，同时输出文字。
- 共享常量：`utils/password.ts` 导出 `PASSWORD_RULES`（最小长度、字符要求）与 `validatePassword()`；**与后端返回的规则文案保持一致**，后端为唯一权威；前端仅即时反馈、不静默放行。
- 认证页左侧品牌区使用 `--paper-2` 底 + 细斜纹纹理（与占位图同源），不放照片。

### 7.5 后台 token（新增页沿用，不新建体系）

- 卡片/表单：`var(--el-bg-color)` 底、1px `--el-border-color-lighter`、**8px 圆角**、padding 16px、无阴影、组间距 12px。
- 按钮高 32px、圆角 5px；主色 `var(--el-color-primary)`。
- 状态 tag：`effect="plain" disable-transitions`、4px 圆角、`min-width:96px` 居中；启用 `--el-color-success`、禁用 `--el-color-info`。
- 详情抽屉 480px、弹窗 420px、圆角 12px（r7 规范）。
- 数字列 `tabular-nums`；表格正文 13px；`show-overflow-tooltip` 用于手机/邮箱列。
- 站点切换器与标题同一行左侧，切换后页面数据整体刷新，**不允许隐藏**。

---

## 8. 验收截图清单

> 采集约定：桌面 `1440×900`，移动 `390×844`（iPhone 14 Pro 逻辑分辨率），浏览器 100% 缩放；文件名 `r14-{页面}-{状态}-{视口}.png`。UI 截图外，另附命令输出（`curl -s -o /dev/null -w '%{http_code}'`）作为状态码证据。清单每项均为验收必交。

| # | 页面 | 状态 / 场景 | 视口 | 前置数据 | 截图必须看到 |
|---|---|---|---|---|---|
| S01 | 首页 | 正常（≥9 篇、有封面） | 1440 | 站点 9 篇以上已发布，至少 4 篇有 cover | 字标、栏目导航、7/5 非对称 hero、主稿大图与标题、2 条次条、编辑推荐 3 条、「最新」6 卡片 |
| S02 | 首页 | 无封面占位 | 1440 | 主稿无 cover | 主稿区域出现占位图（比例正确、有栏目首字），无破图/空白 |
| S03 | 首页 | 移动端 | 390 | 同上 | 单列顺序、汉堡菜单入口、主稿图 4:3、无横向滚动 |
| S04 | 首页 | 空数据 | 1440 | 站点 0 篇已发布 | 空态标题 + 栏目 chips，不出现空卡片框 |
| S05 | 栏目页 | 正常第 1 页 | 1440 | 该栏目 ≥10 篇 | 面包屑、H1、子栏目 tabs（有则）、10 条列表行、分页条 |
| S06 | 栏目页 | 第 2 页 | 1440 | 该栏目 >10 篇 | 列表内容变化、当前页码高亮、URL 带 `?page=2` |
| S07 | 栏目页 | 空栏目 | 1440 | 栏目存在但 0 篇 | 「该栏目暂无内容」+ 兄弟栏目 chips |
| S08 | 栏目页 | 移动端 | 390 | — | 缩略图在上文本在下，分页可用，无溢出 |
| S09 | 文章页 | 正常（有封面 + 三级 SEO） | 1440 | 已发布文章，文章无 seo、栏目有 seo | 面包屑、kicker、H1、作者/日期、封面、正文、标签、返回栏目 |
| S10 | 文章页 | 无封面 + 无文章 SEO | 1440 | 文章 cover 空、seo 空 | 不渲染封面块；浏览器标签/分享预览回退为栏目或站点 title（截图含页面标题） |
| S11 | 文章页 | 移动端长文 | 390 | 长正文 | 17px 正文、图片不溢出、表格可横向滚动 |
| S12 | 404 | 文章 slug 不存在 | 1440 | 访问 `/article/不存在-x` | 404 版式 + 说明 + 回首页；**另附 curl 返回 `404`** |
| S13 | 404 | 栏目不存在 | 1440 | 访问 `/no-such-channel` | 同上版式；**curl 返回 `404`** |
| S14 | 404 | 未知站点 | 1440 | 域名与 `?site=` 均未命中 | 「站点不存在或已停用」；**curl 返回 `404`**（未兜底默认站点） |
| S15 | 429 | 触发限流 | 1440 | 同 IP+站点 61 次/分钟 | 429 版式 + 「N 秒后重试」+ 重试按钮禁用；**curl 返回 `429` 且带 `Retry-After`** |
| S16 | 登录 | 默认 | 1440 | 未登录 | 左品牌区 + 右表单、账号/密码标签、显示密码按钮、注册链接 |
| S17 | 登录 | 凭证错误（统一文案） | 1440 | 错误密码 | 顶部「账号或密码错误」，**不出现「账号不存在」** |
| S18 | 登录 | 移动端 | 390 | — | 仅表单、按钮全宽、标签常显 |
| S19 | 注册 | 字段校验失败 | 1440 | 两次密码不一致 / 密码过短 | 字段下方红字 + 密码规则说明 + 强度条文字 |
| S20 | 个人中心 | 已登录（SSR 首屏） | 1440 | 有效 httpOnly cookie | 首屏直接显示用户名/头像首字/脱敏手机邮箱；**无「未登录」闪态**（可截首帧） |
| S21 | 个人中心 | 资料保存成功 | 1440 | 修改昵称后保存 | 成功条「资料已更新」+ 字段回显新值 |
| S22 | 个人中心 | 改密成功 | 1440 | 输入正确当前密码 | 成功条「密码已更新」；若后端吊销会话则显示跳登录后页面 |
| S23 | 个人中心 | 未登录访问 | — | 无 cookie，`curl -I /account` | 响应 `302` 且 `Location` 指向 `/login?redirect=%2Faccount`（命令输出截图） |
| S24 | 个人中心 | 移动端 | 390 | 已登录 | 头像/用户名、tabs、表单全宽 |
| S25 | 后台站点会员 | 列表正常 | 1440 | 当前站点 ≥3 会员 | 站点切换器、状态筛选、搜索、列（会员/手机脱敏/邮箱脱敏/状态 tag/注册时间/最后登录/操作）、分页 |
| S26 | 后台站点会员 | 详情抽屉 | 1440 | — | 480px 抽屉、基本信息/资料/角色、**无密码或散列字段** |
| S27 | 后台站点会员 | 重置密码弹窗 | 1440 | — | 新密码/确认、显示切换、取消/确定重置、失效说明 |
| S28 | 后台站点会员 | 禁用确认 + 禁用后 | 1440 | 启用会员 | 二次确认文案；确认后行状态 tag 变「禁用」、操作变「启用」 |
| S29 | 后台站点会员 | 空数据 | 1440 | 该站点 0 会员 | `el-empty`「该站点暂无会员」，**无新增按钮** |
| S30 | 后台站点会员 | 无站点权限 | 1440 | 非授权站点用户 | 页面内「无权访问该站点会员」+ 切换站点提示，不白屏 |
| S31 | 可访问性 | 键盘焦点 | 1440 | Tab 遍历首页/登录页 | 清晰 2px 焦点环；跳过链接聚焦时可见 |
| S32 | 可访问性 | 移动菜单展开 | 390 | — | 全屏抽屉、关闭键聚焦、Esc 可关（截图打开态） |
| S33 | 全站 | 色盲/无图模式 | 1440 | 首页 + 后台列表 | 状态不靠颜色（tag 带文字）、占位图正常、对比度可读 |

---

## 9. 实现边界与交接（给前端开发）

### 9.1 本设计允许的实现范围
- 可写：`cool-admin-nuxt/` 全部样式、布局、共享展示组件、状态与空态；`cool-admin-vue/src/modules/saas/` 页面视觉与交互。
- 不可写（归其他角色）：后端接口/实体/权限、业务规则、`cl-crud` 之外的 CRUD 机制、登录失败判定逻辑、密码规则权威值。
- 既有 `modules/cms` 后台页面与 `/open/cms/*` 契约**零改动**。

### 9.2 数据字段 → UI 槽位（前台）

| 接口字段 | 用途 |
|---|---|
| `site.name / logo / defaultLang / langs / seo` | 字标、语言切换、SEO 回退、认证页品牌区 |
| `channel.name / path / code / children` | 导航、面包屑、子栏目 tabs、栏目定位 |
| `article.title / summary / cover / author / publishedAt / slug / isTop / isRecommend` | 卡片/列表/文章头 |
| `articleDetail.content / contentFormat / tags / subtitle / channelCode / seo` | 正文、标签、副标题、SEO |
| `_fallback` | **不展示给访客**（仅调试）；内容回退对用户透明 |

> 列表接口不返回栏目名：前端用栏目树建 `channelId → name` 映射；缺失时卡片 kicker 隐藏，不显示空标签。

### 9.3 待 TECHNICAL 拍板（不影响界面实现，界面按缺省展示）
1. 站点按域名解析的入口（域名 → code → 404）由 Nitro 服务端实现，界面只消费结果；未知站点统一走 N9。
2. 会员字段的最终命名（`username/phone/email/nickname/profile/status/lastLoginTime`）以 `TECHNICAL.md` 为准；后台列与详情按**白名单**渲染，字段缺失显示 `—`，不整包透传。
3. 改密/重置密码后是否吊销 refresh 会话：界面按「若 401 则跳登录」与「提示需用新密码登录」两种文案都已预留。
4. 注册时手机/邮箱的必填性与密码最小规则：以 TECHNICAL 为准，前端读取共享常量渲染，不自行加严或放宽。
5. 栏目 `path` 与保留字（`article`、`login`、`register`、`account`、`api`、`sitemap.xml`、`robots.txt`）冲突的校验归属后端；冲突时栏目页按 404 处理，界面不兜底。

### 9.4 验收口径提醒
- 前台任何「内容不存在」必须同时满足：HTTP 404 + 页面渲染 N7；截图中同时给出页面与 `curl` 状态码。
- 登录后刷新 `/account` 首屏仍为登录态；token 在 httpOnly cookie（截图可用 DevTools Application → Cookies 证明 `HttpOnly` 勾选，且 Console `document.cookie` 不含 token）。
- 后台会员页任何界面（列表、详情、弹窗、接口响应）都不得出现密码/散列。
