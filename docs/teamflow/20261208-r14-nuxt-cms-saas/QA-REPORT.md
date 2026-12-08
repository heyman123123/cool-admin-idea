# R14 QA 验收报告（Nuxt3 SSR CMS + 站点会员）

## 验收结论

**全部通过**，进入产品验收。

- 无 P0/P1 缺陷；P2 仅剩 BUG-6（历史遗留、非 R14 引入、本轮不修）；BUG-1～BUG-5、BUG-PM-1 均已复验关闭。
- AC-1～AC-23 全部通过；AC-19 静默续期（过期 access + 有效 refresh）已实测恢复；AC-21 的站点筛选、关键字搜索、状态筛选、手机/邮箱脱敏、启停、重置密码、不回显散列全部满足。
- 前台读者主链路（SSR、404、SEO、多站点、限流 429/封禁、会员 httpOnly/SSR）全部通过。
- BUG-6（CMS「站点管理/内容模型」首屏不自动加载）为历史遗留、非 R14 引入，前端本轮按范围未修，保持 P2 记录，建议产品决定是否另开工单，不阻塞本需求。
- 转「产品验收」。

## 环境与版本

| 项 | 值 |
|---|---|
| 代码 | `feat/integration-verify` @ `124b816`（本轮复验）；BUG-PM-1 修复 `124b816`；此前分支清理 `e69c9d3`（Revert AI 模块）+ `f050689`（忽略运行器产物），R14 交付不受影响 |
| 后端 8001 | dev wrapper（本集成树），本轮未使用（已退出）；接口与 UI 验证走 8002 |
| 后端 8002 | PID 81794，当前 `dist`（含 `queryStatus`）`PORT=8002 NODE_ENV=local node bootstrap.js`，日志 `/tmp/backend-8002-r6.log`（为清空限流计数重启） |
| Nuxt 3000 | PID 82084，`124b816` 重新 `pnpm build` 后 `NUXT_API_BASE=http://127.0.0.1:8002 PORT=3000 node .output/server/index.mjs`，日志 `/tmp/nuxt-r6b.log`（复验后已停止） |
| 后台 9000 | PID 32240，`vite`，cwd 本集成树 `cool-admin-vue` |
| 运行时 | Node v24.22.2；Nuxt 3.21.11；MySQL 8.0 / Redis（Docker） |
| 数据库 | 验收中（约 19:5x）Docker MySQL/Redis 容器被外部重建、库被清空；已用 `docs/teamflow/20261208-r14-nuxt-cms-saas/seed-demo.sql` 恢复（2 站点 / 16 文章 / 2 会员）。基础用户表仅剩 `admin`、角色表 1 条，`/sys/user`、`/sys/role` 返回 0 条属数据缺失，不作为回归缺陷 |

验收日期 2026-12-08（Asia/Shanghai）。所有结论均在上述实例上实测；数据库重置前完成的会员/后台证据保留了截图与响应摘要，重置后对前台主链路做了复测。

## 测试范围与不在范围

**范围**：PRD AC-1～AC-23 逐条验证；`/open/cms/*` 正常/边界/异常入参/跨站；SaaS 注册登录刷新登出改密改资料与站点隔离；Nuxt SSR/404/sitemap/robots/多站点/限流/负缓存/可观测；后台站点会员列表、启停、重置密码、字段脱敏；门禁与 `.gitignore`；既有 CMS/后台登录回归。

**不在范围**：真实短信/OAuth、支付订阅、内容编辑器与发布流程改造（PRD 非目标）；多实例部署下的共享限流（本轮为单实例进程内实现）；万级并发压测（用请求计数与 429 阈值替代）。

## AC 对照表

