# R14 QA 验收报告（Nuxt3 SSR CMS + 站点会员）

## 验收结论

**有缺陷**，暂不进入产品验收。

- 无 P0 缺陷；剩 1 个 P1（BUG-4）与 1 个 P2（BUG-5）。
- BUG-1（后端防刷）已关闭；BUG-2（表格高度 0）、BUG-3（菜单入口）已由 `88c24cf`、`f7dc1f8` 修复并**本轮复验关闭**。
- 前台读者主链路（SSR、404、SEO、多站点、限流 429/封禁、会员 httpOnly/SSR）全部通过。
- 新发现：后台站点会员列表的**站点筛选与关键字搜索无效**（BUG-4，后端 pageQueryOp 未接参），以及**列表手机/邮箱未脱敏、缺状态筛选**（BUG-5，前端/设计）。
- 按归属转「后端修复」（BUG-4）。

## 环境与版本

| 项 | 值 |
|---|---|
| 代码 | `feat/integration-verify` @ `f7dc1f8`（本轮复验；首轮基线 `74b4e98`，后端修复 `f7e2a03`） |
| 后端 8001 | PID 4948，cwd 本集成树 `cool-admin-midway`（dev 实例） |
| 后端 8002 | PID 92240，`f7e2a03` 构建 + `PORT=8002 NODE_ENV=local node bootstrap.js`，日志 `/tmp/backend-8002-f7e2a03.log` |
| Nuxt 3000 | PID 67987，`NUXT_API_BASE=http://127.0.0.1:8002 PORT=3000 node .output/server/index.mjs`，日志 `/tmp/nuxt-3000.log` |
| 后台 9000 | PID 32240，`vite`，cwd 本集成树 `cool-admin-vue`，`/dev/` 代理至 8001 |
| 运行时 | Node v24.22.2；Nuxt 3.21.11；MySQL 8.0 / Redis（Docker） |
| 数据库 | 验收中（约 19:5x）Docker MySQL/Redis 容器被外部重建、库被清空；已用 `docs/teamflow/20261208-r14-nuxt-cms-saas/seed-demo.sql` 恢复（2 站点 / 16 文章）并重跑冒烟，`/`、`/news`、`/article/demo-news-01`、`/sitemap.xml`、`/robots.txt`、404 均恢复正确 |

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
| AC-19 | 通过 | `/login` `/register` `/account` 200；登录 Set-Cookie `saas_access/saas_refresh; Max-Age=7200/604800; HttpOnly; SameSite=Lax`；Playwright `document.cookie` 返回空串；SSR `/account` 直出昵称「QA 改名」 |
| AC-20 | 通过 | 匿名 `/account` → 302 `/login?redirect=/account`；伪造 cookie → 302；登录后资料/改密表单可用；改昵称后回显「QA 改名」，改密后新密码可登录 |
| AC-21 | **失败** | BUG-2/BUG-3 已复验关闭：侧边栏「站点会员」可见并跳转 `/saas/member`；表格 123px、9 列、行可见；`info/page/update/resetPassword` 均 200 且无 passwordHash；启停、重置密码（UI 按钮 + 接口）通过。仍失败项：站点筛选与关键字搜索无效（BUG-4，`siteId=1`/`siteId=2`/`keyWord` 均返回全量 2 条）；列表手机/邮箱未脱敏、缺状态筛选（BUG-5） |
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

### BUG-4（P1，后端）站点会员列表的站点筛选与关键字搜索不生效

- **复现**（8002，admin token，库内两名会员：site1 `qa_round2`、site2 `qa_site2_r3`）：
  - `POST /admin/saas/member/page {"page":1,"size":10,"siteId":1}` → `total=2`，返回两条（含 site2）；
  - `{"siteId":2}` → 同样 `total=2` 两条；
  - `{"keyWord":"qa_site2_r3"}` 与 `{"keyWord":"no-such-user-xyz"}` → 均 `total=2` 两条；
  - 分页本身正常：`size=1` 第 1 页 → 1 条，第 2 页 → 另 1 条。
- **期望**：站点下拉按 `siteId` 过滤；关键字按用户名/手机/邮箱/昵称模糊匹配（DESIGN §2.3「顶部站点切换器 → 列表按 siteId 重查」「关键字搜索 → 查询」，验收项 S25）。
- **实际**：`pageQueryOp` 只声明了 `select` 与 `where`（站点数据权限），未声明 `fieldEq: ['siteId']` 与 `keyWordLikeFields`，框架因此忽略 `siteId`/`keyWord`，UI 上的「站点」下拉与搜索框变成无效控件。
- **证据**：上述 6 组接口响应；`cool-admin-midway/src/modules/saas/controller/admin/member.ts` 的 `pageQueryOp`。
- **归属**：后端。

### BUG-5（P2，前端）列表手机/邮箱未按设计脱敏，且缺状态筛选

- **复现**：`/saas/member` 列表行直接显示完整邮箱 `qa_round2@example.com`（手机列同样原样输出）；页头只有「站点」下拉与搜索框，无「状态」筛选。
- **期望**：DESIGN §2.3/§无障碍与安全「手机/邮箱列表脱敏、详情完整」；验收截图清单 S25 明确要求「站点切换器、状态筛选、搜索、手机脱敏、邮箱脱敏」。
- **实际**：列表列 `prop: 'phone' / 'email'` 无格式化脱敏；状态筛选控件缺失。
- **证据**：截图 `qa-member-list.png`（完整邮箱可见）；`member.vue` 列定义与页头结构。
- **归属**：前端。

### 观察（P2，不单独阻塞）注册接口契约与文档不一致

- `TECHNICAL.md` 将 `phone?`、`email?` 标为可选，但实际 `POST /app/saas/auth/register` 仅传 `siteId+username+password` 返回 400「用户名及手机或邮箱至少填写一项」；Nuxt 注册页也提示「手机号与邮箱至少填写一项」。属文档与实现不一致，建议后续统一（本轮不作为缺陷计数）。

## UI 与回归

- 前台：首页/栏目/文章/404/登录/注册/个人中心截图齐全；390×844 移动端首页正常；429 页与 404 页均为 SSR HTML（非 JSON 空壳）。
- 后台：既有 `/sys/user` 列表正常（height 309px），`admin/123456` 可登录，CMS 站点/栏目/文章接口未回归；`/admin/saas/member/info|page|update|resetPassword` 均 200 且白名单无 `passwordHash`。
- 数据一致性：禁用会员后登录 401，启用后恢复；重置密码后旧密码 401、新密码 200；跨站重置被拒。
- 数据库在验收中途被外部容器重建，重置前后关键链路都留有实测记录；重置后用 seed 恢复并复测通过。

## 发布建议

不发布。结论「有缺陷」。

1. BUG-1、BUG-2、BUG-3 已关闭。
2. 后端修 BUG-4：在 `pageQueryOp` 增加 `fieldEq: ['a.siteId']`（或等价站点过滤）与 `keyWordLikeFields: ['a.username','a.phone','a.email','a.nickname']`，复验筛选/搜索与分页组合。
3. 前端修 BUG-5：列表手机/邮箱脱敏、补状态筛选，复验 S25。
4. 全部 AC 通过且无 P0/P1 后再转产品验收；本轮不设 done。
