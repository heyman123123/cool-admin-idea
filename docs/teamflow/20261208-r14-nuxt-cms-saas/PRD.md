<!-- meta: summary="在现有 cool-admin 8.x 全栈旁新增 Nuxt3 SSR 的 CMS 前台（首页/栏目/文章/404 + 三级 SEO + sitemap/robots + 多站点解析）与多层防「假链接打爆数据库」防御，并新建独立 saas 模块（按站点的会员体系 + JWT 认证 + app 对外接口 + Nuxt 登录注册个人中心 + 后台站点会员管理），为后续工具类 SaaS 应用预留可扩展性。" -->

# PRD · Nuxt CMS 前台 + SaaS 用户体系（按站点、可扩展）

基线依赖：20261207-r7-cms-multisite（复用其 `cms_site` 站点实体与 `GET /open/cms/*` 免 token 对外只读 API；其站点/栏目/文章/发布/对外 API 既有行为不得回退）

> 一句话：为已有的 CMS 多站点后端**补一个纯 SSR 的 Nuxt3 前台**（快、SEO 友好、扛得住乱访问），再**并列加一个独立的 SaaS 用户域**（会员按站点归属、JWT 登录、可扩展登录方式与站点级角色），为将来做工具类 SaaS 应用打地基。全部在 `feat/nuxt-cms-saas` 分支上增量落地，合并前不 push 主线。

---

## 1. 背景与目标

### 1.1 问题
现有仓库是 cool-admin 8.x 全栈：`cool-admin-midway`（后端 API，8001，已有完整 CMS 多站点后端与 Redis 版本缓存）、`cool-admin-vue`（管理后台，9000）。缺两块：

- **缺对外的内容前台**：CMS 内容目前只能从后台看到，没有一个面向访客、SEO 友好、能扛量的展示端。需要 Nuxt3 **全站 SSR**（首屏即内容、搜索引擎可抓），并重点防住「黑客/爬虫乱访问不存在的 `/article/xxx`、`/[channel]/xxx`，导致每个假链接都穿透到后端打爆数据库」。
- **缺一套按站点的用户体系**：站点的访客应能**注册/登录**、管理个人资料；而且这套会员体系未来要支撑多个「工具类 SaaS 应用」共用（同一站点下一套账号、站点级角色权限）。当前框架的会员/用户是后台管理员概念，不适合 C 端访客，且不按站点隔离。

### 1.2 目标（Outcome）
1. 交付并列目录 `cool-admin-nuxt/`（Nuxt3 最新版、`ssr:true`、node-server 部署），提供首页、栏目列表、文章详情、真 404 四类页面，**首屏 HTML 含真实内容**（不是 JS 二次渲染的空壳）。
2. 假链接访问**不进数据库或最多回源一次**：入参预校验 + 负缓存 + 限流 + 真 404 + URL 归一，**同一假链接 1 万次并发不会让 DB QPS 线性上涨**。
3. 交付独立后端模块 `saas`（不并入 cms），复用 `cms_site`、以 `siteId` 归属隔离；提供按站点的注册/登录/刷新/登出/个人资料/改密能力，JWT（access 2h + refresh 7d），密码 bcrypt。
4. 交付 Nuxt 端 `/login`、`/register`、`/account` 页面，token 存 **httpOnly cookie**，SSR 直接带出登录态。
5. 可扩展性：登录方式插件化（password 已实现，预留短信/OAuth）、`profile` json 自定义字段、站点级角色 `saas_role`/`saas_member_role`，为后续工具类 SaaS 应用共用同一套账号与权限。
6. 后台 `cool-admin-vue` 增加「站点会员」管理页面（按站点查看会员、启停）。