| AC | 结论 | 证据（2026-12-08） |
|---|---|---|
| AC-1 | 通过 | `cool-admin-nuxt/` 与两项目并列；`nuxt.config.ts` `ssr:true`、`nitro.preset='node-server'`、3000；`pnpm type-check` 0 error；`pnpm build` → Build complete，`node .output/server/index.mjs` 起在 3000 |
| AC-2 | 通过 | `curl /` 200（32,058B），HTML 直出 `<title>演示内容站 · 每日精选</title>` 与「城市醒来之前」；`/article/demo-news-01` 200，HTML 直出 `<h1>`、`<article>`、正文「第一班车」。客户端页面/组件 grep 无 `8001/8002/127.0.0.1`；HTML 中无后端地址 |
| AC-3 | 通过 | 首页杂志风大图 + 多栏 + 编辑推荐 + 最新（12 条文章链接、8 张封面图）；`/news` 200、h1「新闻」、分页；`/news?page=2` 200；无封面文章（种子 id 5/9 cover=NULL）走 `CoverImage` 占位图；390×844 移动端截图布局正常 |
| AC-4 | 通过 | 文章页 `<title>城市醒来之前 · 特稿`、`meta description`、`og:title/description/image/type/url` 齐全；article seo 缺省时回退栏目/site（site2 文章回退为站点标题） |
| AC-5 | 通过 | 不存在 slug `/article/nope-xyz-77` → **HTTP 404**；不存在栏目 `/no-such-channel` → 404；浏览器 Accept 下渲染统一 404 页（19,625B，含 404 与返回首页）；`sitemap.xml` 18 条不含 404 URL |
| AC-6 | 通过 | `sitemap.xml` 200，18 条（1 首页 + 3 栏目 + 14 文章），按站点生成；`robots.txt` 200，`Allow:/`、`Sitemap: http://127.0.0.1:3000/sitemap.xml` |
| AC-7 | 通过 | 默认域 → demo；`?site=newsdemo` 与 `x-site-code: newsdemo` → 第二内容站；site2 文章在 demo 域下 404；未知站点 `?site=nosite` → 404，不兜底 |
| AC-8 | 通过 | 5 个非法 slug（`INVALID_SLUG_n`）301 归一后 404；Nitro `backendCalls` 17→17（未回源）。后端 `open.ts` 在解析站点前用 `^[a-z0-9-]{1,120}$` 与正整数校验拒绝 |
| AC-9 | 通过 | Nitro 层：同一假 slug ×10 → `backendCalls` 16→17、`negativeHit` 1→10。后端层（`f7e2a03` 复验）：同一假 slug ×5 → `negativeCacheHits` 0→4（仅首请求回源）；`/open/cms/security` 计数持续累加 |
| AC-10 | 通过 | Nitro 层：第 61 次/分 → 429 + `Retry-After: 60`；20 次 404 后第 21 次 → 429 + `Retry-After: 600`。后端直连（`f7e2a03` 复验）：同 IP+站点 65 次 → 60×200 + 5×429，`Retry-After: 60`；另一 IP 20×404 + 2×429 后真实 slug → 429 `Retry-After: 600`；封禁按 IP+站点隔离（同 IP 访问 site2 仍 200） |
| AC-11 | 通过 | `/article/demo-news-01/` → 301 去尾斜杠；`/article/UPPER_Bad!` → 301 小写后 404；query 噪声不影响内容 |
| AC-12 | 通过 | `GET /api/security` 同时返回 nitro 计数与 backend 计数；`f7e2a03` 复验时 backend 段为 `totalRequests:86, negativeCacheHits:4, notFoundHits:25, rateLimited:9`，不再恒 0 |
| AC-13 | 通过 | MySQL 实查 5 表齐全；唯一约束 `(siteId,username)/(siteId,phone)/(siteId,email)`、identity `(siteId,provider,identifier)`、role `(siteId,code)`、member_role 三列；所有表外键数 0；字段驼峰 |
| AC-14 | 通过 | 注册/登录返回 access+refresh（7200/604800）；库中 `passwordHash` 为 `$2b$12$`；refresh 轮换后旧 refresh 401；登出后 refresh 401（幂等 200）；改密后旧 refresh 401、旧密码 401、新密码 200 |
| AC-15 | 通过 | site1 access + `x-site-id: 2` → `/app/saas/me`、`PATCH /me` 均 401「登录失效或站点不匹配」；跨站 resetPassword 返回「账号不存在」 |
| AC-16 | 通过 | register/login/refresh/logout/me/改资料/改密全部实测可用；login 支持 username 与 email 标识；返回统一 `{code,message,data}` |
| AC-17 | 通过 | 重复注册 409「用户名、手机或邮箱已注册」；不存在账号与错密码均 401「账号或密码不正确」；弱密码/短密码 400 统一规则文案 |
| AC-18 | 通过（静态） | `saas_member_identity(provider/data)`、`profile` JSON、`saas_role`/`saas_member_role` 实体与表存在；运行时角色判定未构造用例（最小可验证要求） |
| AC-19 | 通过 | `/login` `/register` `/account` 200；登录 Set-Cookie `saas_access/saas_refresh; Max-Age=7200/604800; HttpOnly; SameSite=Lax`；Playwright `document.cookie` 返回空串；SSR `/account` 直出昵称「QA 改名」。本轮续期复验（`124b816`）：过期 1h 的 access + 有效 refresh 请求 `/account` → 200 且 HTML 含用户名、下发 2 条新 cookie；换新 cookie 再请求 → 200 且无 Set-Cookie；过期 access + 有效 refresh 请求 `/` → 200、2 条新 cookie；refresh 已被消费 → 302 `/login?redirect=/account` 并下发 2 条 `Max-Age=0` 删除 cookie |
| AC-20 | 通过 | 匿名 `/account` → 302 `/login?redirect=/account`；伪造 cookie → 302；登录后资料/改密表单可用；改昵称后回显「QA 改名」，改密后新密码可登录 |
| AC-21 | 通过 | BUG-2/3/4/5 均已复验关闭：侧边栏「站点会员」可见并跳转 `/saas/member`；表格 9 列、行可见；`info/page/update/resetPassword` 均 200，`info` 字段白名单无 `passwordHash`；启停、重置密码通过。筛选：`siteId=1/2` 各 1 条、`keyWord` 命中 1/未命中 0、`status=0/1` 与组合均正确；9000 侧站点筛选 2→1 行、搜索命中 1/未命中 0、状态「禁用」→0 行/「启用」→2 行、站点+状态→1 行。列表脱敏：手机 `138****1234`、邮箱 `q***@example.com`，空值 `—`；详情保留完整联系方式。S25 全部满足 |
| AC-22 | 通过（R14 范围） | `cool-admin-nuxt` `pnpm type-check` 0 error、`pnpm build` 成功；`cool-admin-vue` `pnpm type-check`（vue-tsc）通过；`npx eslint src/modules/cms src/modules/saas` → No issues found。注：当前工作树另有其他 agent 未提交的 `modules/ai/*`、`cool-admin-vue/src/modules/ai/*` 改动会让全量 `npm run lint` 报 3 处 prettier，与 R14 交付无关 |
| AC-23 | 通过 | `.gitignore` 覆盖 `.nuxt/.output/.nitro/.cache/node_modules/.env*/dist/*.log`；`pnpm build` 后 `git status` 未出现构建产物 |

