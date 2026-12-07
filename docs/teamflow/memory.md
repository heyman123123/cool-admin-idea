# TeamFlow 产品记忆（cool-admin-idea）

> 跨需求的产品级约定 / 技术栈决策 / 待办。按主题维护、同主题覆盖同一行（幂等），不做变更日志。

## 技术栈与模块约定

- **栈**：后端 `cool-admin-midway`（Midway.js + TypeORM 0.3.20 + MySQL），前端 `cool-admin-vue`（Vue3 + Element Plus + Vite + @cool-vue/crud）。一个业务域 = 后端一个 module + 前端一个 module，实体无外键（靠 `xxxId` 逻辑关联）。
- **CMS 内容配置化（20261207-r11）**：① 语言来源统一走字典 `cms_lang`（种子在 `cool-admin-midway/src/modules/dict/db.json`，预置 zh-cn/en/ja），前端唯一入口 `cool-admin-vue/src/modules/cms/hooks/use-cms-lang.ts`（`useCmsLang() -> { langOptions, langCodes, isEmpty, fallbackOf }`），article/channel/site 三处不得再写死语言数组；空字典兜底链＝站点 `langs` → 字典首项 → `zh-cn`，并给可读提示。② 内容模型字段定义用数组行编辑器 `components/field-editor.vue`（经 `useUpsert` 的 `component.vm` 挂载，`form.fields` 实时为数组），仍提交 `fields:any[]` 走后端 `service/model.ts#validateFields`（后端为唯一校验权威），前端仅展示与阻断、不静默吞错。③ 字段类型前后端镜像：`cool-admin-vue/src/modules/cms/constants.ts#CMS_FIELD_TYPE_OPTIONS` ↔ 后端 `CMS_FIELD_TYPES`，改类型须同步两侧。④ 文章正文用内置 `cl-editor-tinymce`（HTML 存 `cms_article_lang.content`），不改后端表结构/发布/权限/对外 API。
- **CMS 多站点（20261207-r7）**：站点为一级实体、`siteId` 做归属与数据权限，`tenant.enable=false`（同组织统一运营，不做 SaaS）；多语言用 `_lang` 表（结构/状态字段主表、标题/正文/SEO 进 `_lang`，缺译回退 `defaultLang`）；审核为一级审批；定时发布/下线用 `@midwayjs/cron @Job` 幂等 update；对外只读 API 走 Redis 缓存，按「站点+语言版本号 INCR」失效 + Redis 故障降级直读 DB；三级 SEO 文章>栏目>站点按语言合并；站点数据权限经中间件校验 `x-cms-site-id` + `cms_site_user`。不引入 ES、不分库。
- **Nuxt CMS 前台与站点会员（20261208-r14）**：前台 `cool-admin-nuxt/` 为**独立编辑风设计系统**（不引入 Element Plus；token 见 `design/nuxt-cms/tokens.css`、规范见 `docs/teamflow/20261208-r14-nuxt-cms-saas/DESIGN.md` §7），视觉原型在 `design/nuxt-cms/*.html`；数据只经 Nitro server route 代理 `GET /open/cms/*`，浏览器不直连 8001；后台「站点会员」`modules/saas/views/member.vue` 沿用 r7 后台规范与 `useCmsSite` 站点切换器，**无新增、无硬删除、列表/详情不回显密码**。

## AI 中台模块约定（20261207-r1）

- 数据权限单一来源：`getScope()` 与 `applyScope()` 统一在 `cool-admin-midway/src/modules/ai/service/data-scope.ts`（导出 `DataScope` 类型 + `getScope(ctx, teamEntity, memberEntity)` + `applyScope(qb, scope)`）；usage/report 及 apikey/team/member 均引用此处，禁止各自再写一份。
- usage 的 `getScope()` / `applyScopeToQueryBuilder()` 保留为 public 薄委托（外部 apikey/team/member 依赖）；report 走原生 SQL 的 `scopeSql` 保留局部映射。

## 待办 / 开放项

- CMS 定时任务：单实例先用 `@Job` 幂等；若生产多实例再切 `@cool-midway/task`+Redis 分布式任务。
- CMS 对外 `sitemap/robots` 由 20261208-r14 承接（AC-6，P1），产物在 `cool-admin-nuxt` 侧生成，不改既有 `/open/cms/*` 契约。
