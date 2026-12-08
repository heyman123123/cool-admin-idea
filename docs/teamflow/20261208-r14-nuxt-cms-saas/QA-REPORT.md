## 验收结论

有缺陷。当前版本不能进入产品验收，建议回退至前端缺陷修复阶段；必须完成 Nuxt 前台与会员客户端交付，并将后端修复部署到验收端口后复验。

## 复验记录（后端修复 d7b68a6）

- 本轮复验基于 QA 报告提交 `e076eb9`，并核对后端修复提交 `d7b68a6`。
- `d7b68a6` 静态代码已补齐 BUG-3～BUG-5：显式 404、IP+站点 60 次/分钟限流、404 阈值封禁、slug 归一化、45 秒进程内负缓存和 `/open/cms/security` 指标。
- 修复提交的验证记录显示独立 8002 曾完成 guard 探针，但本轮 8002 未监听；8001 仍是旧工作树 `/Users/mopeiji/Desktop/cool-admin-idea/cool-admin-midway` 的 PID 58849。故 BUG-3～BUG-5 只能记为“代码核对通过、验收环境未复验”，不能记为端到端通过。
- 本轮实测 8001：`GET /open/cms/security`、`POST /app/saas/auth/login`、`GET /app/saas/me` 均返回 HTTP 200 + `code=1001 Not Found`；这证明验收端口仍未部署 `d7b68a6`。
- 本轮实测 3000 仍连接失败；`git ls-tree -r d7b68a6` 仍无 `cool-admin-nuxt/`、sitemap 或 robots，BUG-1（P0，前端）未修复，是当前不能放行的决定性缺陷。
- 本轮 Playwright 重新打开 9000，仍为既有 COOL-ADMIN 登录页；截图 `qa-recheck-admin.png` 已随复验评论附加。该页面不能替代缺失的 Nuxt 客户端页面。

## 环境与版本

- 验收日期：2026-12-08（Asia/Shanghai）。
- 验收分支：`agent/qa/merc-187`，基线 `d5f0bfc0fea390dbd799fb609e18fd9fa79ec6a9`。
- 交付提交：后端 `482d1c3`，后台前端 `ef7192e`；两提交均已通过静态提交内容核对。
- Node/npm：本机 Node v24.22.2，`npx` 可用。
- 8001：可访问，当前监听 PID 58849，根路径返回 302。
- 9000：可访问，当前监听 PID 32240，登录页 HTTP 200；Playwright 截图已随验收评论附加。
- 3000：不可访问，`curl http://127.0.0.1:3000` 返回连接失败；交付树也不存在 `cool-admin-nuxt/`。
- 数据库/Redis：未能在当前运行实例完成本轮 SaaS 数据链路验证；不能用构建通过替代真实接口证据。

## 测试范围与不在范围

范围覆盖 PRD AC-1~AC-23、R14 后端会员模块、后台会员页、已有 CMS 对外接口入口、端口可用性、交付树与静态安全/防刷实现。未完成项：需要 Nuxt 工程和可用会员数据的登录注册、跨站 token、刷新吊销、httpOnly cookie、SSR 首屏、完整 404/SEO、限流压测和数据库查询计数探针；这些不是跳过，而是因交付缺失/服务未接入而失败或阻塞。

## AC 对照表

