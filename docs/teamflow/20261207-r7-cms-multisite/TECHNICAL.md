# TECHNICAL · CMS 多站点内容管理模块

> 基线依赖：无（全新业务域 `modules/cms`，落于 cool-admin 8.x 现有能力）。
> 本文只写技术实现：数据模型 / 后端接口 / 前端拆分 / 状态管理 / 关键点与边界 / 测试策略 / 任务拆分。设计观感以 `DESIGN.md` 为准，AC 以 `PRD.md` 为准。
> 一句话判断：**一个后端 module + 一个前端 module，站点(siteId)做归属与数据权限，语言相关字段拆到 `_lang` 表，状态机收口在 `CmsArticleService`，定时与缓存各自独立服务，对外只读 API 走 `controller/open` + Redis 版本号失效。**

---

## 1. 落地原则（沿用仓库硬规则）

- 后端 `cool-admin-midway/src/modules/cms/`、前端 `cool-admin-vue/src/modules/cms/`，一个业务域一对 module，不跨模块乱引用。
- 实体全部继承 `../../base/entity/base` 的 `BaseEntity`，**无 `@ManyToOne/@OneToMany` 外键**，靠 `siteId/channelId/articleId/modelId` 逻辑关联。
- Controller 用 `@CoolController({...})` 声明 6 个通用 CRUD，**不重写** `add/delete/update/info/list/page`；业务动作写 `@Post('/xxx')` 单层驼峰路径；Controller 加 `@Provide()`，Service `@Provide() extends BaseService`。
- 数据库走 TypeORM API（`pageQueryOp` 的 `join/select/where`），不写裸 SQL；统计类可用 `setSql` 且必须参数化。
- 前端 CRUD 统一 `@cool-vue/crud`（`useCrud/useTable/useUpsert`），复用 `editor-wang` / `cl-upload` / `cl-view-group`，不新增 UI 依赖。
- 质量门：后端 `npm run lint`、前端 `pnpm type-check` / `pnpm lint` 全 0 problem。

---

## 2. 架构总览

```
后端  cool-admin-midway/src/modules/cms/
  config.ts                 name/description/middlewares:[CmsSiteMiddleware]
  entity/{site,channel,channel_lang,model,article,article_lang,article_site,article_version,site_user}.ts
  controller/admin/{site,channel,model,article,site_user}.ts   → 后台 CRUD + 文章动作
  controller/open/{site,channel,article}.ts                    → 对外只读（/open 前缀自动免 JWT）
  service/site.ts          站点解析 + 数据权限（siteWhere/applySitePermission/assertSiteAccess）
  service/channel.ts       栏目 upsert（主表 + _lang 同提交）、树、删除
  service/model.ts         内容模型（fields 校验）
  service/article.ts       状态机 + 版本快照 + 分发 + 多语言保存
  service/publish.ts       到点发布/下线（幂等 update + 缓存失效）
  service/cache.ts         对外缓存：版本号 + 读写降级
  service/open.ts          对外聚合查询（site/channel/article）+ SEO 合并
  service/seo.ts           三级 SEO 合并纯函数
  util/xss.ts              富文本白名单过滤
  middleware/site.ts       解析 x-cms-site-id + 越权 403
  schedule/publish.ts      @Job 每分钟扫描

前端  cool-admin-vue/src/modules/cms/
  config.ts  index.ts(useCms)  store/{site,index}.ts  hooks/useSite.ts
  views/{site,channel,model,article,article/edit,review,site-user}/...
  components/{site-switcher,status-tag,lang-tabs,field-designer,seo-form,schedule-setting,distribute-dialog,version-drawer}.vue
```

数据流：后台写 → `CmsArticleService.transition()` 改状态并写 `cms_article_version` → 触发 `CmsCacheService.bumpVersion(siteCode, lang)` 使对外缓存失效；对外读 → `CmsOpenService` 只查 `status=2 且 publishedAt<=now`，按 `siteCode+lang+版本号` 取缓存，miss 回源 DB（Redis 故障直接回源）。

---

## 3. 数据模型与存储

