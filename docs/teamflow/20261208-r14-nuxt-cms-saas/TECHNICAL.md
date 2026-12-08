## 后端方案

### 模块边界

新增 `cool-admin-midway/src/modules/saas`，只负责站点会员与 C 端认证；站点实体继续复用 `cms_site`，不修改既有 `cms_*` 表和 `/open/cms/*` 返回结构。会员接口通过 `siteId` 与 JWT 中的 `siteId` 双重校验隔离站点。

### 数据表与索引

| 表 | 关键字段 | 索引/约束 |
| --- | --- | --- |
| `saas_member` | `siteId`、`username`、`phone`、`email`、`passwordHash`、`profile`、`status`、`lastLoginTime` | `(siteId, username/phone/email)` 唯一；密码仅存 bcrypt 散列 |
| `saas_member_identity` | `siteId`、`memberId`、`provider`、`identifier`、`data` | `(siteId, provider, identifier)` 唯一；当前 provider 为 password |
| `saas_role` | `siteId`、`code`、`name`、`permissions`、`status` | `(siteId, code)` 唯一 |
| `saas_member_role` | `siteId`、`memberId`、`roleId` | 三列联合唯一；无外键 |
| `saas_member_token` | `siteId`、`memberId`、`jti`、`expiresAt`、`revokedAt` | `jti` 唯一；refresh 吊销使用 `revokedAt` |

所有实体继承 `BaseEntity`，关系通过 ID 逻辑关联，不声明 TypeORM 外键。

### 接口契约

公共接口均返回 Cool Admin 统一结构 `{ code, message, data }`；错误码沿用框架，HTTP 状态码如下：400 参数/密码规则、401 登录或令牌无效、403 站点不匹配、404 站点/会员不存在、409 注册标识重复。

| 方法 | 路径 | 入参 | 返回 |
| --- | --- | --- | --- |
| POST | `/app/saas/auth/register` | `siteId, username, password, phone?, email?, nickname?, profile?` | `member`（白名单）+ `accessToken`/`refreshToken` |
| POST | `/app/saas/auth/login` | `siteId, identifier`（用户名/手机/邮箱）, `password` | 同注册；不存在与密码错误统一为“账号或密码不正确” |
| POST | `/app/saas/auth/refresh` | `siteId, refreshToken` | 新 access/refresh；旧 refresh 句柄立即吊销 |
| POST | `/app/saas/auth/logout` | `refreshToken` | `{ success: true }`，幂等 |
| GET | `/app/saas/me` | Header `Authorization: Bearer <access>`、`x-site-id` | 不含 `passwordHash` 的会员资料 |
| PATCH | `/app/saas/me` | 同上；`nickname?、profile?` | 更新后的会员资料 |
| PATCH | `/app/saas/password` | 同上；`oldPassword、password` | `{ success: true }`，吊销该会员旧 refresh |
| POST | `/admin/saas/member/resetPassword` | 管理员 token；`id、siteId、password` | `{ success: true }` |

后台 `page/info/update` 仅返回白名单字段，删除能力不开放；非超管的站点范围由既有 `CmsSiteService` 中间件上下文注入并在 `pageQueryOp` 再过滤。

### 认证与安全

access JWT 有效期 2 小时，refresh JWT 有效期 7 天，均带 `type、siteId、memberId`，refresh 额外带唯一 `jti`。refresh 句柄写入 `saas_member_token`，刷新和登出都会吊销旧句柄。SaaS 中间件仅对 `app/saas` 受保护接口校验 access，并要求 `token.siteId === x-site-id`；注册、登录、刷新、登出为免后台 token 的公共接口。密码规则为至少 8 位且同时含字母和数字，bcryptjs cost=12。

### 权限点、字典与初始化

模块配置名为“站点会员”。会员 `status`、角色 `status`、身份 `provider` 使用实体 `dict`。本轮不写默认会员、角色或密码到 `db.json`；菜单由后台菜单管理导出，不手写 `menu.json`，避免生成不可用的站点权限菜单。

### 对既有功能的影响

仅新增模块与 `bcryptjs` 依赖；不改变 CMS 实体、文章发布、站点对外只读接口。模块 middleware 对 `/admin/saas/*` 复用 CMS 站点上下文，对 `/app/saas/*` 只处理 SaaS token，不读取后台 `ctx.admin`，两套认证域隔离。

### 验证记录