## 缺陷清单

### BUG-1（P1，后端）CMS 防刷 guard 计数按请求重置，后端负缓存/限流/封禁/指标全部失效 —— 已修复，复验关闭

> **复验（`f7e2a03`，8002 重新构建启动）**：75 次同 IP 详情 → 60×200 + 5×429（`Retry-After: 60`）；另一 IP 22 次不存在 slug → 20×404 + 2×429，随后真实 slug 仍 429（`Retry-After: 600`）；同 IP 访问 site2 仍 200（按 IP+站点隔离）；同一假 slug ×5 → `negativeCacheHits` 0→4；`/open/cms/security` 为 `{totalRequests:86,negativeCacheHits:4,notFoundHits:25,rateLimited:9}`。`guard.ts` 改为 `@Scope(ScopeEnum.Singleton)` 且不再继承 Request 作用域的 `BaseService`，根因消除。以下为首轮（`74b4e98`）缺陷记录。

- **复现**
  1. `for i in $(seq 1 65); do curl -s -o /dev/null -w '%{http_code}\n' 'http://127.0.0.1:8002/open/cms/article/detail?code=demo&slug=demo-news-01' -H 'X-Forwarded-For: 10.11.2.1'; done` → 65 次全部 `200`，无 429。
  2. 同一 IP 连续 25 次不存在的 slug（均 404）后，再请求真实 slug → `200`（未封禁）。
  3. `GET /open/cms/security` → `{"totalRequests":0,"negativeCacheHits":0,"notFoundHits":0,"rateLimited":0}`（即使刚完成 65 次详情请求）。