9 张表（表名 `cms_*`），统一 `BaseEntity`（`id/createTime/updateTime/tenantId`）。`_lang` 结构：**语言无关字段留主表，标题/正文/SEO/扩展值进 `_lang`**。字段明细见源 PRD §5.2，下表为契约摘要。

| 表 / 实体 | 关键字段 | 唯一 / 索引 | 说明 |
|---|---|---|---|
| `cms_site` / `CmsSiteEntity` | name, code, domain, logo, defaultLang, langs(json), theme, status, seo(json), orderNum, remark | `code` 唯一 | 站点一等实体；`seo` 支持 `byLang` 覆盖 |
| `cms_channel` / `CmsChannelEntity` | siteId, parentId, code, type, modelId, listTemplate, detailTemplate, linkUrl, isShow, status, orderNum, remark | `(siteId,parentId)`、`(siteId,code)` 唯一 | 树形，语言无关 |
| `cms_channel_lang` / `CmsChannelLangEntity` | channelId, siteId, lang, name, path, seo(json) | `(channelId,lang)` 唯一、`(siteId,lang,path)` | 栏目翻译 |
| `cms_model` / `CmsModelEntity` | siteId(可空=全局), name, code, type, fields(json[]), isSystem, status, remark | `code` 索引 | `fields` 定义扩展字段 |
| `cms_article` / `CmsArticleEntity` | siteId, channelId, modelId, cover, author, source, sourceUrl, status, isTop, isRecommend, scheduledPublishAt, publishedAt, scheduledOfflineAt, offlineAt, viewCount, reviewRemark, orderNum, remark | `(siteId,channelId,status)`、`(siteId,status,publishedAt)`、`(siteId,status,scheduledPublishAt)` | 主表只存结构/状态 |
| `cms_article_lang` / `CmsArticleLangEntity` | articleId, siteId, lang, title, subtitle, slug, summary, content(longtext), contentFormat, extra(json), tags(json), seo(json) | `(articleId,lang)` 唯一、`(siteId,lang,slug)` | 文章翻译（含正文/SEO/extra） |
| `cms_article_site` / `CmsArticleSiteEntity` | articleId, siteId, channelId, seo(json), status, publishedAt | `(articleId,siteId)` 唯一、`(siteId,status)` | 多站分发，快照+站点级覆盖 |
| `cms_article_version` / `CmsArticleVersionEntity` | articleId, version, snapshot(json), action, operatorId, remark | `articleId` 索引 | 每次状态流转一条 |
| `cms_site_user` / `CmsSiteUserEntity` | userId, siteId | 两列索引 | 站点数据权限落点 |

**状态枚举**（`cms_article.status`，前后端一致）：`0 草稿 / 1 待审核 / 2 已发布 / 3 已下线 / 4 已驳回 / 5 定时待发布 / 6 定时待下线`。

**软删除 × 唯一索引（重要决策）**：`config.default.ts` 的 `cool.crud.softDelete=true`，软删除行的 `code/(xId,lang)` 仍占用唯一索引，会导致「删了再建同 code/同翻译」冲突。因此：
- 站点/栏目/模型/文章主表：保留框架软删除；业务唯一键（`code`）**删除后不复用**（前端提示）。
- 翻译/关系/快照表（`cms_channel_lang`、`cms_article_lang`、`cms_article_site`、`cms_site_user`、`cms_article_version`）：**在 service 内用 `repository.delete()` 硬删**，避免占位，且这些表无回收需求。

**JSON 字段**：`langs`、`fields`、`seo`、`extra`、`tags`、`snapshot` 均 `type:'json'`（MySQL 5.7+/8.0），高频繁筛选字段已提升为实体列（status/publishedAt/scheduled*）。

---

## 4. 后端接口设计

> 自动路由规则：`/<controller 子目录或文件名>/<module>/<文件名>/<method>`。后台：`/admin/cms/<file>/<method>`；对外：`/open/cms/<file>/<method>`（`/open` 不在 `/admin`、`/app` 前缀下，**自动免 token**）。返回统一 `{ code:1000, message, data }`（`this.ok()`）。