实现后执行 `npm run lint`；接口联调需要 MySQL/Redis 运行并准备一个启用的 `cms_site`。

### CMS 对外只读接口（R14 前台消费）

Nuxt 只经 `server/api/**` 调这些接口，浏览器不直连后端；站点由 Nuxt 按域名解析成 `code` 后透传。统一返回 `{ code, message, data }`，`code=1000` 为成功。

| 方法 | 路径 | 入参 | 返回 |
| --- | --- | --- | --- |
| GET | `/open/cms/site` | `code` | 站点信息：`id/name/code/domain/logo/defaultLang/langs/theme/seo` |
| GET | `/open/cms/channel` | `code`、`lang?` | 栏目树，节点含 `id/parentId/code/type/orderNum/name/path/seo/_fallback/children` |
| GET | `/open/cms/article` | `code`、`lang?`、`channelId?`、`channelCode?`、`page?`、`size?`（上限 50） | `{ list, pagination: { page, size, total } }`，条目含 `id/channelId/cover/author/isTop/isRecommend/publishedAt/title/summary/slug/seo/_fallback` |
| GET | `/open/cms/article/detail` | `code`、`lang?`、`id` 或 `slug` | 文章详情；不存在、未发布、跨站、负缓存命中均返回 **HTTP 404** |
| GET | `/open/cms/security` | 无 | 进程内防刷统计：`totalRequests/negativeCacheHits/notFoundHits/rateLimited` |

只返回 `status=2` 且 `publishedAt<=now` 的内容；`lang` 缺失时回退站点 `defaultLang`，再缺则用原文并置 `_fallback=true`。同一 IP+站点 60 次/分钟，5 分钟内 20 次文章 404 后封禁 10 分钟，超限返回 **429** 并带 `Retry-After`。

### 缺陷修复记录（R14 联调：`GET /open/cms/article` 500）

- 现象：`GET /open/cms/article?code=demo&lang=zh-cn&page=1&size=10` 返回 `{"code":1001,"message":"Unknown column 'distinctAlias.a_id' in 'field list'"}`，导致首页、栏目页、sitemap 全部 500。
- 根因：查询用 `.select('a.*')` 选原始列后再 `skip/take` 分页。TypeORM 在有 join 时会把 skip/take 改写成 `SELECT DISTINCT distinctAlias.a_id ...` 子查询，而原始 select 不会把 `id` 映射成 `a_id`，MySQL 报未知列。
- 修复：`open.ts` 与后台 `article.ts` 的分页查询去掉 `.select('a.*')`（交给 TypeORM 按实体别名选择列），并把 `skip/take` 改为 `offset/limit`；两处 leftJoin 都是 1:1，不会产生重复行。缓存键与返回结构不变。
- 验证：`npm run lint` 0 problem；8001 实测列表 `code=1000`，demo `total=14`、newsdemo `total=2`、`channelCode=tech` `total=2`；size=5 翻 4 页共 14 条 id 无重复；后台 `/admin/cms/article/page` 带管理员 token 返回 200 且含 `title/channelName`；3000 首页/`/news`/文章/sitemap 均 200，不存在的 slug 仍 404。

### QA 缺陷修复记录（BUG-2～BUG-5）

- BUG-2：复现确认 8001 的旧进程工作目录为 `/Users/mopeiji/Desktop/cool-admin-idea/cool-admin-midway`，不是本交付分支；当前提交构建后的独立进程在 8002 已注册 `/app/saas/auth/login`，POST 请求进入业务并返回“站点不存在或未启用”（404），不是路由 Not Found。结论为运行环境未部署目标提交，代码无需改路由。
- BUG-3：文章无 `articleId`、未发布、跨站和负缓存命中统一通过 `CoolCommException(..., 404)` 返回真 404；补充单元级调用验证，错误对象 `statusCode=404`。
- BUG-4：新增 CMS 对外请求保护：按 IP+站点滑动窗口 60 次/分钟；5 分钟内累计 20 次文章 404 后封禁 10 分钟；超限抛 429 并设置 `Retry-After`。
- BUG-5：新增 URL slug 大小写/首尾斜杠归一化、进程内 45 秒负缓存兜底，以及 `/open/cms/security` 只读统计（总请求、负缓存命中、404、429 计数）。

### QA 复验缺陷修复记录（BUG-1：防刷计数按请求重置）