- **期望**：同一 IP+站点 60 次/分钟 → 429 + `Retry-After`；5 分钟内 20 次 404 → 封禁 10 分钟；负缓存命中计数与 `security` 统计持续累加。
- **实际**：计数随每次请求归零，后端层负缓存、限流、封禁、统计均不生效；仅 Nitro 边缘层在防（前台用户路径因此仍是安全的）。
- **证据**：上述 3 组实测（2026-12-08 19:3x 与重置后 20:0x 各复现一次）；`/api/security` 中 `backend` 段恒为 `{...0}`。
- **归属**：后端。根因方向：`CmsOpenGuardService` 继承 `BaseService`（`BaseService` 注入 `ctx` 使其实例为请求作用域），计数 `Map`/`bannedUntil` 存在实例字段上，每次请求新建实例即清零。建议改为模块级单例状态（或 Midway 显式 `ScopeEnum.Singleton`）并复测。

### BUG-2（P1，前端）后台「站点会员」列表表格高度 0，数据不可见 —— 已修复，复验关闭

> **复验（`88c24cf`，9000 dev）**：`cl-crud` 改为页面根节点后，Playwright 实测 `.el-table` 高度 **0px → 123px**，9 列表头、1 行数据（演示内容站 / qa_round2 / 启用 / 启用停用 / 重置密码）可见，分页「共 1 条」正常。以下为首轮缺陷记录。

- **复现**：9000 登录（admin）→ 直接访问 `/saas/member`；页面显示「共 5 条」与分页，但表头/数据行区域为空白。
- **期望**：表格正常渲染 5 行会员（站点/用户名/昵称/手机/邮箱/状态/操作）。
- **实际**：Playwright 实测 `.el-table` computed height = `0px`（5 个 `.el-table__row` 存在于 DOM 但被裁剪不可见）；对照既有 `/sys/user` 表格 height = `309.359px` 正常。CRUD 容器高度仅 104px。
- **证据**：截图 `qa-admin-member.png`；`rows:5 / tableH:0px`。根因方向：外层 `<div class="saas-member">` 未继承高度，`cl-crud`/`cl-table` 高度链断开。
- **归属**：前端。

### BUG-3（P1，前端）后台菜单缺少「站点会员」入口 —— 已修复，复验关闭

> **复验（`f7dc1f8`，菜单导入）**：`base_sys_menu` 共 147 条，`(id=147, 站点会员, /saas/member, viewPath modules/saas/views/member.vue, isShow=1)`；9000 侧边栏可见「站点会员」，点击跳转 `/saas/member` 正常。恢复定义 `docs/teamflow/20261208-r14-nuxt-cms-saas/saas-menu.json` 已入库。以下为首轮缺陷记录。

- **复现**：admin 登录后 `POST /admin/base/sys/menu/list` 返回 155 条菜单，全量 JSON 中无「站点会员」、无 `saas/member`；侧边栏只有 系统管理/AI 中台/支付中台/内容管理/数据管理/扩展管理。
- **期望**：AC-21「菜单可达」——运营可从后台菜单进入站点会员页。
- **实际**：只能手工输入 `/saas/member` 才能打开；模块 `config.ts` 只注册了 view，没有对应的菜单记录或菜单初始化脚本。
- **证据**：菜单接口响应；侧边栏截图 `qa-admin-home.png`。
- **归属**：前端（交付需补菜单数据/初始化方式，或说明由谁在「菜单管理」中导入）。

### BUG-4（P1，后端）站点会员列表的站点筛选与关键字搜索不生效 —— 已修复，复验关闭

> **复验（`7d7243a`，8002 重新构建 + 8001 实机）**：接口矩阵全部符合预期 —— 无筛选 `total=2`；`siteId=1`→1（qa_round2）；`siteId=2`→1（qa_site2_r3）；`keyWord=qa_site2_r3`→1；`keyWord=no-such-user-xyz`→0；`siteId=1+keyWord=qa`→1；`siteId=999`→0；`size=1` 第 1/2 页各 1 条且不重复；返回行字段仍为白名单、无 `passwordHash`。9000 侧实测：站点筛选后 2→1 行，搜索用户名/邮箱各命中 1 行，未命中 0 行并显示「暂无数据」。根因（`pageQueryOp` 未声明筛选/关键字参数）已消除。以下为首轮缺陷记录。