### 1.3 关键决策（沿用澄清结论，不重议）
- **D1 Nuxt3 全站 SSR**：新目录 `cool-admin-nuxt/` 与 `cool-admin-midway`、`cool-admin-vue` 并列；`nuxt.config.ts` 中 `ssr: true`、`nitro.preset = 'node-server'`；取数走 Nitro server route（`cachedEventHandler` + SWR）代理调用 `GET /open/cms/*`，**浏览器不直连后端**。
- **D2 防刷是多层、纵深**：入参预校验（非法直接 404，不查库）→ Nitro 层与后端 service 层双写负缓存（404 结果也缓存 30–60s）→ IP+站点滑动窗口限流 → SSR 返回真实 404 状态码（不软 404）→ URL 归一化。**不引入 WAF/第三方服务**，用 Nitro 中间件 + 后端轻量内存/Redis 计数实现。
- **D3 SaaS 独立模块复用站点**：后端新增 `modules/saas`（不并入 cms），复用 `cms_site` 作为站点、`siteId` 做归属与隔离；实体 `saas_member`、`saas_member_identity`、`saas_role`、`saas_member_role`、`saas_member_token`（refresh 句柄）；**无外键，靠 `xxxId` 逻辑关联**。
- **D4 认证用项目已有依赖，不臆造**：`jsonwebtoken@^9.0.2` 已存在（base 模块 JWT secret 复用 `module.base.jwt.secret`）；密码散列使用 bcrypt（澄清指定）——**当前后端未装 bcrypt，需在后端 `package.json` 增加 `bcryptjs`（纯 JS，免编译）**；token 内带 `siteId`，中间件强校验 token 站点 == 请求站点；refresh 句柄存 `saas_member_token`，支持登出即时吊销。
- **D5 app 分组为免后台 token 的 C 端接口**：按站点分组，`@CoolTag(TagTypes.IGNORE_TOKEN)` 走自定义 SaaS 认证中间件（而非后台管理员 token），与后台 `admin` 接口隔离。

---

## 2. 用户故事与验收标准（AC）

> AC 从 AC-1 起在本任务夹内独立编号；每条可测/可量化。P0=本期必做核心，P1=应有增强，P2=可延后。所有「不查库/不进数据库」类断言需附可执行探针或日志证据。

### US-A Nuxt 工程骨架与 SSR
作为开发者，我要一个与现有两目录并列、真 SSR 的 Nuxt 前台工程。
- **AC-1（P0）** 新建 `cool-admin-nuxt/`，与 `cool-admin-midway/`、`cool-admin-vue/` 并列；Nuxt 3 最新版、`ssr: true`、`nitro.preset='node-server'`；`pnpm dev` 本地起在 **3000**（不与 9000/8001 冲突），`pnpm build` + `node .output/server/index.mjs` 可通过；`pnpm type-check` 0 error。
- **AC-2（P0）** 全站 SSR 生效：`curl http://localhost:3000/` 与 `curl /article/<真实slug>` 返回的 **HTML 源码内直接含文章标题/正文/栏目名文本**（不依赖浏览器执行 JS）；`cool-admin-nuxt` 源码中除 Nitro server 层外**无浏览器直连 8001** 的 baseURL；所有数据经 `server/api/**` 或 `server/utils` 调用 `GET /open/cms/*`。

### US-B 页面、SEO 与多站点
作为访客/搜索引擎，我要能浏览内容并被正确收录。
- **AC-3（P0）** 首页、栏目列表页 `/[channel]`、文章详情页 `/article/[slug]`、统一 404 页 均可访问渲染；栏目页按 `channelCode` 拉取该栏目文章列表并分页。**首页采用「杂志风」**：大图 + 多栏布局、图片驱动的强视觉首屏，以文章封面图为主视觉，文章无封面时显示占位图（不留白/不塌陷）。
- **AC-4（P0）** 文章详情按「**文章 > 栏目 > 站点**」三级合并 seo（复用后端 `mergeSeo` 语义/结果）输出 `<title>`、`meta description`、OpenGraph（og:title/og:description/og:image/og:type）；文章自身 seo 缺省时回退栏目、再回退站点，不出现空 title。
- **AC-5（P0）** 访问不存在的 slug/栏目 / id 返回 **HTTP 404 状态码**（不是 200 软 404），并渲染统一 404 页；`sitemap.xml` 只收录已发布且可访问的 URL（不把 404 列入）。
- **AC-6（P1）** 输出 `sitemap.xml` 与 `robots.txt`：`robots.txt` 允许抓取并指向 sitemap；`sitemap.xml` 按站点动态生成、仅含已发布文章与栏目 URL。
- **AC-7（P1）** 多站点解析：按请求域名匹配 `cms_site.domain`，未命中时回退站点标识 `code`（如 `?site=` 或响应头/子域），解析出 `site` 后用其 `defaultLang`/`langs`/`seo` 渲染；**优先级：域名 → `code` → 未知站点（域名与 code 都不命中）返回 404，不兜底默认站点**；不同站点返回各自内容，互不串站。