| AC | 结论 | 证据 |
|---|---|---|
| AC-1 | 失败 | `git ls-tree -r ef7192e` 无 `cool-admin-nuxt/`；3000 连接失败。 |
| AC-2 | 失败 | 无 Nuxt 工程，无法执行 SSR curl；交付树只有 `cool-admin-midway/`、`cool-admin-vue/`。 |
| AC-3 | 失败 | 无首页、栏目、文章、统一 404 的 Nuxt 页面；3000 不可用。 |
| AC-4 | 失败 | 无 Nuxt SEO 渲染代码，无法验证文章/栏目/站点三级合并。 |
| AC-5 | 失败 | 无 Nuxt 真 404；后端 `CmsOpenService.articleDetail` 在无 articleId 分支抛出未显式设置 404 的异常（`open.ts:262-264`）。 |
| AC-6 | 失败 | 交付树无 `sitemap.xml`/`robots.txt` 实现。 |
| AC-7 | 失败 | 无 Nuxt 多站点域名/code 解析实现，无法验证优先级和串站隔离。 |
| AC-8 | 通过（静态） | 后端对 slug 使用 `^[a-z0-9-]{1,120}$`，id 校验正整数，且在解析站点前拒绝（`open.ts:229-241`）；未完成运行时查询日志探针。 |
| AC-9 | 部分通过 | 后端对文章负结果写入 45 秒缓存（`open.ts:246-264`、`270-284`）；无 Nitro 层，且 Redis 不可用时静默降级为直读 DB，未完成 N 次查询计数实测。 |
| AC-10 | 失败 | 提交树中未发现 IP+站点滑动窗口、60 次/分钟、404 封禁、429/Retry-After 实现。 |
| AC-11 | 失败 | 提交树中未发现大小写、尾斜杠、query 噪声归一化或重定向实现。 |
| AC-12 | 失败 | 提交树中未发现回源次数、缓存命中率、429 计数的日志或只读端点。 |
| AC-13 | 部分通过 | `482d1c3` 新增 5 个 SaaS 实体且无 TypeORM 外键、字段有 comment/dict；运行实例对 `/app/saas/auth/login` 返回 Not Found，未证明首次启动建表。 |
| AC-14 | 部分通过 | 静态代码实现 bcrypt、2 小时 access、7 天 refresh、refresh 句柄吊销；真实注册/登录/刷新/登出链路未运行通过。 |
| AC-15 | 部分通过 | 中间件静态校验 token siteId 与 `x-site-id`（`middleware/auth.ts:35-41`）；运行实例无 SaaS 路由，跨站越权无法形成真实证据。 |
| AC-16 | 失败 | 运行请求 `GET /app/saas/auth/login` 返回 HTTP 200、`{"code":1001,"message":"/app/saas/auth/login Not Found"}`；Nuxt 客户端页面不存在。 |
| AC-17 | 部分通过 | 静态代码统一登录失败文案、密码规则和重复检查；真实请求及数据库重复记录未验证。 |
| AC-18 | 通过（静态） | `saas_member_identity` 有 password provider 与扩展 data，`profile` 为 JSON，且存在 role/member_role 实体；未验证角色运行时判断。 |
| AC-19 | 失败 | 无 `cool-admin-nuxt/`，无 `/login`、`/register`、`/account`、httpOnly cookie 或 SSR 登录态实现。 |
| AC-20 | 失败 | 无 Nuxt account 页面、服务端重定向和资料/改密交互。 |
| AC-21 | 部分通过 | `ef7192e` 有后台会员列表、站点筛选、启停、重置密码，字段白名单不含 passwordHash；9000 登录页可打开，但未登录无法完成菜单权限与真实接口验证，运行 8001 也未注册该接口。 |
| AC-22 | 阻塞 | 前端交付评论声明 type-check/build 通过，后端交付评论声明 lint/build 通过；但 Nuxt 工程不存在，且本验收环境未能运行目标提交的完整端到端服务，不能据此判定全量门禁通过。 |
| AC-23 | 失败 | `ef7192e:.gitignore` 未覆盖 `.nuxt/`、`.output/`、`.nitro/`、`.cache/` 等 Nuxt 产物；Nuxt 工程缺失。 |

## 缺陷清单

### BUG-1（P0，前端）缺少 Nuxt3 SSR 前台与会员客户端

- 复现：检查 `git ls-tree -r ef7192e --name-only | rg 'cool-admin-nuxt'`，无输出；访问 `http://127.0.0.1:3000` 连接失败。
- 期望：存在并可启动 `cool-admin-nuxt`，提供 SSR 首页、栏目、文章、404、登录、注册、account、sitemap、robots。
- 实际：目录和运行服务均不存在，AC-1~7、19~20 无法交付。
- 证据：交付提交 `ef7192e` 文件树；3000 curl HTTP 000。