### 4.1 后台通用 CRUD（`controller/admin/*`）
| 实体 | 路由前缀 | 接口 |
|---|---|---|
| 站点 | `/admin/cms/site` | add/delete/update/info/list/page |
| 栏目 | `/admin/cms/channel` | add/delete/update/info/list/page + `save`/`detail`（带 `_lang`）+ `tree` |
| 内容模型 | `/admin/cms/model` | add/delete/update/info/list/page |
| 文章 | `/admin/cms/article` | add/delete/update/info/list/page + `save`/`detail`/动作（见 4.2） |
| 站点授权 | `/admin/cms/site_user` | add/delete/update/info/list/page |

- 列表/分页接受 `lang`（缺省用当前站点 `defaultLang`），`pageQueryOp` 按该 `lang` `leftJoin` `_lang` 表取 title/name；多表必须写 `select`（主表别名 `a`）。
- 文章列表 `pageQueryOp`：`keyWordLikeFields:['b.title','b.summary']`、`fieldEq:['channelId','status','isTop','isRecommend']`、`select:['a.*','b.title','b.summary','c.name AS channelName']`、`join:[{entity:CmsArticleLangEntity,alias:'b',condition:'a.id=b.articleId AND b.lang=:lang',type:'leftJoin'},{entity:CmsChannelLangEntity,alias:'c',condition:'a.channelId=c.channelId AND c.lang=:lang',type:'leftJoin'}]`、`where: ctx => CmsSiteService.siteWhere(ctx)`、`addOrderBy:{isTop:'DESC',publishedAt:'DESC'}`。

### 4.2 文章自定义动作（`controller/admin/article.ts`）
| 方法 | 路径 | 入参 | 说明 |
|---|---|---|---|
| POST | `/admin/cms/article/save` | `{ article:{...}, langs:{ [lang]:{title,subtitle,slug,summary,content,contentFormat,extra,tags,seo} } }` | 新建/编辑，主表+各语言同事务 upsert |
| GET | `/admin/cms/article/detail` | `?id=&lang?` | 返回主表+全部语言行，供编辑页 tab |
| POST | `/admin/cms/article/submit` | `{ ids:number[] }` | 0/4 → 1，写 version |
| POST | `/admin/cms/article/approve` | `{ id, scheduledPublishAt? }` | 1→2（立即）或 1→5（未来时间） |
| POST | `/admin/cms/article/reject` | `{ id, reviewRemark }` | 1→4，回写 reviewRemark |
| POST | `/admin/cms/article/publish` | `{ id }` | 3→2，publishedAt=now |
| POST | `/admin/cms/article/offline` | `{ id }` | 2→3，offlineAt=now |
| POST | `/admin/cms/article/setSchedule` | `{ id, scheduledPublishAt?, scheduledOfflineAt? }` | 设定时（2→6 / 1→5） |
| POST | `/admin/cms/article/cancelSchedule` | `{ id, type:'publish'\|'offline' }` | 5→1 / 6→2，清计划字段 |
| POST | `/admin/cms/article/distribute` | `{ id, sites:[{siteId,channelId,seo?}] }` | 写 `cms_article_site`（≥2 站） |
| POST | `/admin/cms/article/unDistribute` | `{ id, siteId }` | 取消某站分发 |
| GET | `/admin/cms/article/preview` | `?id=&lang?` | 预览（含未发布，仅登录可见） |
| GET | `/admin/cms/article/version` | `?articleId=` | 版本快照列表 |

### 4.3 对外只读 API（`controller/open/*`，免 token，只读 `status=2 且 publishedAt<=now`）
| 方法 | 路径 | 入参 | 说明 |
|---|---|---|---|
| GET | `/open/cms/site/info` | `?code=&lang?` | 站点信息 + 默认 SEO（按语言） |
| POST | `/open/cms/channel/list` | `{ siteCode, lang?, parentId? }` | 栏目树（isShow=1、启用），名称按 lang 缺译回退 |
| POST | `/open/cms/article/page` | `{ siteCode, lang?, channelCode?, keyword?, page, size }` | 已发布文章分页 |
| GET | `/open/cms/article/info` | `?siteCode=&lang?=&id=` 或 `?slug=` | 文章详情（含合并 SEO），`viewCount` 自增（P2，可开关） |