### US-C 防「假链接打爆数据库」（核心，多层防御）
作为运维，我要假链接访问几乎零成本，扛住扫库式攻击。
- **AC-8（P0）** **入参预校验**：`slug` 必须匹配 `^[a-z0-9-]{1,120}$`、`id` 必须为正整数且在合理上限内；不合法**直接返回 404，不进入后端数据库查询**（提供探针：构造非法 slug 请求后，后端该请求**不产生** `cms_article`/`cms_article_lang` 查询日志；可 mock/计数量断言）。
- **AC-9（P0）** **负缓存**：文章/栏目「不存在（404）」的结果在 **Nitro 层与后端 service 层都缓存 30–60s**；同一假链接在 TTL 内重复访问命中缓存，**后端不再回源查库**（连续 N 次请求后端查询次数不随 N 增长）。
- **AC-10（P0）** **限流**：按「IP + 站点」维度滑动窗口限流，**每 IP+站点 60 次/分钟**超限返回 **429**（带 `Retry-After`）；**5 分钟内 404 命中 ≥ 20 次**的 IP **封禁 10 分钟**（封禁期内一律 429/403，不进业务）。
- **AC-11（P1）** **URL 归一化**：大小写、尾斜杠、query 噪声音归一（如 `/Article/Foo/` 与 `/article/foo` 归一），减少缓存碎片导致的穿透；归一动作可配置（内部归一或 301/308 重定向）。
- **AC-12（P1）** **可观测**：记录并暴露（日志或轻量只读端点）回源次数、缓存命中率、429 计数，便于验证防刷真实生效（而非仅代码里写了）。

### US-D SaaS 用户体系（后端）
作为站点访客，我要按站点注册/登录并管理资料；作为架构，我要它可扩展。
- **AC-13（P0）** 新建后端模块 `modules/saas`（含 `config.ts` 的 name/description），首次启动**自动建 5 张表**：`saas_member`、`saas_member_identity`、`saas_role`、`saas_member_role`、`saas_member_token`（refresh 句柄，支持登出即时吊销）；全部继承 `BaseEntity`、字段驼峰、带 `comment`、枚举用 `dict`、**无任何外键**、靠 `siteId` 逻辑关联；唯一约束 `(siteId, username)`、`(siteId, phone)`、`(siteId, email)` 生效（同站重复标识被拒）。
- **AC-14（P0）** **认证**：登录签发 JWT，`access` 2h + `refresh` 7d，token 内含 `siteId` 与 `memberId`；密码以 **bcrypt 加盐散列**存储（库中无明文）；refresh 可换取新 access；**refresh 句柄存 `saas_member_token`，登出即吊销该句柄、旧 refresh 立即失效（不可再换新 access）**。
- **AC-15（P0）** **站点隔离强校验**：SaaS 认证中间件校验 `token.siteId === 请求站点 siteId`，不一致拒绝（401/403）；A 站 token 不能读写 B 站会员数据（跨站越权用例必须失败）。
- **AC-16（P0）** **app 分组接口**（免后台 token，按站点）：`POST /app/saas/auth/register`、`/login`、`/refresh`、`/logout`、`GET /app/saas/me`、改密、改资料 全部可用且返回统一结构；`login` 支持 `username`/`phone`/`email` 任一标识登录。
- **AC-17（P0）** **安全与错误语义**：注册同站点重复标识给出可读报错且不产生重复记录；登录失败（账号不存在/密码错误）返回**统一错误文案**，不泄露「该账号是否存在」；密码规则（最小长度等）前后端一致校验。
- **AC-18（P1）** **可扩展点落地（最小可验证）**：登录方式插件化接口（`password` 已实现，预留短信/OAuth 扩展点）、`profile` json 承载自定义字段、`saas_role`/`saas_member_role` 可绑定站点级角色供后续工具类应用做权限判断。

