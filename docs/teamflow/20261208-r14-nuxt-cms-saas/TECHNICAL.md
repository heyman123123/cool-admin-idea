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

实现后执行 `npm run lint`；当前工作树缺少依赖安装产生的 `node_modules/.bin/mwts`，因此需在具备依赖的环境补跑 lint 与数据库启动验收。接口联调需要 MySQL/Redis 运行并准备一个启用的 `cms_site`。