- 用 `siteCode` 暴露，不暴露内部 `siteId`；`lang` 缺省用站点 `defaultLang`；缺译回退并在响应带 `_fallback:true`。
- 错误码复用框架 `RESCODE`：找不到站点/文章 → 404 语义；参数缺失 → 400；不泄漏内部堆栈。

---

## 5. 关键实现点与边界

### 5.1 站点隔离与数据权限（AC-13/14）
- `middleware/site.ts`（`@Middleware() implements IMiddleware<Context,NextFunction>`，挂在 `config.ts` 的 `middlewares`）：仅对 `/admin/cms/**` 生效——`ctx.admin` 为空（open 路由）直接 `next()`；解析请求头 `x-cms-site-id`，校验是否在授权集合，越权 `ctx.status=403` 后 `throw new CoolCommException('无权访问该站点内容', 403)`；通过则挂 `ctx.cmsSiteId / ctx.cmsSiteIds`。
- `service/site.ts`（`CmsSiteService`）为**唯一权限来源**，提供：
  - `resolveSiteContext(ctx): Promise<{ isSuper:boolean; siteId:number|null; siteIds:number[]|'ALL' }>`：超管（`ctx.admin.username==='admin'`）`siteIds:'ALL'`；非超管查 `cms_site_user` 得 `siteIds`；`siteId` = 头 `x-cms-site-id` 或唯一授权站。
  - `getAuthorizedSiteIds(userId): Promise<number[]|'ALL'>`。
  - `siteWhere(ctx): Promise<any[]>`：返回 `pageQueryOp.where` 的元组；超管 `[]`；非超管：指定站点 → `[['a.siteId = :cmsSiteId',{cmsSiteId:siteId},true]]`；聚合 → `[['a.siteId IN (:...cmsSiteIds)',{cmsSiteIds},true]]`。
  - `applySitePermission(qb, ctx)`：给自定义 QueryBuilder 追加同样条件（防御式双保险）。
  - `assertSiteAccess(ctx, siteId)`：动作类接口（distribute/offline…）先校验目标站授权，否则 403。
- 新增 `insertParam: ctx => ({ siteId: ctx.cmsSiteId })`；跨站读接口一律经 `siteWhere`/`applySitePermission`，**禁止裸 where**（每个 list/page 要有单测覆盖）。
- 隔离两层：① 行级 `siteId` 过滤；② 用户授权集合。**不启用框架多租户**（`tenant.enable=false`）。

### 5.2 多语言读写与缺译回退（AC-15/16）
- 站点 `langs` 决定语言 tab；`langs` 为空视为仅 `defaultLang`。
- `CmsArticleService.saveWithLangs` / `CmsChannelService.saveWithLangs`：主表 upsert 后，对 `langs` 各键 upsert `_lang` 行（`(articleId,lang)`/`(channelId,lang)` 唯一），**每语言独立写，互不覆盖**；保存前强校验默认语言行至少含 `title`/`name`。
- 回退纯函数 `pickLang(rows, lang, defaultLang)`：`lang` 行存在且关键字段非空 → 用之；否则回退 `defaultLang` 行，命中回退时返回值附 `_fallback:true`；默认语言仍缺 → 视为未配置（列表跳过 / 详情 404）。

### 5.3 状态机与版本快照（AC-6/7/8/9）
- 状态流转全部收口在 `CmsArticleService.transition(id, action, payload, ctx)`，内部用**一张流转表**校验合法起点，非法流转抛 `CoolCommException('当前状态不允许该操作')`。副作用（写 `publishedAt/offlineAt/reviewRemark/清计划字段`）与 `cms_article_version`（`snapshot=主表+各语言 _lang`、`operatorId=ctx.admin.userId`、`action`、`remark`）在同一事务内完成。
- 对外可见条件唯一收口：`status=2 AND publishedAt<=now`（定时待下线 6 仍在可见期，直到到点）。**禁止**在别处手写「已发布」判断。

