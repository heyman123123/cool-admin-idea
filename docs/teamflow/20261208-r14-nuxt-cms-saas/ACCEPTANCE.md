# R14 产品验收报告（Nuxt3 SSR CMS + 站点会员）

## 验收结论

**通过，建议进入「决策验收」。**

- AC-1～AC-23 全部通过。上一轮唯一不通过项 AC-19（静默续期）已由前端 `124b816` 修复，本轮 PM 复验通过（见「BUG-PM-1 复验」）。
- 主流程可用：SSR 直出、真 404、三级 SEO、sitemap/robots、多站点、负缓存/限流/封禁、会员注册登录/续期/资料/改密/登出、后台站点会员列表/筛选/脱敏/启停/重置密码，均在 3000 / 9000 实测通过。
- 无 P0/P1 遗留；P2 仅 BUG-6（历史遗留、非 R14 引入）。最终 go/no-go 由 owner 在「决策验收」决定。

## 环境与版本

| 项 | 值 |
|---|---|
| 代码 | `feat/integration-verify` @ `124b816`（本轮复验；`59ecadb` 为 QA 文档） |
| 后端 8002 | `PORT=8002 NODE_ENV=local node bootstrap.js`（PID 81794，当前 `dist`） |
| Nuxt 3000 | PM 以 `NUXT_API_BASE=http://127.0.0.1:8002 PORT=3000 node .output/server/index.mjs` 启动（PID 85409，`124b816` 构建），验收后已停止 |
| 后台 9000 | Vite（PID 32240），上一轮 PM 已用 headless Chrome + CDP 实际登录、点击、截图；本轮改动仅 `cool-admin-nuxt`，后台未受影响 |
| 数据库 | MySQL 8.0（Docker），`saas_member` 含 QA/PM/前端验收账号（见文末测试数据） |
| 验收时间 | 首轮 2026-12-08 21:5x～22:0x；复验 2026-12-08 22:1x（Asia/Shanghai） |

## AC 对照表