### US-E SaaS 前端页面（Nuxt）
作为站点访客，我要在站内注册登录、看个人中心。
- **AC-19（P0）** Nuxt 提供 `/login`、`/register`、`/account` 页面；登录后 token 存 **httpOnly cookie**（`document.cookie` 不可读、JS 不可读），服务端可读；SSR 下**刷新页面仍保持登录态**（首屏即带出会员信息，不闪未登录）。
- **AC-20（P0）** 未登录访问 `/account` 服务端重定向到 `/login`；登录后 `/account` 显示当前会员资料并支持改密、改资料，成功后回显一致。

### US-F 后台管理侧
作为站点运营，我要在后台按站点管理会员。
- **AC-21（P1）** `cool-admin-vue` 增加「站点会员」管理页面：按 `siteId`（站点数据权限）列出会员、可查看详情、启用/禁用、**重置密码**（**不含硬删除**）；菜单可达、接口 200；**列表与详情不回显密码/散列**。

### US-G 工程质量与工程约束
- **AC-22（P0）** 后端 `npm run lint` 0 problem；`cool-admin-nuxt` 前端 `pnpm type-check`、`pnpm build` 通过；`cool-admin-vue` `pnpm type-check` 通过；无外键、枚举用 `dict`；除任务夹外工作区干净（无构建产物入库）。
- **AC-23（P0）** `.gitignore` 覆盖 Nuxt3 栈真实产物：`.nuxt/`、`.output/`、`.nitro/`、`.cache/`、`node_modules/`、`.env*`、`dist/`、`*.log`、团队约定目录等；`pnpm build` 后无产物被 `git status` 捕获。

---

## 3. 范围与非目标

### 3.1 本期范围（In Scope）
- `cool-admin-nuxt/` 全新 Nuxt3 SSR 前台：首页 / 栏目列表 `/[channel]` / 文章详情 `/article/[slug]` / 404 / sitemap / robots。
- 多层防刷：预校验、Nitro+后端双负缓存、IP+站点限流、真 404、URL 归一、可观测。
- 后端 `modules/saas`：5 张表（含 refresh 句柄 `saas_member_token`）、JWT 认证、app 分组接口（注册/登录/刷新/登出/me/改密/改资料）、站点隔离中间件。
- Nuxt 端 `/login`、`/register`、`/account`（httpOnly cookie + SSR 登录态）。
- `cool-admin-vue` 站点会员管理页面。
- `.gitignore` 扩展与本项目工程质量门禁。

### 3.2 非目标（Non-Goals）
- 不做内容编辑器/发布流程改造（沿用 r7/r11），不改 `cms_*` 表结构。
- 不做支付/订阅/计费（SaaS 仅账号与角色底座，不含商业化）。
- 不做第三方 OAuth/短信的真实对接（仅预留扩展点，password 先落地）。
- 不做前端多主题/富交互 SPA 化（本期以 SSR 内容站为主）。
- 不引入 ES、WAF、独立网关、分库分表。

### 3.3 反目标 / 反面目标（Anti-Goals）
> 「即使测试全绿，也会让人当场否掉」的结果。每条都可由使用者直接观察到。
1. **假链接仍能打爆库**：用 1 万个不同的 `/article/不存在-x` 并发打，后端 DB QPS 仍**随请求数线性上涨**、连接被打满——说明负缓存/预校验没真正生效（只是写在代码里）。
2. **软 404**：访问不存在的文章返回 **HTTP 200**（页面写着「文章不存在」但状态码 200），搜索引擎把成批假链接当有效页收录，站点索引被垃圾 URL 撑爆。
3. **前台是空壳**：用 `curl` 拿首页/文章页 HTML，里面**没有正文/标题**，内容全靠浏览器 JS 二次加载——等于 SSR 白做，SEO 抓不到。
4. **跨站串号/越权**：A 站会员拿 A 站 token 能读到或改到 B 站会员资料；或 token 只验签名不验站点归属。
5. **敏感信息泄露**：登录接口能区分「账号不存在 / 密码错误」被枚举撞库；后台会员列表回显明文密码或可直接导出密码散列。
6. **假登录态**：token 落在 `localStorage`/非 httpOnly 被 JS 读取，或刷新页面登录态就丢、首屏闪一下「未登录」再跳变——SSR 与前端登录态不一致。

---

## 4. 交互流程摘要