### 5.4 定时发布 / 下线（AC-10/11/12）
- `schedule/publish.ts`：`@Job('cmsPublishJob',{cronTime:'0 * * * * *',start:true})` 每分钟第 0 秒扫描，调用 `CmsPublishService.publishDue()/offlineDue()`。
- 幂等原子写法：`repo.update({status:5, scheduledPublishAt:LessThanOrEqual(now)}, {status:2, publishedAt:now, scheduledPublishAt:null})`（下线同理 6→3），多实例重复执行无副作用（`where status=5` 保证只命中一次）。
- 变更后按受影响 `(siteCode,lang)` 调 `CmsCacheService.bumpVersion` 失效对外缓存；单实例用 `@Job`，生产多实例再切 `@cool-midway/task`+Redis（记 memory）。

### 5.5 对外 Redis 缓存（AC-18）
- `service/cache.ts`（`CmsCacheService`，`@InjectClient(CachingFactory,'default') cache: MidwayCache`）：
  - Key：`cms:{siteCode}:{lang}:ver`（版本号）、`cms:{siteCode}:{lang}:site` / `:channel:{parentId|root}` / `:article:list:{channelCode|all}:{page}:{size}:{hash(keyword)}` / `:article:detail:{id|slug}`；所有读 key 拼当前 `ver`。
  - `getVersion(siteCode,lang): Promise<number>`、`bumpVersion(siteCode,lang): Promise<void>`：优先 Redis `INCR`，若 `MidwayCache` 未暴露 `incr` 则 get+set+1（注释并发上限，TTL 兜底）。
  - `remember<T>(key, ttlMs, loader): Promise<T>`：miss 回源 `loader()`；**所有 Redis 读写 try/catch 后降级直读 DB，不抛错**（AC：Redis 不可用不报错）。
- TTL：站点/栏目 600s、文章 300s（集中 `config`）。写/发布/下线/编辑/定时生效/分发变更 → 失效对应 `(siteCode,lang)`。

### 5.6 三级 SEO 合并（AC-19）
- `service/seo.ts` 纯函数 `mergeSeo({articleLang,channelLang,site,lang})`：同语言优先级 `文章 seo > 栏目 seo > 站点 seo.byLang[lang] || 站点 seo`；`title` 兜底 `articleLang.title`，`description` 兜底 `articleLang.summary`，`robots` 默认 `index,follow`；缺译按 5.2 回退。仅对外 `article/info` 调用，返回合并结果 + 可用语言列表 `[{lang,url}]`（供 hreflang）。

### 5.7 富文本 XSS（反面目标 6）
- `util/xss.ts`：白名单标签/属性过滤，禁 `script/iframe/on*/javascript:`；`CmsArticleService.saveWithLangs` 入库前过滤 `content`，`CmsOpenService` 输出前再过滤一次（双向）。`contentFormat=HTML` 才过滤，JSON 结构化正文按字段递归清洗。

### 5.8 模型动态字段（AC-4）
- `cms_model.fields` 每项 `{key,label,type,required,dict?,options?}`，`type ∈ text|textarea|number|select|radio|checkbox|date|datetime|image|images|editor`；文章编辑页按 `fields` 动态渲染，值存 `cms_article_lang.extra`（**按语言分别存**）。后端 `CmsModelService` 保存时校验 `key` 唯一、`label` 非空、`type` 合法；`CmsArticleService` 保存时按 required 校验 `extra` 必填项。

---

## 6. 前端组件与页面拆分