- **复现**（8002，admin token，库内两名会员：site1 `qa_round2`、site2 `qa_site2_r3`）：
  - `POST /admin/saas/member/page {"page":1,"size":10,"siteId":1}` → `total=2`，返回两条（含 site2）；
  - `{"siteId":2}` → 同样 `total=2` 两条；
  - `{"keyWord":"qa_site2_r3"}` 与 `{"keyWord":"no-such-user-xyz"}` → 均 `total=2` 两条；
  - 分页本身正常：`size=1` 第 1 页 → 1 条，第 2 页 → 另 1 条。
- **期望**：站点下拉按 `siteId` 过滤；关键字按用户名/手机/邮箱/昵称模糊匹配（DESIGN §2.3「顶部站点切换器 → 列表按 siteId 重查」「关键字搜索 → 查询」，验收项 S25）。
- **实际**：`pageQueryOp` 只声明了 `select` 与 `where`（站点数据权限），未声明 `fieldEq: ['siteId']` 与 `keyWordLikeFields`，框架因此忽略 `siteId`/`keyWord`，UI 上的「站点」下拉与搜索框变成无效控件。
- **证据**：上述 6 组接口响应；`cool-admin-midway/src/modules/saas/controller/admin/member.ts` 的 `pageQueryOp`。
- **归属**：后端。

### BUG-5（P2，前端）列表手机/邮箱未按设计脱敏，且缺状态筛选 —— 已修复，复验关闭

> **复验（`6e930c6` 前端 + `6e21541` 后端，8001/8002 换新代码后）**：列表邮箱 `q***@example.com`、手机 `138****1234`（临时写入验证后已恢复空值）、空值显示 `—`；页头新增「状态」筛选，选中后请求体为 `{"page":1,"size":20,"status":0}`；「禁用」→0 行、「启用」→2 行、站点+状态→1 行。接口层：`status=0/1`、字符串 `'0'/'1'`、与 `siteId`/`keyWord` 组合、分页均正确；临时停用 site2 会员后 `status=0`→1 条，恢复后→0 条。`status=2` 被忽略（非法枚举兜底，UI 不会发送），不作为缺陷。以下为原缺陷记录。

- **复现**（第 3 轮 9000，2026-12-08 20:2x）：`/saas/member` 列表行直接显示完整邮箱 `qa_round2@example.com`；页头只有「站点」下拉与搜索框，无「状态」筛选。
- **期望**：DESIGN §2.3/§无障碍与安全「手机/邮箱列表脱敏、详情完整」；验收截图清单 S25 明确要求「站点切换器、状态筛选、搜索、手机脱敏、邮箱脱敏」。
- **实际**：列表列 `prop: 'phone' / 'email'` 无格式化脱敏（库中会员未填手机，手机列为空，未实现脱敏同样成立）；状态筛选控件缺失。
- **证据**：截图 `r4-member-all.png`（完整邮箱可见）；`member.vue` 列定义与页头结构。接口白名单本身正确，不涉及数据泄露给无权限者。
- **归属**：前端。

### BUG-PM-1（P1，前端）access 过期后静默续期失败，会员被登出且 refresh 被白白消费 —— 已修复，复验关闭

> **复验（`124b816`，`pnpm build` 后 3000 → 8002）**：临时会员 `refresh_qa_02`（site1），用后端密钥签发「合法签名、已过期 1 小时」的 access 配有效 refresh：① `/account` → **200**，HTML 直出用户名，响应带 `saas_access Max-Age=7200` + `saas_refresh Max-Age=604800`；② 用新 cookie 再请求 → 200，`Set-Cookie` 数 0；③ `/` → 200，下发 2 条新 cookie；④ 同一 refresh 先被消费后再请求 `/account` → **302** `/login?redirect=/account`，下发 2 条 `Max-Age=0` 删除 cookie。正常登录后 `/account` 200、匿名 `/account` 302 均未回归。以下为 PM 验收缺陷记录。

- **现象**：会员登录 2 小时后 access 过期，刷新 `/account` 被 302 到 `/login`，7 天 refresh 被白白消费。
- **根因**：`getMember()` 续期成功后仍读请求里的旧 access；`refreshSession()` 的 `setCookie` 只写在内部 `/api/auth/me` 子请求响应，未回写页面响应。
- **修复**：续期后直接用返回的新 access 请求 `/me`；新增 `syncRequestCookies()` 合并 Set-Cookie 到请求头；新增 `server/middleware/session.ts` 在页面事件上续期并写页面响应。
- **证据**：上述 4 组 curl（状态码、Set-Cookie 头、HTML 用户名）；后端直连 refresh 二次使用 401「刷新令牌无效或已吊销」。
- **归属**：前端（`cool-admin-nuxt`）。