| AC | 结论 | 产品验收证据（2026-12-08，PM 实测） |
|---|---|---|
| AC-1 | 通过 | `cool-admin-nuxt/` 与两项目并列，62 个文件已入库；`ssr:true`、`nitro.preset='node-server'`；`node .output/server/index.mjs` 在 3000 启动成功；`pnpm type-check` 0 error（本轮重跑）。`pnpm build` 沿用 QA 结果（`.output` 即其产物）。 |
| AC-2 | 通过 | `curl /` 200，HTML 直出 `<title>演示内容站 · 每日精选</title>` 与「城市醒来之前」；`/article/demo-news-01` 200/26,232B，HTML 直出 `<title>城市醒来之前 · 特稿</title>`、`<h1>` 与正文「第一班车」。页面源码无后端地址。 |
| AC-3 | 通过 | 首页杂志风大图 + 多栏 + 编辑推荐 + 最新；`/news` 200；无封面文章走 `CoverImage` 占位（QA 证据）。截图 `pm-nuxt-home.png`。 |
| AC-4 | 通过 | 文章页 `<title>城市醒来之前 · 特稿</title>`、`meta description`、`og:title/description/image/type/url` 齐全，栏目文案参与合并。 |
| AC-5 | 通过 | `/article/nope-pm-xyz` 与 `/no-such-channel-pm` 均 **HTTP 404**；浏览器 Accept 下渲染统一 404 页（19,681B，标题「页面走丢了」）；sitemap 18 条不含 404 URL。 |
| AC-6 | 通过 | `sitemap.xml` 200，18 条（1 首页 + 3 栏目 + 14 文章）；`robots.txt` 200，`Allow: /` 且 `Sitemap: http://127.0.0.1:3000/sitemap.xml`。 |
| AC-7 | 通过 | 默认域 → 演示内容站；`?site=newsdemo` 与 `x-site-code: newsdemo` → 第二内容站；`?site=nosite` → **404**，不兜底。非法 code（如含 `_`）被忽略并按域名解析，属入参容错，不作为缺陷。 |
| AC-8 | 通过 | 非法 slug/栏目返回 404；后端在站点解析前用正则/正整数校验（QA 逐条探针）。PM 复核：10 次假 slug 仅 1 次回源。 |
| AC-9 | 通过 | 同一假 slug ×10 → `nitro.negativeHit 0→9`、`backend.totalRequests 7→8`（仅首请求回源）；连续请求不线性增加后端查询。 |
| AC-10 | 通过 | Nitro 层：同 IP 65 次 → **60×200 + 5×429**，`Retry-After: 60`；同 IP 22 次假链接 → **20×404 + 2×429**，随后真实 slug 仍 429，`Retry-After: 600`；另一 IP 访问同文 200（按 IP 隔离）。 |
| AC-11 | 通过 | `/article/demo-news-01/` → 301 去尾斜杠；`/article/UPPER_Bad!` → 301 小写后 404；query 噪声不影响内容。 |
| AC-12 | 通过 | `GET /api/security` 返回 Nitro 与后端两段计数；负缓存、404、429 计数均随实测增长（见 AC-9/AC-10）。 |
| AC-13 | 通过 | MySQL 实查 5 张 `saas_*` 表齐全；`information_schema` 中 **外键数 0**；库内密码为 `$2b$12$`（4/4）。 |
| AC-14 | 通过 | 登录返回 access/refresh；refresh 换取新 token 实测 200，旧 refresh 立即 401；登出吊销 refresh；改密后旧密码 401、新密码 200。 |
| AC-15 | 通过 | site1 access + `x-site-id: 2` → `/app/saas/me` **401「登录失效或站点不匹配」**；同站 200。跨站重置密码被拒（QA）。 |
| AC-16 | 通过 | `register/login/refresh/logout/me/profile/password` 全部实测可用，统一 `{code,message,data}`；登录支持 username/email 标识。 |
| AC-17 | 通过 | 重复注册 409「用户名、手机或邮箱已注册」；不存在账号与错密码均 **401「账号或密码错误」**；弱密码 400「密码长度至少 8 位，且同时包含字母和数字」。 |
| AC-18 | 通过（静态） | `saas_member_identity`、`profile`、`saas_role`/`saas_member_role` 表与实体存在；运行时角色判定未构造业务用例（符合「最小可验证」）。 |
| AC-19 | 通过 | httpOnly：登录 `Set-Cookie` 带 `HttpOnly; SameSite=Lax`，SSR `/account` 直出昵称。**续期路径复验通过**（`124b816`）：合法签名但已过期 1h 的 access + 有效 refresh 请求 `/account` → **200**，HTML 直出 `refresh_qa_02`，响应 2 条新 cookie（`saas_access Max-Age=7200`、`saas_refresh Max-Age=604800`，均 HttpOnly/SameSite=Lax）；用新 cookie 再请求 → 200 且 **0 条 Set-Cookie**；同一过期 access + 新 refresh 请求 `/` → 200、下发新 cookie、页头直出用户名；refresh 已消费 → 302 并下发 2 条 `Max-Age=0` 删除 cookie。详见 BUG-PM-1 复验。 |
| AC-20 | 通过 | 匿名 `/account` → 302 `/login?redirect=/account`；登录后 `/account` 200 且直出昵称；改昵称后 `/account` 回显新值（已还原）；改密后旧密码 401、新密码 200（已还原）；登出清空两个 cookie。 |
| AC-21 | 通过 | 9000 实测：侧边栏「站点会员」可达 `/saas/member`；表格 9 列、4 行、高度 229px；邮箱 `p***@example.com`、手机空值 `—`，无密码字段；「状态」筛选选「禁用」→ `{"page":1,"size":20,"status":0}`、0 行/暂无数据，选「启用」→ 4 行；页内关键字搜索 `qa_round2` → 1 行；「重置密码」弹窗与「启用/停用」确认框均可打开。截图 `pm-9000-member.png`。 |
| AC-22 | 通过 | PM 重跑：`cool-admin-nuxt pnpm type-check` 0 error、`cool-admin-vue pnpm type-check` 0 error、`npx eslint src/modules/saas src/modules/cms` → No issues found。`pnpm build` 沿用 QA 结果。 |
| AC-23 | 通过 | `.gitignore` 覆盖 `.nuxt/.output/.nitro/.cache/dist/.env*/*.log`；`git status` 未被 Nuxt 构建产物污染（`build/cool/eps.*` 与 `src/index.ts` 为运行中 dev 服务/打包器生成，见遗留问题）。 |

## PM 实测主流程摘要

- **前台 3000**：首页、栏目、文章 SSR 直出；真 404；sitemap/robots；多站点；三级 SEO；负缓存与限流/封禁全部按阈值生效。
- **会员**：Nuxt 注册 → 自动登录（httpOnly cookie）；`/account` SSR 直出资料；改昵称回显；改密后新旧密码行为正确；登出清 cookie；重复注册 409、统一登录失败文案、弱密码 400；跨站 token 401。
- **后台 9000**：admin 登录 → 侧边栏「站点会员」→ 列表/筛选/搜索/脱敏/操作弹窗，逐项点击验证。
- **工程门禁**：Nuxt / Vue 类型检查与后端 R14 模块 eslint 均通过。

## 缺陷清单

### BUG-PM-1（P1，前端）access 过期后静默续期失败，会员被登出且 refresh 被白白消费 —— 已修复，复验关闭

- **现象**：会员登录后，access token 2 小时过期。此时刷新 `/account`（或任何走 `getMember` 的受保护页面）会被 302 到 `/login`，但浏览器仍持有 7 天有效的 refresh cookie。
- **复现**（2026-12-08 22:0x，代码 `4c2d8e4` / 业务代码 `6e21541`）：
  1. `curl -c /tmp/repro.jar -X POST http://127.0.0.1:3000/api/auth/login -H 'Content-Type: application/json' -d '{"identifier":"pm_accept_r14","password":"Pm123456"}'` → 200，jar 中有 `saas_access` + `saas_refresh`。
  2. `curl -b /tmp/repro.jar http://127.0.0.1:3000/account` → 200，HTML 含「PM验收」。
  3. 模拟 access 过期：`R=$(jar 中的 saas_refresh)`；`curl -H "Cookie: saas_access=expired.pm.token; saas_refresh=$R" http://127.0.0.1:3000/account` → **302 `/login?redirect=/account`**，响应头**无 Set-Cookie**。
  4. 用同一 `$R` 直连后端：`POST http://127.0.0.1:8002/app/saas/auth/refresh {"refreshToken":"$R","siteId":1}` → **401「刷新令牌无效或已吊销」**，说明第 3 步已成功调用续期并轮换/消费了 refresh，但新 token 没有落到浏览器。