| 路由 / 页面 | 文件 | 主要组件 | 对接 |
|---|---|---|---|
| `/cms/site` | `views/site/index.vue` | `cl-crud`+`cl-upsert`（siteCode 编辑禁用、langs 多选 tags、SEO 折叠） | `service.cms.site.*` |
| `/cms/channel` | `views/channel/index.vue` | `cl-view-group`(树) + `cl-table(toTree)` + `lang-tabs` | `service.cms.channel.*` |
| `/cms/model` | `views/model/index.vue` | `field-designer` + 右栏实时预览 | `service.cms.model.*` |
| `/cms/article` | `views/article/index.vue` | `cl-crud`+`cl-table`（站点/栏目/状态/语言筛选、行操作） | `service.cms.article.*` |
| `/cms/article/edit` | `views/article/edit.vue` | `lang-tabs`+`editor-wang`+`cl-upload`+`seo-form`+`schedule-setting`+`distribute-dialog`+`version-drawer` | `article/detail`/`save` |
| `/cms/review` | `views/review/index.vue` | 待审列表 + 预览抽屉 + `status-tag` | `article/approve/reject` |
| `/cms/site-user` | `views/site-user/index.vue` | `cl-crud`+用户选择器 | `service.cms.site_user.*` |

共享组件（`components/`）：`site-switcher.vue`（固定顶部，写 `localStorage['cms:siteId']` + 请求头 `x-cms-site-id`，`mitt.emit('cms.site.change')`）、`status-tag.vue`（7 态唯一色映射，对齐 DESIGN §5.3）、`lang-tabs.vue`、`field-designer.vue`、`seo-form.vue`、`schedule-setting.vue`、`distribute-dialog.vue`、`version-drawer.vue`。

**状态管理**：`store/site.ts` 用 pinia `defineStore('cmsSite')` 存 `currentSiteId / sites / currentLang`，`store/index.ts` → `useStore()`，`index.ts` 导出 `useCms()`（`{...useStore()}`），对齐 dict 模块范式。

**请求头注入**：`config.ts` 的 `onLoad()` 里对共享 axios 实例（`import { request } from '/@/cool/service/request'`）注册请求拦截器：当 `req.url` 含 `/cms/` 时注入 `req.headers['x-cms-site-id'] = currentSiteId`。页面**不自拼 header**。

**页面注册**：views 写好后在「系统管理→菜单管理」注册 `viewPath`（如 `modules/cms/views/article/index.vue`），导出 `menu.json`（不手写）。

**eps 类型同步（关键约束）**：前端 `service.cms.*` 的类型来自 `build/cool/eps.d.ts`（`@cool-vue/vite-plugin` 从后端 `/admin/base/open/eps` 生成，`build/` 已 gitignore、**不提交**）。因此**前端 type-check 前必须先把后端跑起来并用 vite 插件重生成 eps.d.ts**（`pnpm dev` 或 `pnpm build` 触发 `eps.enable`）。这是新增模块的既有工作流，不属缺陷；QA 环境需后端可达。

---

## 7. 边界与异常清单

- 站点切换后所有下拉（栏目/语言）必须按新 `siteId` 重查，避免残留旧站数据（AC-13 界面防线）。
- 未审核内容（0/1/4/5）一律不进对外查询；`6 定时待下线` 在到点前仍可见。
- 多语言切 tab 不清空其它语言（保存走整份 `langs`，避免互相覆盖）。
- 定时时间仅允许未来；过去时间前端禁用 + 后端校验。
- 删除站点二次确认（影响栏目/文章）；站点 `code`、栏目 `code` 唯一冲突行内红字。
- `x-cms-site-id` 缺失且非超管 → 若仅一个授权站取其，否则 400；越权 → 403。
- Redis 不可用 → 对外接口降级直读 DB 且不报错。
- 富文本 `<script>/onerror/javascript:` 入库与输出均被清洗。
- 分发是「快照+站点级覆盖」，母版更新需手动重分发（文档化，不自动同步）。

---

## 8. 测试策略

1. **单测（jest，`NODE_ENV=unittest`）**：`CmsSiteService.siteWhere/resolveSiteContext`（超管 vs 授权 vs 越权，AC-14）；`CmsPublishService.publishDue/offlineDue` 幂等（重复调用无副作用，AC-12）；`pickLang` 缺译回退（AC-16）；`mergeSeo` 三级合并（AC-19）；`sanitizeHtml` XSS（反面目标 6）。
2. **接口冒烟（运行态）**：后台 CRUD 200；`/open/cms/*` 免 token 可分页、只返已发布；下线后 `article/info` 404/空；缓存命中后 `INCR` 读到新数据。
3. **质量门**：`cd cool-admin-midway && npm run lint`；`cd cool-admin-vue && pnpm lint`；`cd cool-admin-vue && pnpm type-check`（前置 eps 重生成）。
4. **构建**：后端 `npx tsc --noEmit -p tsconfig.json`；前端 `pnpm build` 通过。

