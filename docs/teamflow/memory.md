# TeamFlow 产品记忆（cool-admin-idea）

> 跨需求的产品级约定 / 技术栈决策 / 待办。按主题维护、同主题覆盖同一行（幂等），不做变更日志。

## 技术栈与模块约定

- **栈**：后端 `cool-admin-midway`（Midway.js + TypeORM 0.3.20 + MySQL），前端 `cool-admin-vue`（Vue3 + Element Plus + Vite + @cool-vue/crud）。一个业务域 = 后端一个 module + 前端一个 module，实体无外键（靠 `xxxId` 逻辑关联）。
- **CMS 多站点（20261207-r7）**：站点为一级实体、`siteId` 做归属与数据权限，`tenant.enable=false`（同组织统一运营，不做 SaaS）；多语言用 `_lang` 表（结构/状态字段主表、标题/正文/SEO 进 `_lang`，缺译回退 `defaultLang`）；审核为一级审批；定时发布/下线用 `@midwayjs/cron @Job` 幂等 update；对外只读 API 走 Redis 缓存，按「站点+语言版本号 INCR」失效 + Redis 故障降级直读 DB；三级 SEO 文章>栏目>站点按语言合并；站点数据权限经中间件校验 `x-cms-site-id` + `cms_site_user`。不引入 ES、不分库。

## AI 中台模块约定（20261207-r1）

- 数据权限单一来源：`getScope()` 与 `applyScope()` 统一在 `cool-admin-midway/src/modules/ai/service/data-scope.ts`（导出 `DataScope` 类型 + `getScope(ctx, teamEntity, memberEntity)` + `applyScope(qb, scope)`）；usage/report 及 apikey/team/member 均引用此处，禁止各自再写一份。
- usage 的 `getScope()` / `applyScopeToQueryBuilder()` 保留为 public 薄委托（外部 apikey/team/member 依赖）；report 走原生 SQL 的 `scopeSql` 保留局部映射。

## 待办 / 开放项

- CMS 定时任务：单实例先用 `@Job` 幂等；若生产多实例再切 `@cool-midway/task`+Redis 分布式任务。
- CMS 对外 API `sitemap/robots`（源 PRD 11.4 可选）列为 P2，后续评估。