- **预期**：access 失效但 refresh 有效时，SSR 静默续期成功，`/account` 仍为登录态并下发新 `saas_access`/`saas_refresh`（这正是 `server/utils/auth.ts` 中 `refreshSession` 注释声明的行为，也是 AC-19「刷新页面仍保持登录态」的会话语义）。
- **实际**：续期后仍按旧 access 请求 `/me`，失败即清 cookie 并 302；302 响应没有任何 `Set-Cookie`。用户被迫重新登录，7 天 refresh 形同虚设。
- **影响**：登录 2 小时后刷新页面必被登出；下一次访问连 refresh 也已被消费，无法自愈。
- **证据**：上述 4 步命令与状态码；`/account` 302 响应头；后端 refresh 401。
- **根因方向**（供修复参考，不代替技术方案）：
  - `cool-admin-nuxt/server/utils/auth.ts` 的 `getMember()` 在 `refreshSession()` 成功后仍用 `getCookie(event, ACCESS_COOKIE)` 取 access，读到的是**请求里的旧 cookie**，不是 `refreshSession` 返回的新 token；
  - `refreshSession()` 里 `setCookie()` 写在内部 `/api/auth/me` 子请求的响应上，经 `useRequestFetch()` 路由中间件调用时未回写到外层页面响应（302 无 `Set-Cookie` 可佐证），需要把新 token 显式用于本次 `requestMe` 并把 cookie 下发到页面响应。
- **归属**：前端（`cool-admin-nuxt`）。

> **复验（`124b816`，2026-12-08 22:1x，3000 → 8002）**：前端改为续期后直接使用返回的新 access，并新增 `server/middleware/session.ts` 在页面事件上续期、把新 cookie 同步到页面响应与请求头。PM 用后端密钥签发「合法签名但已过期 1h」的 access 复验：
>
> | 场景 | 结果 |
> | --- | --- |
> | 过期 access + 有效 refresh → `GET /account` | **200**，HTML 直出 `refresh_qa_02`；2 条 Set-Cookie，`Max-Age=7200/604800`，均 `HttpOnly; SameSite=Lax` |
> | 用上一步新 cookie 再请求 `/account` | **200**，`Set-Cookie` 数 **0**（有效 access 不重复续期） |
> | 过期 access + 新 refresh → `GET /` | **200**，2 条新 cookie，页头 HTML 直出用户名 |
> | 已消费 refresh + 过期 access → `/account` | **302** `/login?redirect=/account`，2 条 `Max-Age=0` 删除 cookie |
> | 正常登录 → `/account`；匿名 → `/account` | 200 直出用户名；302 `/login?redirect=/account` |
>
> 回归：`/` `/news` `/article/demo-news-01` 200、`/article/nope-pm-r6` 404、`sitemap.xml`/`robots.txt` 200。**关闭。**

## 遗留问题与分级

| 编号 | 级别 | 问题 | 处理建议 |
|---|---|---|---|
| BUG-6 | P2（历史遗留） | `/cms/site`、`/cms/model` 首屏不自动加载，需手动刷新 | 非 R14 引入；建议另开工单，不阻塞本需求 |
| OBS-1 | P2 | `TECHNICAL.md` 写 phone/email 可选，实际注册要求手机/邮箱至少一项 | 后续统一文档或接口契约，不阻塞 |
| OBS-2 | P3（环境） | 工作树有 `cool-admin-vue/build/cool/eps.json`、`eps.d.ts` 修改与 `cool-admin-midway/src/index.ts` 未跟踪文件 | 均为运行中的 dev 服务/打包器生成，未入库；验收后由环境清理 |
| OBS-3 | —（非缺陷） | 非法 `?site` code（如 `nosite_pm`）被忽略并回退域名解析 | 入参容错，有效但不存在的 code 仍 404，符合 AC-7 |

## 测试数据

首轮 PM 通过 Nuxt 注册了两名站点会员用于验收：`pm_accept_r14`（site1，资料/改密/登出用例）与 `pm_reg_refresh_215817`（site1，注册续期探针）。续期复验使用 `refresh_qa_02`（site1，member id=6）。平台无硬删除（AC-21 明确不含硬删除），保留在库中；如需清理请由 owner/后端在「决策验收」后处理。

## 是否建议进入决策验收

**是。** AC-1～AC-23 全部通过，BUG-PM-1 已修复并复验关闭，无 P0/P1 遗留；仅 BUG-6（历史遗留、非 R14 引入）保持 P2。是否合并/发布由 owner 在「决策验收」决定，若发布前希望顺手清理 BUG-6，可另开工单。