---

## 9. 任务拆分（按文件边界，可并行；reads = 依赖顺序信号）

| # | 任务 | files（归属） | reads（依赖） | 验收要点 |
|---|---|---|---|---|
| T1 | 实体与模块骨架 | `entity/*.ts`(9)、`config.ts` | `src/modules/base/entity/base.ts` | 9 表自动建表、无外键、dict、唯一索引（AC-1） |
| T2 | 站点权限地基 | `service/site.ts`、`middleware/site.ts` | T1 entities、`base/middleware/authority.ts` | `siteWhere/applySitePermission/assertSiteAccess`、403（AC-14） |
| T3 | 栏目+模型 服务/控制器 | `service/channel.ts`、`service/model.ts`、`controller/admin/channel.ts`、`controller/admin/model.ts` | T1、T2 | 树+`_lang` upsert、fields 校验（AC-3/4） |
| T4 | 文章状态机+版本+分发 | `service/article.ts`、`controller/admin/article.ts` | T1、T2、T3 | 流转表、version 快照、distribute（AC-6~9/13） |
| T5 | 站点/授权 CRUD 控制器 | `controller/admin/site.ts`、`controller/admin/site_user.ts` | T1、T2 | 6 接口可用（AC-2） |
| T6 | 定时任务 | `schedule/publish.ts`、`service/publish.ts` | T1、T4 | 幂等到点发布/下线（AC-10/11/12） |
| T7 | 缓存+对外服务+open 控制器 | `service/cache.ts`、`service/seo.ts`、`service/open.ts`、`util/xss.ts`、`controller/open/{site,channel,article}.ts` | T1、T2、T4 | 版本号失效、降级、SEO 合并、XSS（AC-17/18/19） |
| T8 | 前端骨架+站点切换 | `config.ts`、`index.ts`、`store/*`、`hooks/useSite.ts`、`components/{site-switcher,status-tag,lang-tabs}.vue` | T1 | header 注入、`useCms`、状态 tag 映射 |
| T9 | 前端基础页 | `views/{site,model,site-user}/index.vue`、`components/{field-designer,seo-form}.vue` | T5、T8 | 站点/模型/授权页 + 字段设计器 |
| T10 | 前端内容页 | `views/channel/index.vue`、`views/article/index.vue`、`views/article/edit.vue`、`components/{schedule-setting,distribute-dialog,version-drawer}.vue` | T3、T4、T8 | 栏目树、文章编辑多语言 tab、定时/分发 |
| T11 | 前端审核台 | `views/review/index.vue` | T4、T8 | 通过/定时/驳回 |
| T12 | git 收尾 + `.gitignore` | 根 `.gitignore`、提交（含 `docs/teamflow/`） | 全部 | 分支 `cms-multisite`、补齐 `.gitignore`（build/node_modules/logs…）、提交树无噪声（PRD §9） |
| T13 | 交付自检（self-check） | —（只跑不改新逻辑；发现问题就地修） | T1~T12 | lint/type-check/构建 + 冒烟；**不写 QA-REPORT/ACCEPTANCE** |

> T12 将 PRD §9「工程约束」的 git 动作原样落地：留在 `cms-multisite` 分支（基线 `9670558`），完善根 `.gitignore`（`node_modules/、dist/、build/、.vite/、*.tsbuildinfo、.env*、logs/、*.log、coverage/、.idea/、.vscode/、.DS_Store、public/uploads/*` 等），提交包含 `docs/teamflow/`。

## 10. 验收核对（对 PRD 20 条 AC）

AC-1/2→T1/T5；AC-3/4/5→T3/T9/T10；AC-6~9→T4/T11；AC-10~12→T6；AC-13/14→T2/T4；AC-15/16→T3/T4/T10；AC-17/18/19→T7；AC-20→T8~T11 + 权限菜单；质量门→T13。