### BUG-2（P0，后端）会员 SaaS 路由未在运行环境生效

- 复现：`curl -i -X GET http://127.0.0.1:8001/app/saas/auth/login -H 'Accept: application/json'`。
- 期望：登录接口存在；错误方法至少返回路由层可识别的 405/统一参数错误，而不是路由不存在。
- 实际：HTTP 200，响应 `{"code":1001,"message":"/app/saas/auth/login Not Found"}`；无法完成注册、登录、刷新、登出、me 和跨站验证。
- 证据：8001 实测响应；交付提交 `482d1c3` 声称新增接口，说明代码与运行实例/交付基线不一致。

### BUG-3（P0，后端）不存在文章的 slug 分支不是明确 HTTP 404

- 复现：审查 `cool-admin-midway/src/modules/cms/service/open.ts:262-264`，`!articleId` 分支 `throw new CoolCommException('文章不存在')` 未传 404。
- 期望：不存在 slug/id 统一 HTTP 404，并渲染/返回真 404。
- 实际：该分支与其他显式 `404` 分支语义不一致，存在由框架按默认错误码输出 200 的风险；当前无 Nuxt 层兜底。
- 证据：`482d1c3` 代码行；需修复后用 HTTP 响应实测确认。

### BUG-4（P0，后端）未实现 AC-10 限流与 404 封禁

- 复现：审查 `482d1c3` 文件树与 `CmsOpenService`，未发现 IP+站点窗口计数、429、Retry-After 或 404 封禁实现。
- 期望：每 IP+站点 60 次/分钟限流，5 分钟内 404 命中至少 20 次后封禁 10 分钟。
- 实际：不存在限流代码，无法防止假链接请求线性穿透。
- 证据：`git ls-tree` 未发现相关 R14 文件；`open.ts` 仅有负缓存。

### BUG-5（P1，后端）缺少 URL 归一化与防刷可观测指标

- 复现：审查 `482d1c3` 交付树及 `CmsOpenService`/`CmsCacheService`，未发现大小写/尾斜杠/query 归一、回源计数、缓存命中率或 429 计数。
- 期望：归一化减少缓存碎片，并能观测回源次数、命中率和 429 计数。
- 实际：只有文章负缓存 key，未提供归一和指标。
- 证据：静态代码核对；AC-11、AC-12 无运行证据。

## UI 与回归

- Playwright 打开 `http://127.0.0.1:9000` 成功，页面跳转 `/login`，可见用户名、密码、验证码、登录按钮；截图 `admin-login.png` 已随评论附加。该页面是既有后台登录页，不等同于 R14 Nuxt 页面。
- 8001 既有 `/open/cms/*` 无站点标识时返回 HTTP 200 + `code=1001`，说明既有接口仍可访问；但本轮无法证明新增代码与该运行进程一致。
- 未执行真实管理员登录、会员菜单、分页/搜索/排序、启停/重置密码，因为运行实例没有对应 SaaS 路由且目标 Nuxt 应用缺失；不将未测写成通过。

## 发布建议

不发布，结论为「有缺陷」。先由前端补齐 `cool-admin-nuxt` 及 Nuxt 真实运行链路，后端确认 482d1c3 已部署到验收实例并补上真 404、限流、归一、指标；随后在 MySQL/Redis 可用且有至少两个站点的环境复验 AC-1~AC-23，重点保留 SSR HTML、HTTP 状态码、查询计数、429、token 站点隔离、httpOnly cookie 和后台白名单截图/响应证据。

复验裁定：BUG-3～BUG-5 在 `d7b68a6` 中代码核对通过，但因 8001 未部署该提交，不关闭运行时验收项；BUG-1 仍为未修复的 P0 前端缺陷。