### 4.1 访客浏览 + 防刷主链路
```
浏览器 GET /article/<slug>
  → Nitro 中间件：URL 归一 + slug 正则预校验（非法→直接 404，不查库）
  → IP+站点滑动窗口限流（超限→429，404 异常→短期封禁）
  → cachedEventHandler 查 Nitro 负缓存/正缓存（命中→直接返回）
  → 未命中→ server route 代理 GET /open/cms/article/detail?code=&slug=
       → 后端 service：id/slug 校验 → 负缓存命中→返回"不存在" → 否则查库
  → 命中内容：三级 seo 合并渲染 SSR HTML（200）
  → 不存在：写负缓存(30–60s) + 返回真 404 页面（HTTP 404）
```

### 4.2 SaaS 注册/登录/个人中心
```
/register → POST /app/saas/auth/register（按站点 siteId，校验唯一）→ 成功
/login    → POST /app/saas/auth/login（username/phone/email 任一 + password）
          → 校验 bcrypt → 签发 access(2h)+refresh(7d) → httpOnly cookie 写入 → 302 /account
/account  → SSR 读 cookie token → 校验签名+siteId == 请求站点 → GET /app/saas/me → 渲染
改密/改资料 → PATCH /app/saas/me 或 /password（带 token，中间件校验站点）→ 回显
/logout   → 清 cookie 且吊销 refresh 句柄（saas_member_token），旧 refresh 立即失效
```

### 4.3 后台站点会员管理
```
cool-admin-vue 系统菜单「站点会员」→ 按当前站点数据权限列会员 → 查看详情 / 启用禁用 / 重置密码（不回显密码，不含硬删除）
```

---

## 5. 优先级（P0 / P1 / P2）
- **P0（必做，缺一不可）**：AC-1、AC-2、AC-3、AC-4、AC-5、AC-8、AC-9、AC-10、AC-13、AC-14、AC-15、AC-16、AC-17、AC-19、AC-20、AC-22、AC-23。
- **P1（应有增强）**：AC-6、AC-7、AC-11、AC-12、AC-18、AC-21。
- **P2（可延后）**：真实短信/OAuth 对接、SaaS 计费、前台多主题、CDN 层缓存策略。

---

## 6. 依赖与风险

### 6.1 依赖
- **基线依赖 20261207-r7-cms-multisite**：复用 `cms_site` 与 `GET /open/cms/*`（site/channel/article/article_detail，含 Redis 版本缓存、三级 SEO 合并 `mergeSeo`、`pickLang` 多语言回退）。本需求的负缓存为**追加**在 Nitro 层 + 后端 service 层，不改变既有接口契约与返回结构。
- **已有依赖**：`jsonwebtoken@^9.0.2` 已在后端；`module.base.jwt.secret` 可复用。
- **需新增依赖**：后端 `bcryptjs`（纯 JS，避免原生编译）；Nuxt 工程自身依赖（`nuxt`、`@nuxtjs/i18n` 视需要）。
- **环境**：本地需 MySQL/Redis 起后端（8001）；Nuxt dev 占 3000。若 DB/Redis 不可用，登录/取数相关运行时验收列人工补测。

### 6.2 风险与对策
- **R1 数据库/Redis 环境不可用**：核心链路（负缓存、限流、登录）依赖后端运行；对策——提供可离线跑的单元/探针脚本（mock repository）覆盖预校验、负缓存逻辑、token 校验、站点隔离，运行时联调列人工补测清单。
- **R2 负缓存"写了没生效"**：这是本需求最可能的假绿；对策——AC-9/AC-12 强制可观测（回源计数、命中率），QA 用探针断言「重复请求不增长后端查询」。
- **R3 限流误伤**：NAT 后大量正常用户共享 IP；对策——已确认参数「60 次/分、404≥20 次/5min 封 10 分钟」，429 返回 `Retry-After`；阈值后台可调。
- **R4 多站点解析歧义**：已确认「域名优先 → code → 未知站点 404，不兜底默认站点」。
- **R5 bcrypt 未装/原生编译**：对策——优先 `bcryptjs`（纯 JS）。
- **R6 端口/包管理冲突**：Nuxt 用 3000（已确认）；若上游要求改端口需明确指定。
- **R7 回归**：新增 Nuxt 目录与 saas 模块须不触碰 `cms_*` 与 `cool-admin-vue` 既有功能；合并前 lint/type-check/build 全绿。