### BUG-6（P2，前端，历史遗留、非 R14 引入）CMS「站点管理」「内容模型」首屏不自动加载 —— 本轮不修，待产品决定

- **复现**：admin 登录 9000 → 侧边栏「内容管理 → 站点管理」，页面显示「暂无数据 / 共 0 条」，网络面板无 `POST /admin/cms/site/page`；点「刷新」后才发出请求并显示 2 个站点。`/cms/model` 同样：首屏无请求，点「刷新」才请求（库内该表为空，刷新后仍 0 行，但请求已发出）。
- **期望**：进入页面即按默认参数加载列表。
- **实际**：`site.vue` / `model.vue` 使用 `useCrud({ service: api })`，缺少第二个回调 `app => app.refresh()`；同仓库 pay 各页面与 `base/views/user/index.vue` 均为 `useCrud({ service }, app => app.refresh())`。
- **证据**：截图 `r4-site-menu-nav.png`；Playwright 请求记录「进入 `/cms/site` 无 page 请求，点击刷新后 rows 0→2 并出现 `POST /admin/cms/site/page`」。
- **归属**：前端。自 CMS 模块引入提交 `22b37a6` 起即如此，`7d7243a`、`c548c77` 均未改这两个文件，故不计入 R14 回归。前端在 `6e930c6` 中说明按本步范围不修，保持原状；建议产品/owner 决定是否另开工单，不影响 R14 验收。

### 观察（P2，不单独阻塞）注册接口契约与文档不一致

- `TECHNICAL.md` 将 `phone?`、`email?` 标为可选，但实际 `POST /app/saas/auth/register` 仅传 `siteId+username+password` 返回 400「用户名及手机或邮箱至少填写一项」；Nuxt 注册页也提示「手机号与邮箱至少填写一项」。属文档与实现不一致，建议后续统一（本轮不作为缺陷计数）。

## UI 与回归

- 前台：首页/栏目/文章/404/登录/注册/个人中心截图齐全；390×844 移动端首页正常；429 页与 404 页均为 SSR HTML（非 JSON 空壳）。本轮回归冒烟（3000）：`/` 200（32,058B）、`/news` 200（33,144B）、`/article/demo-news-01` 200（26,232B，HTML 含 `<title>城市醒来之前 · 特稿</title>` 与正文「第一班车」）、`/article/nope-r5` 404、`sitemap.xml` 200、`robots.txt` 200。
- 后台：`admin/123456` 可登录；`/cms/article` 正常（10 行、7 列表头、高度 453.75px）；`/saas/member` 正常（2 行、9 列、高度 209px，邮箱 `q***@example.com`、手机 `—`/`138****1234`、状态筛选可用）；`/cms/site` 首屏空态需手动刷新（BUG-6，历史遗留、本轮不修）；`/sys/user`、`/sys/role` 因数据库重置后基础数据仅剩 admin/1 角色，接口 200 但列表 0 条，属环境数据缺失，不作为缺陷。
- 数据一致性：禁用会员后登录 401，启用后恢复；重置密码后旧密码 401、新密码 200；跨站重置被拒。
- 数据库在验收中途被外部容器重建，重置前后关键链路都留有实测记录；重置后用 seed 恢复并复测通过。基础用户/角色数据未随 seed 恢复，旧后台页面的人数据回归本轮无法复测，已在上方注明。

## 发布建议

可进入产品验收。结论「全部通过」。

1. BUG-1～BUG-5、BUG-PM-1 已关闭；AC-1～AC-23 全部通过，无 P0/P1；P2 仅剩 BUG-6（非 R14 引入、本轮不修）。
2. BUG-6（CMS「站点管理/内容模型」首屏不自动加载）为历史遗留、非 R14 引入，前端本轮按范围未修，保持 P2 记录；建议产品决定是否另开工单，不阻塞 R14。
3. 转「产品验收」；是否发布由产品验收与决策验收决定。本轮不设 done。