- 现象：同一 IP 直连 `GET /open/cms/article/detail` 65 次全部 200；连续 22 次不存在 slug 后真实 slug 仍 200；`GET /open/cms/security` 恒为全 0。
- 根因：`CmsOpenGuardService` 继承 `BaseService`，而 `BaseService` 声明为 `ScopeEnum.Request`；计数器 `Map`/`bannedUntil` 存在实例字段上，每次请求新建实例即清零，后端负缓存、限流、封禁、统计全部失效。
- 修复：`guard.ts` 不再继承 `BaseService`（本服务只使用入参 `ctx`，未使用基类能力），改为 `@Provide() + @Scope(ScopeEnum.Singleton)`，计数跨请求共享。接口与阈值不变；多实例部署仍需替换为共享 Redis 实现（原设计已注明）。
- 验证（8001，修复后热更新）：
  - 同一 `X-Forwarded-For` 连续 65 次详情：60×200 + 5×429，429 带 `Retry-After: 60`。
  - 另一 IP 连续 22 次不存在 slug：20×404 + 2×429；随后真实 slug 返回 429 且 `Retry-After: 600`。
  - 同一假 slug ×5：`negativeCacheHits` 0→4，`totalRequests` 80→85。
  - `/open/cms/security` 统计持续累加：`totalRequests=85, negativeCacheHits=4, notFoundHits=25, rateLimited=9`。
  - 门禁：`npx eslint src/modules/cms/service/guard.ts` → No issues found。

### QA 复验缺陷修复记录（BUG-4：站点会员列表筛选/搜索不生效）

- 现象：`POST /admin/saas/member/page` 传 `siteId=1` 或 `siteId=2` 都返回两条（含对方站点）；`keyWord=qa_site2_r3` 与不存在的关键字都返回两条。
- 根因：`member.ts` 的 `pageQueryOp` 只配了 `select` 与数据权限 `where`，没有声明 `fieldEq`/`keyWordLikeFields`，框架不会把 `siteId`、`keyWord` 转成查询条件，UI 控件成为无效参数。
- 修复：补 `keyWordLikeFields: ['a.username','a.phone','a.email','a.nickname']`；站点筛选在 `where` 中按入参 `siteId` 追加 `a.siteId = :querySiteId`，与既有 `cmsSiteIds` 数据权限条件叠加（先站点权限，再用户筛选）。返回字段仍为白名单，不含 `passwordHash`。
- 验证（8001，修复后热更新；库内 site1 `qa_round2`、site2 `qa_site2_r3`）：
  - 无筛选 `total=2`；`siteId=1` → 1 条（qa_round2）；`siteId=2` → 1 条（qa_site2_r3）。
  - `keyWord=qa_site2_r3` → 1 条；`keyWord=no-such-user-xyz` → 0 条。
  - 组合：`siteId=1 + keyWord=qa_site2_r3` → 0；`siteId=2 + keyWord=qa_site2_r3` → 1；`siteId=1 + keyWord=qa_round2` → 1。
  - 分页：`size=1, siteId=1` → `total=1`，第 2 页为空；所有返回行无 `passwordHash`。
  - 门禁：`npx eslint src/modules/saas/controller/admin/member.ts` → No issues found。

### BUG-5 后端部分：后台会员列表消费 `status` 筛选

- 现象：前端已下发 `{"status":0}` / `{"status":1}`，但 `POST /admin/saas/member/page` 返回结果不变（`status=0` 仍返回启用会员）。
- 根因：与 BUG-4 同类，`pageQueryOp.where` 只消费 `siteId` 与 `cmsSiteIds`，未把 `status` 转成条件。
- 修复：`where` 中在 `status` 为 `0/1`（兼容字符串）时追加 `a.status = :queryStatus`。必须显式判断 `0`，不能依赖 truthy。
- 验证（8003，当前 `dist` 构建）：
  - 两名会员均启用：`status=0` → 0 条，`status=1` → 2 条。
  - 用后台 update 将 site2 会员停用：`status=0` → 1 条（该会员），`status=1` → 1 条（site1 会员）；`siteId=2&status=0` → 1，`siteId=2&status=1` → 0。
  - 测试后已恢复该会员为启用（`total=2`）。
  - 门禁：`npx eslint src/modules/saas/controller/admin/member.ts` → No issues found。
- 说明：`status` 为 `0` 时不能写成 `if (status)`；手机/邮箱脱敏与状态下拉属前端，已由前端 `6e930c6` 完成。