---

## 7. 里程碑建议
- **M1 · 工程骨架 + 前台只读渲染**（AC-1、AC-2、AC-3、AC-4）：Nuxt3 起工程、Nitro 代理 `/open/cms/*`、四类页面 + 三级 SEO，curl 可验 SSR。
- **M2 · 防刷纵深**（AC-5、AC-8、AC-9、AC-10、AC-11、AC-12）：预校验 + 双负缓存 + 限流 + 真404 + 归一 + 可观测，探针证假链接不涨 QPS。
- **M3 · SaaS 后端底座**（AC-13、AC-14、AC-15、AC-16、AC-17、AC-18）：saas 模块 5 表 + JWT + app 接口 + 站点隔离中间件。
- **M4 · SaaS 前端 + 后台**（AC-19、AC-20、AC-21）：Nuxt 登录/注册/个人中心（httpOnly+SSR）、后台站点会员页。
- **M5 · SEO 增强 + 门禁收口**（AC-6、AC-7、AC-22、AC-23）：sitemap/robots、多站点解析、.gitignore、lint/type-check/build 全绿。

---

## 8. 工程约束
- **分支（逐字保留）**：当前已在 `feat/nuxt-cms-saas` 分支，**请直接在本分支开发，不要再建分支**。不合并 `main`、不 `push`（合并前）。
- **工作区现状**：存在未提交改动 `docs/teamflow/20261208-r14-nuxt-cms-saas/`（本任务夹）；开发在本分支叠加，不单独 stash/回滚该目录。
- **架构**：一个业务域 = 后端一个 module（`modules/saas`）+ 前端一个 module；复用既有框架能力，不跨模块乱引用；`cool-admin-nuxt/` 为独立前端应用目录，与 `cool-admin-midway`、`cool-admin-vue` 并列。
- **写法**：全程中文（回复/注释/文档）；cool-admin 8.x 写法；TypeORM 实体继承 `BaseEntity`、不用 `@ManyToOne/@OneOfMany` 外键、靠 `xxxId` 逻辑关联；枚举用 `dict`；统计类才用原生 SQL。
- **.gitignore（开发阶段动作）**：为 Nuxt3 栈补齐 `.nuxt/`、`.output/`、`.nitro/`、`.cache/`、`node_modules/`、`.env*`、`dist/`、`*.log` 等（文件名为本项目真实产物），确保构建产物/依赖缓存/本地环境密钥不入库，避免收口提交把噪声写进历史。
- **自检门禁**：后端 `npm run lint` 0 problem；`cool-admin-nuxt` `pnpm type-check` + `pnpm build` 通过；`cool-admin-vue` `pnpm type-check` 通过。
- **对外契约**：不修改既有 `/open/cms/*` 返回结构；负缓存与限流为增量能力。

---

## 9. 假设与待澄清

> 本节原有 6 项待澄清，已由用户逐项确认，现作为**已定决策**落地；开发阶段无需再澄清，其余未提及项一律按本 PRD 缺省实施。

### 已确认决策（原待澄清项，均已定）
- **F1 后台「站点会员管理」范围**：查看详情 + 启用/禁用 + **重置密码**，**不含硬删除**。（已确认）
- **F2 refresh token 吊销**：服务端保存 refresh 句柄（新增表 `saas_member_token`），**登出即时吊销**，旧 refresh 立即失效、不可再换新 access。（已确认）
- **F3 Nuxt 端口**：本地 dev 使用 **3000**。（已确认）
- **T1 限流与 404 封禁严格度**：每「IP+站点」**60 次/分钟**超限返回 429（带 `Retry-After`）；「5 分钟内 404 命中 ≥ 20 次」封禁 **10 分钟**。（已确认）
- **T2 前台首页视觉风格**：**杂志风**——大图 + 多栏布局、图片驱动、视觉冲击强；与 CMS 文章封面图配合，文章无封面时用占位图。（已确认）
- **T3 多站点解析**：**域名优先 → `code` → 未知站点返回 404**，不兜底默认站点。（已确认）

### 其余未提及项
- 一律按本 PRD 缺省（默认值）实施，不再单独询问。
