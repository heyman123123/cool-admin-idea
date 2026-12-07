# PRD · CMS 多站点内容管理模块

| 项 | 内容 |
|---|---|
| 文档版本 | v1.1 |
| 状态 | 已定稿（据评审确认更新，v1.1） |
| 目标系统 | cool-admin 8.x 全栈（`cool-admin-midway` + `cool-admin-vue`） |
| 涉及模块 | 后端新增 `cms` 模块；前端新增 `src/modules/cms` |
| 技术基线 | Midway.js / TypeORM 0.3.20 / MySQL；Vue3 + Element Plus + `@cool-vue/crud`；Redis 缓存 |
| 一句话目标 | 让运营**在一个后台里，为多个站点生产、审核、分发并发布（含多语言、定时）内容**，且各站内容/栏目/SEO/权限相互隔离 |

> 说明：本 PRD 所有实体字段、接口、路由、页面路径均按本仓 `AGENTS.md` / `.cursor/rules` 的 cool-admin 8.x 写法给出，可直接落到代码。

> **变更记录**
> - **v1.1（据评审确认）**：① D1 定稿——同一组织统一运营，不做 SaaS 多租户；② 定时发布/下线从「可选」升级为**本期必做**（新增 `scheduledPublishAt`/`scheduledOfflineAt` 与「定时待发布/定时待下线」中间态）；③ 审核为**一级审批**，删除多级/会签表述；④ 对外只读 API 增 **Redis 缓存层**（不做 appKey 限流）；⑤ 数据模型加**多语言**（`cms_site` 配语言列表 + `cms_channel_lang`/`cms_article_lang` 翻译表）；⑥ 明确**不引入 ES、不分库**，多语言内容存 MySQL + Redis 读缓存。
> - v1.0：初稿。

---

## 1. 背景与要解决的问题

### 1.1 用户问题（Opportunity）
当前后台只有系统/字典/文件空间等基础能力，**没有内容这一业务域**。随着业务要同时运营「主站 + 子站 / 多品牌站 / 活动站」，出现三类未被满足的问题：

- **重复劳动**：同一篇内容要在多个站点各录一遍，改一次要改多处。
- **口径不一**：各站栏目结构、SEO、上下线节奏不统一，运营靠人盯。
- **越权风险**：一个后台多个运营团队，A 站的人不该看到/改动 B 站内容。

### 1.2 证据 / 假设 / 偏好（显式分开）
- **证据**：当前代码库无任何内容管理实体（`modules/` 下无 article/channel 类模块）；框架已内置多租户能力（`BaseEntity.tenantId` + `TenantSubscriber`）与富文本编辑器插件（`editor-wang`、`editor-tinymce`）、上传插件（`upload`），具备实现基础。
- **已确认（原假设，v1.1 定稿）**：多站点由**同一个组织/同一后台账号体系**统一运营，**不做对外 SaaS 各自独立注册**。
- **偏好**：优先「一次编辑、多站分发」，而非每站独立建站。

### 1.3 为什么是「站点」而不是直接用框架多租户
框架多租户按**登录用户的 `tenantId`** 做全表强隔离，适合「不同客户公司彼此不可见」。但 CMS 的核心是**一个运营团队要跨多个站点统一管理**，站点 ≠ 租户。因此：

> **决策 D1（已定稿）**：站点（Site）作为 CMS 模块的一等实体，用 `siteId` 做内容归属与数据权限；**当前同一组织统一运营，不启用框架多租户**（`tenant.enable=false`）。框架 `tenantId` 仅作为「可选的上层强隔离」预留——若未来做成 SaaS，可让每个租户下再挂多个站点，两层叠加、不改业务代码。

---

## 2. 目标与成功指标

### 2.1 目标（Outcome，不是功能清单）
1. 一篇内容可在**一次编辑**后发布到 ≥2 个站点，减少重复录入。
2. 内容有**明确的审核-发布**闭环（一级审批），未审核内容绝不外泄。
3. 各站点内容、栏目、SEO、数据权限**隔离可验证**。
4. 内容支持**多语言**，站点可按语言对外发布并在缺译时回退默认语言。
5. 支持**定时发布与定时下线**，到点自动生效、可取消。
6. 对外站点可通过**只读 API（带 Redis 缓存）**拉取已发布内容。

### 2.2 成功指标（建议基线待埋点后校准）
| 指标 | 定义 | 目标（上线 1 个月） |
|---|---|---|
| 多站复用率 | 分发了 ≥2 站的文章 / 已发布文章 | ≥ 30% |
| 内容交付周期 | 从「提交审核」到「已发布」中位数 | ≤ 1 个工作日 |
| 越权事件 | 跨站点读写被拦截/投诉数 | 0 |
| 发布事故 | 未审核内容被对外曝光次数 | 0 |
| 定时准确率 | 定时发布/下线在计划时点 ±1 分钟内生效的比例 | ≥ 99% |
| 多语言覆盖 | 已发布文章中配置 ≥2 语言的比例 | ≥ 20%（按业务需要） |
| 编辑提效 | 单篇多站内容录入耗时 | 相比现状 −50%（现状待测） |

---

## 3. 范围

### 3.1 本期做（In Scope）
- 站点、栏目（树）、内容模型（字段自定义）、文章/内容的增删改查。
- 文章状态机 + **一级审核** + 发布/下线/驳回。
- **定时发布 + 定时下线**（计划时间到点自动生效，可取消）。
- 文章**多站点分发**（一站编辑、多站发布、站点级覆盖）。
- **多语言内容**（站点配置语言列表；栏目/文章的翻译内容按语言分别维护，默认语言回退）。
- 站点级数据权限（按用户授权站点）。
- 三级 SEO（站点 → 栏目 → 文章，逐级覆盖；按语言分别生效）。
- 对外只读 API（站点前台取已发布内容，带 **Redis 缓存**）。

### 3.2 本期不做（Out of Scope，且是明确决定）
| 不做 | 原因 | 什么条件下重议 |
|---|---|---|
| 前台建站/模板引擎渲染 | 本期只做内容中台 + 管理后台；渲染交给各站点自己的前端 | 站点前台需要统一托管时 |
| 可视化页面装修（拖拽搭建） | 复杂度高，与本模块核心（内容分发）解耦 | 有独立「页面搭建」需求单独立项 |
| 评论/会员/机器自动翻译 | 非核心链路；多语言内容由人工维护入库，不做机器翻译 | 单独立项（如需自动翻译再接入翻译服务） |
| 工作流引擎（多级/会签审批流） | **一级审核已满足业务**，无需多级审批 | 审批节点超过 1 级/需会签时 |
| 对外 SaaS 注册计费 | 见 D1：同一组织统一运营 | 商业化需求确认后 |
| 对外 API 的 appKey 限流/防盗刷 | 流量不大，暂不需要；仅做读缓存 | 流量上来或被刷时再评估 |
| ES 全文检索 / 分库分表 | 内容量级不大，MySQL 承载足够 | 内容量级大幅增长、搜索需求复杂化时 |

---

## 4. 角色与核心用户故事

| 角色 | 能做什么 | 关键约束 |
|---|---|---|
| 平台超管 `admin` | 全部站点全部操作 | 框架超管默认全权限 |
| 站点管理员 | 管理被授权站点的站点配置、栏目、内容、审核发布 | 只能看/改被授权 `siteId` 的数据 |
| 内容编辑 | 在授权站点建/改内容（含各语言）、提交审核 | **不能**发布/下线 |
| 内容审核员 | 审核通过、驳回、发布/定时、下线 | 不能改内容正文（可写审核意见） |
| 访客（对外 API） | 只读已发布内容 | 无 token，只能读 `status=已发布` 且 `publishedAt<=now`；支持 `lang` |

用户故事（示例）：
- 作为**内容编辑**，我想把一篇已发布的文章一键分发到「品牌子站」，并单独改子站的 SEO 标题，这样各站口径统一又保留差异。
- 作为**内容编辑**，我想在编辑页切到英文 tab 录入英文标题/正文，中文内容不被覆盖。
- 作为**审核员**，我想看到待审核列表并一键驳回并填写原因，避免未审内容上线。
- 作为**审核员**，我想把一篇活动稿设为「周五 9:00 自动发布、下周一 0:00 自动下线」，不用到点手动操作。
- 作为**站点管理员**，我只想看到我负责站点的数据，避免误操作其它站点。

---

## 5. 信息架构与数据模型

### 5.1 实体关系总览（无外键，靠 xxxId 逻辑关联 —— 符合 AGENTS.md）
```
cms_site 1 ──< cms_channel (siteId, parentId 自关联成树)
cms_channel 1 ──< cms_channel_lang (channelId + lang)   # 栏目多语言翻译
cms_site 1 ──< cms_model   (siteId 可空=全局共享)
cms_site 1 ──< cms_article (siteId 主归属)
cms_channel 1 ──< cms_article (channelId)
cms_model 1 ──< cms_article (modelId, 决定 extra 扩展字段结构)
cms_article 1 ──< cms_article_lang (articleId + lang)   # 文章多语言翻译
cms_article 1 ──< cms_article_site (多站分发)
cms_article 1 ──< cms_article_version (审核/发布快照，含各语言)
cms_site 1 ──< cms_site_user (站点-用户授权)
```

> 设计原则：**语言无关的结构/状态字段放主表，语言相关的文本字段放 `_lang` 翻译表**。主表只保留 `siteId/channelId/modelId/status/时间/封面/排序` 等；标题、摘要、正文、slug、SEO 等进 `_lang` 表，`(业务id + lang)` 唯一。

### 5.2 实体字段（TypeORM 8.x 写法，字段驼峰 + comment + dict）

> 表名规范 `模块_业务`；类名 `模块+表名+Entity`；全部继承 `../../base/entity/base` 的 `BaseEntity`（自带 `id/createTime/updateTime/tenantId`）；**不使用** `@ManyToOne/@OneToMany` 外键。

#### 5.2.1 站点 `cms_site`（`entity/site.ts` → `CmsSiteEntity`）
| 字段 | 类型 | 说明 |
|---|---|---|
| name | varchar(50) | 站点名称 |
| code | varchar(50) | 站点标识，**唯一**，对外 API 用 |
| domain | varchar(100) nullable | 绑定域名 |
| logo | varchar nullable | 站点 Logo |
| defaultLang | varchar(20) default 'zh-cn' | **默认语言**（缺译回退目标） |
| langs | json nullable | **启用语言列表**，如 `["zh-cn","en"]`；为空视为仅默认语言 |
| theme | varchar(50) nullable | 站点模板标识（前台用） |
| status | tinyint dict ['禁用','启用'] default 1 | 状态 |
| seo | json nullable | 站点默认 SEO `{title,keywords,description,robots}`；可含 `byLang` 按语言覆盖 |
| orderNum | int default 0 | 排序 |
| remark | varchar nullable | 备注 |

```ts
import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/** CMS-站点 */
@Entity('cms_site')
export class CmsSiteEntity extends BaseEntity {
  @Column({ comment: '站点名称', length: 50 })
  name: string;

  @Index({ unique: true })
  @Column({ comment: '站点标识', length: 50 })
  code: string;

  @Column({ comment: '绑定域名', length: 100, nullable: true })
  domain: string;

  @Column({ comment: 'Logo', nullable: true })
  logo: string;

  @Column({ comment: '默认语言', length: 20, default: 'zh-cn' })
  defaultLang: string;

  @Column({ comment: '启用语言列表', type: 'json', nullable: true })
  langs: string[];

  @Column({ comment: '站点模板', length: 50, nullable: true })
  theme: string;

  @Column({ comment: '状态', dict: ['禁用', '启用'], default: 1, type: 'tinyint' })
  status: number;

  @Column({ comment: 'SEO配置', type: 'json', nullable: true })
  seo: { title: string; keywords: string; description: string; robots: string; byLang?: Record<string, any> };

  @Column({ comment: '排序', default: 0 })
  orderNum: number;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
```

#### 5.2.2 栏目 `cms_channel`（`entity/channel.ts` → `CmsChannelEntity`，树形，**语言无关**）
> 栏目只存结构与状态；名称、访问路径、SEO 等语言相关字段放 `cms_channel_lang`。

| 字段 | 类型 | 说明 |
|---|---|---|
| siteId | int（索引） | 所属站点 |
| parentId | int default 0 | 父栏目，0=顶级 |
| code | varchar(50) | 栏目标识（站点内唯一） |
| type | tinyint dict ['列表','单页','外链'] default 0 | 栏目类型 |
| modelId | int nullable | 绑定的内容模型 |
| listTemplate | varchar(100) nullable | 列表模板 |
| detailTemplate | varchar(100) nullable | 详情模板 |
| linkUrl | varchar nullable | 外链地址 |
| isShow | tinyint dict ['隐藏','显示'] default 1 | 是否出现在导航 |
| status | tinyint dict ['禁用','启用'] default 1 | 状态 |
| orderNum | int default 0 | 排序 |
| remark | varchar nullable | 备注 |

```ts
@Entity('cms_channel')
export class CmsChannelEntity extends BaseEntity {
  @Index()
  @Column({ comment: '站点ID' })
  siteId: number;

  @Index()
  @Column({ comment: '父栏目ID', default: 0 })
  parentId: number;

  @Column({ comment: '栏目标识', length: 50 })
  code: string;

  @Column({ comment: '栏目类型', dict: ['列表', '单页', '外链'], default: 0, type: 'tinyint' })
  type: number;

  @Column({ comment: '内容模型ID', nullable: true })
  modelId: number;

  @Column({ comment: '列表模板', length: 100, nullable: true })
  listTemplate: string;

  @Column({ comment: '详情模板', length: 100, nullable: true })
  detailTemplate: string;

  @Column({ comment: '外链地址', nullable: true })
  linkUrl: string;

  @Column({ comment: '是否显示', dict: ['隐藏', '显示'], default: 1, type: 'tinyint' })
  isShow: number;

  @Column({ comment: '状态', dict: ['禁用', '启用'], default: 1, type: 'tinyint' })
  status: number;

  @Column({ comment: '排序', default: 0 })
  orderNum: number;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
```

#### 5.2.3 栏目多语言 `cms_channel_lang`（`entity/channel_lang.ts` → `CmsChannelLangEntity`）
> 每个栏目按站点 `langs` 各存一行；`(channelId, lang)` 唯一。

| 字段 | 类型 | 说明 |
|---|---|---|
| channelId | int（索引） | 栏目 ID |
| siteId | int（索引） | 所属站点（冗余，便于按站点批量查询/清缓存） |
| lang | varchar(20) | 语言，如 `zh-cn`/`en` |
| name | varchar(50) | 栏目名称（该语言） |
| path | varchar(100) nullable | 访问路径（该语言，可不同） |
| seo | json nullable | 栏目 SEO（该语言） |

```ts
@Entity('cms_channel_lang')
export class CmsChannelLangEntity extends BaseEntity {
  @Index()
  @Column({ comment: '栏目ID' })
  channelId: number;

  @Index()
  @Column({ comment: '站点ID' })
  siteId: number;

  @Column({ comment: '语言', length: 20, default: 'zh-cn' })
  lang: string;

  @Column({ comment: '栏目名称', length: 50 })
  name: string;

  @Column({ comment: '访问路径', length: 100, nullable: true })
  path: string;

  @Column({ comment: 'SEO配置', type: 'json', nullable: true })
  seo: { title: string; keywords: string; description: string };
}
```

#### 5.2.4 内容模型 `cms_model`（`entity/model.ts` → `CmsModelEntity`）
> 用「模型 + JSON 扩展字段」实现自定义内容结构，避免为每类内容建表。文章通过 `modelId` 决定 `extra` 的结构（`extra` 值按语言分别存在 `cms_article_lang.extra`）。

| 字段 | 类型 | 说明 |
|---|---|---|
| siteId | int nullable | 空=全局共享模型 |
| name | varchar(50) | 模型名称 |
| code | varchar(50)（索引） | 模型标识 |
| type | tinyint dict ['文章','图集','单页','产品'] default 0 | 模型类型 |
| fields | json nullable | 扩展字段定义数组，见下 |
| isSystem | tinyint dict ['否','是'] default 0 | 是否内置不可删 |
| status | tinyint dict ['禁用','启用'] default 1 | 状态 |
| remark | varchar nullable | 备注 |

`fields` 每项结构：
```json
{ "key": "price", "label": "价格", "type": "number", "required": false, "dict": null, "options": [] }
```
`type` 取值：`text | textarea | number | select | radio | checkbox | date | datetime | image | images | editor`。

```ts
@Entity('cms_model')
export class CmsModelEntity extends BaseEntity {
  @Index()
  @Column({ comment: '站点ID', nullable: true })
  siteId: number;

  @Column({ comment: '模型名称', length: 50 })
  name: string;

  @Index()
  @Column({ comment: '模型标识', length: 50 })
  code: string;

  @Column({ comment: '模型类型', dict: ['文章', '图集', '单页', '产品'], default: 0, type: 'tinyint' })
  type: number;

  @Column({ comment: '扩展字段定义', type: 'json', nullable: true })
  fields: Array<{ key: string; label: string; type: string; required: boolean; dict?: string; options?: any[] }>;

  @Column({ comment: '是否系统内置', dict: ['否', '是'], default: 0, type: 'tinyint' })
  isSystem: number;

  @Column({ comment: '状态', dict: ['禁用', '启用'], default: 1, type: 'tinyint' })
  status: number;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
```

#### 5.2.5 文章/内容 `cms_article`（`entity/article.ts` → `CmsArticleEntity`，**语言无关**）
> 文章主表只存归属、状态、时间、封面等；标题/摘要/正文/SEO/扩展值等语言相关字段放 `cms_article_lang`。

| 字段 | 类型 | 说明 |
|---|---|---|
| siteId | int（索引） | 主归属站点 |
| channelId | int（索引） | 栏目 |
| modelId | int nullable | 内容模型 |
| cover | varchar nullable | 封面图（站点级，语言无关） |
| author | varchar(50) nullable | 作者 |
| source | varchar(100) nullable | 来源 |
| sourceUrl | varchar nullable | 原文链接 |
| status | tinyint dict ['草稿','待审核','已发布','已下线','已驳回','定时待发布','定时待下线'] default 0（索引） | 状态，见第 6 节 |
| isTop | tinyint dict ['否','是'] default 0 | 置顶 |
| isRecommend | tinyint dict ['否','是'] default 0 | 推荐 |
| scheduledPublishAt | datetime nullable | **计划发布时间**（定时待发布到点自动发布） |
| publishedAt | datetime nullable | **实际发布时间**（发布动作执行时写入） |
| scheduledOfflineAt | datetime nullable | **计划下线时间**（定时待下线到点自动下线） |
| offlineAt | datetime nullable | **实际下线时间** |
| viewCount | int default 0 | 浏览量（对外接口累加，可选） |
| reviewRemark | varchar(255) nullable | 审核意见 |
| orderNum | int default 0 | 排序 |
| remark | varchar nullable | 备注 |

```ts
@Entity('cms_article')
export class CmsArticleEntity extends BaseEntity {
  @Index()
  @Column({ comment: '主站点ID' })
  siteId: number;

  @Index()
  @Column({ comment: '栏目ID' })
  channelId: number;

  @Column({ comment: '内容模型ID', nullable: true })
  modelId: number;

  @Column({ comment: '封面图', nullable: true })
  cover: string;

  @Column({ comment: '作者', length: 50, nullable: true })
  author: string;

  @Column({ comment: '来源', length: 100, nullable: true })
  source: string;

  @Column({ comment: '原文链接', nullable: true })
  sourceUrl: string;

  @Index()
  @Column({
    comment: '状态',
    dict: ['草稿', '待审核', '已发布', '已下线', '已驳回', '定时待发布', '定时待下线'],
    default: 0,
    type: 'tinyint',
  })
  status: number;

  @Column({ comment: '是否置顶', dict: ['否', '是'], default: 0, type: 'tinyint' })
  isTop: number;

  @Column({ comment: '是否推荐', dict: ['否', '是'], default: 0, type: 'tinyint' })
  isRecommend: number;

  @Column({ comment: '计划发布时间', type: 'datetime', nullable: true })
  scheduledPublishAt: Date;

  @Column({ comment: '实际发布时间', type: 'datetime', nullable: true })
  publishedAt: Date;

  @Column({ comment: '计划下线时间', type: 'datetime', nullable: true })
  scheduledOfflineAt: Date;

  @Column({ comment: '实际下线时间', type: 'datetime', nullable: true })
  offlineAt: Date;

  @Column({ comment: '浏览量', default: 0 })
  viewCount: number;

  @Column({ comment: '审核意见', length: 255, nullable: true })
  reviewRemark: string;

  @Column({ comment: '排序', default: 0 })
  orderNum: number;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
```

#### 5.2.6 文章多语言 `cms_article_lang`（`entity/article_lang.ts` → `CmsArticleLangEntity`）
> 每篇文章按站点 `langs` 各存一行；`(articleId, lang)` 唯一。语言相关的全部文本/SEO/扩展值都在这张表。

| 字段 | 类型 | 说明 |
|---|---|---|
| articleId | int（索引） | 文章 ID |
| siteId | int（索引） | 所属站点（冗余，便于批量查询/清缓存） |
| lang | varchar(20) | 语言，如 `zh-cn`/`en` |
| title | varchar(200) | 标题 |
| subtitle | varchar(200) nullable | 副标题 |
| slug | varchar(100) nullable | 访问别名（同站同语言唯一） |
| summary | text nullable | 摘要 |
| content | longtext nullable | 正文（HTML 或 JSON） |
| contentFormat | tinyint dict ['HTML','JSON'] default 0 | 正文格式 |
| extra | json nullable | 扩展字段值（按模型 fields，按语言分别存） |
| tags | json nullable | 标签数组 |
| seo | json nullable | 文章 SEO（该语言，覆盖栏目/站点） |

```ts
@Entity('cms_article_lang')
export class CmsArticleLangEntity extends BaseEntity {
  @Index()
  @Column({ comment: '文章ID' })
  articleId: number;

  @Index()
  @Column({ comment: '站点ID' })
  siteId: number;

  @Column({ comment: '语言', length: 20, default: 'zh-cn' })
  lang: string;

  @Column({ comment: '标题', length: 200 })
  title: string;

  @Column({ comment: '副标题', length: 200, nullable: true })
  subtitle: string;

  @Index()
  @Column({ comment: '访问别名', length: 100, nullable: true })
  slug: string;

  @Column({ comment: '摘要', type: 'text', nullable: true })
  summary: string;

  @Column({ comment: '正文内容', type: 'longtext', nullable: true })
  content: string;

  @Column({ comment: '内容格式', dict: ['HTML', 'JSON'], default: 0, type: 'tinyint' })
  contentFormat: number;

  @Column({ comment: '扩展字段值', type: 'json', nullable: true })
  extra: Record<string, any>;

  @Column({ comment: '标签', type: 'json', nullable: true })
  tags: string[];

  @Column({ comment: 'SEO配置', type: 'json', nullable: true })
  seo: { title: string; keywords: string; description: string; canonical: string; robots: string };
}
```

#### 5.2.7 多站分发 `cms_article_site`（`entity/article_site.ts` → `CmsArticleSiteEntity`）
> 承载「一篇母版文章 → 分发到多个站点」的关系；每站可独立栏目、SEO、状态、发布时间。翻译内容复用母版 `cms_article_lang`，目标站 `langs` 里缺失的语言按默认语言回退。

| 字段 | 类型 | 说明 |
|---|---|---|
| articleId | int（索引） | 母版文章 ID |
| siteId | int（索引） | 目标站点 |
| channelId | int | 目标站点下的栏目 |
| seo | json nullable | 站点级 SEO 覆盖（可按语言 `byLang`） |
| status | tinyint dict ['待发布','已发布','已下线'] default 0 | 分发状态 |
| publishedAt | datetime nullable | 该站发布时间 |

```ts
@Entity('cms_article_site')
export class CmsArticleSiteEntity extends BaseEntity {
  @Index()
  @Column({ comment: '文章ID' })
  articleId: number;

  @Index()
  @Column({ comment: '目标站点ID' })
  siteId: number;

  @Column({ comment: '目标栏目ID' })
  channelId: number;

  @Column({ comment: '站点级SEO覆盖', type: 'json', nullable: true })
  seo: { title: string; keywords: string; description: string; byLang?: Record<string, any> };

  @Column({ comment: '分发状态', dict: ['待发布', '已发布', '已下线'], default: 0, type: 'tinyint' })
  status: number;

  @Column({ comment: '发布时间', type: 'datetime', nullable: true })
  publishedAt: Date;
}
```

#### 5.2.8 审核/发布记录 `cms_article_version`（`entity/article_version.ts` → `CmsArticleVersionEntity`）
> 每次状态流转写一条；`snapshot` 存整篇快照（主表 + 各语言 `_lang` 行），便于审计与回滚。

| 字段 | 类型 | 说明 |
|---|---|---|
| articleId | int（索引） | 文章 ID |
| version | int default 1 | 版本号（自增） |
| snapshot | json nullable | 该版本内容快照（含各语言内容，可回滚/审计） |
| action | tinyint dict ['提交审核','审核通过','驳回','发布','下线','定时设置','取消定时'] default 0 | 动作 |
| operatorId | int | 操作人（`ctx.admin.userId`） |
| remark | varchar nullable | 备注/驳回原因 |

#### 5.2.9 站点授权 `cms_site_user`（`entity/site_user.ts` → `CmsSiteUserEntity`）
| 字段 | 类型 | 说明 |
|---|---|---|
| userId | int（索引） | 后台用户 ID |
| siteId | int（索引） | 被授权站点 ID |

> 站点级数据权限的落点：非超管用户只能访问 `cms_site_user` 里授权给自己的 `siteId`。

### 5.3 多语言设计说明
- **语言清单**：站点用 `defaultLang` + `langs` 定义支持的语言；`langs` 为空视为仅默认语言。文章/栏目编辑页按 `langs` 生成语言 tab。
- **存放规则**：语言无关字段（状态、栏目归属、封面、时间、排序）留主表；语言相关字段（标题/摘要/正文/slug/扩展值/SEO）进 `_lang` 表。
- **至少一行默认语言**：新建内容时必须写入 `defaultLang` 行（至少标题）；其余语言可后补、可缺。
- **唯一索引**（见 5.4）：`cms_channel_lang(channelId, lang)`、`cms_article_lang(articleId, lang)` 唯一；对外按 `(siteId, lang, slug)` 定位文章。
- **缺译回退规则**：读取某语言 `lang=L` 时，若该内容无 `L` 翻译行（或缺关键字段），回退 `site.defaultLang` 的翻译行；默认语言仍缺则该项视为未配置（列表跳过、详情 404）。
- **对外 API 的 `lang` 参数**：见 8.3、11.3；不传 `lang` 时用站点 `defaultLang`。

### 5.4 索引策略
- `cms_channel`：`(siteId, parentId)`、`(siteId, code)` 唯一。
- `cms_channel_lang`：`(channelId, lang)` 唯一、`(siteId, lang, path)`。
- `cms_article`：`(siteId, channelId, status)`、`(siteId, status, publishedAt)`、`(siteId, status, scheduledPublishAt)`。
- `cms_article_lang`：`(articleId, lang)` 唯一、`(siteId, lang, slug)`。
- `cms_article_site`：`(siteId, status)`、`(articleId, siteId)` 唯一。
- `cms_site.code` 唯一；`cms_site_user.userId`、`cms_site_user.siteId` 索引。

---

## 6. 文章状态机与发布流程

### 6.1 状态定义（`cms_article.status`）
| 值 | 状态 | 说明 | 对外可见 |
|---|---|---|---|
| 0 | 草稿 | 编辑中 | 否 |
| 1 | 待审核 | 已提交，待审核员处理 | 否 |
| 2 | 已发布 | 已上线 | 是（且 `publishedAt<=now`） |
| 3 | 已下线 | 已下线 | 否 |
| 4 | 已驳回 | 审核未通过，可编辑再提交 | 否 |
| 5 | **定时待发布** | 审核已通过、等待 `scheduledPublishAt` 到点 | 否 |
| 6 | **定时待下线** | 已发布、等待 `scheduledOfflineAt` 到点 | 是（`publishedAt<=now`，直到到点） |

### 6.2 状态流转（一级审核）
| 起始 | 触发 | 目标 | 副作用 |
|---|---|---|---|
| 草稿 0 / 已驳回 4 | 提交审核 `submit` | 待审核 1 | 写 version(action=提交审核)，清 `reviewRemark` |
| 待审核 1 | 审核通过且不带未来时间 `approve` | 已发布 2 | `publishedAt=now`，写 version(审核通过/发布) |
| 待审核 1 | 审核通过 + 设未来 `scheduledPublishAt` | 定时待发布 5 | `scheduledPublishAt` 落库，写 version(定时设置) |
| 待审核 1 | 驳回 `reject` | 已驳回 4 | 写 `reviewRemark`，version(驳回) |
| 定时待发布 5 | 到点（定时任务） | 已发布 2 | `publishedAt=now`、清 `scheduledPublishAt` |
| 定时待发布 5 | 取消定时 `cancelSchedule` | 待审核 1 | 清 `scheduledPublishAt`，version(取消定时) |
| 已发布 2 | 直接下线 `offline` | 已下线 3 | `offlineAt=now` |
| 已发布 2 | 设未来下线 `scheduledOfflineAt` | 定时待下线 6 | `scheduledOfflineAt` 落库，version(定时设置) |
| 定时待下线 6 | 到点（定时任务） | 已下线 3 | `offlineAt=now`、清 `scheduledOfflineAt` |
| 定时待下线 6 | 取消定时 `cancelSchedule` | 已发布 2 | 清 `scheduledOfflineAt`，version(取消定时) |
| 已下线 3 | 重新发布 `publish` | 已发布 2 | `publishedAt=now` |

> 说明：审核动作只有一个「审核通过」节点（一级审批），不再有多级/会签。

### 6.3 每次流转都写一条 `cms_article_version`
- `提交审核`：快照当前主表 + 各语言 `_lang`（正文/SEO/extra），`action=提交审核`。
- `审核通过` / `发布`：`action=审核通过`、`action=发布`，写 `publishedAt`（立即）或 `scheduledPublishAt`（定时）。
- `驳回`：`action=驳回`，`remark` 为驳回原因，回写 `cms_article.reviewRemark`。
- `下线`：`action=下线`，写 `offlineAt`。
- `定时设置` / `取消定时`：`action` 记录，便于审计谁在何时排/撤了定时。

### 6.4 定时发布 / 定时下线（本期必做）
- **字段**：`scheduledPublishAt`（计划发布）、`scheduledOfflineAt`（计划下线）；对应中间态 5/6。触发后清空计划字段、写实际时间字段。
- **实现**：`cms/schedule/publish.ts` 用 `@midwayjs/cron` 的 `@Job`（6 段 cron，含秒），每分钟扫描一次。
- **多实例注意**：`@midwayjs/cron` 在多实例下可能重复执行（见 `.cursor/rules/task.mdc` 警告）。生产多实例建议改用项目内置的分布式任务（`@cool-midway/task` + Redis）或保证 `update ... where status=? and scheduled...<=now` 的原子幂等（下方即幂等写法，重复执行无副作用）。

```ts
// cms/schedule/publish.ts
import { Job, IJob } from '@midwayjs/cron';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository, LessThanOrEqual } from 'typeorm';
import { CmsArticleEntity } from '../entity/article';

@Job('cmsPublishJob', { cronTime: '0 * * * * *', start: true }) // 每分钟第 0 秒执行
export class CmsPublishJob implements IJob {
  @InjectEntityModel(CmsArticleEntity)
  articleRepo: Repository<CmsArticleEntity>;

  async onTick() {
    const now = new Date();
    // 定时待发布(5) → 已发布(2)
    await this.articleRepo.update(
      { status: 5, scheduledPublishAt: LessThanOrEqual(now) },
      { status: 2, publishedAt: now, scheduledPublishAt: null },
    );
    // 定时待下线(6) → 已下线(3)
    await this.articleRepo.update(
      { status: 6, scheduledOfflineAt: LessThanOrEqual(now) },
      { status: 3, offlineAt: now, scheduledOfflineAt: null },
    );
    // 变更后需按受影响站点清对外读缓存（见 8.4）
  }
}
```

---

## 7. 站点隔离与数据权限

### 7.1 两层隔离
1. **行级归属**：所有内容表带 `siteId`；查询默认按站点过滤。
2. **用户授权**：非超管用户只能访问 `cms_site_user` 授权的站点集合。

### 7.2 当前站点解析
- 前端顶部「站点切换器」选站点后，在请求头带 `x-cms-site-id`（或用 `siteId` 请求参数）。
- 后端在 `cms` 模块加中间件 `middleware/site.ts`：解析并校验 `x-cms-site-id` 是否在用户授权集合内，挂到 `ctx.cmsSiteId`，非法直接 403。
- Service 基类统一封装 `applySitePermission(queryBuilder, ctx)`：
  - 超管：不加条件；
  - 普通用户：`andWhere('a.siteId IN (:...sites)', { sites: authorizedSiteIds })`。
- Controller 的 `pageQueryOp.where` / `listQueryOp.where` 调用上述封装；新增用 `insertParam: ctx => ({ siteId: ctx.cmsSiteId })`。

```ts
// controller/admin/article.ts 片段
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: CmsArticleEntity,
  service: CmsArticleService,
  insertParam: (ctx: any) => ({ siteId: ctx.cmsSiteId }),
  pageQueryOp: {
    keyWordLikeFields: ['b.title', 'b.summary'], // 关键字落到语言表
    fieldEq: ['channelId', 'status', 'isTop', 'isRecommend'],
    select: ['a.*', 'b.title', 'b.summary', 'c.name AS channelName'],
    join: [
      { entity: CmsArticleLangEntity, alias: 'b', condition: 'a.id = b.articleId AND b.lang = :lang', type: 'leftJoin' },
      { entity: CmsChannelLangEntity, alias: 'c', condition: 'a.channelId = c.channelId AND c.lang = :lang', type: 'leftJoin' },
    ],
    where: async (ctx: any) => CmsSiteService.siteWhere(ctx), // 注入站点数据权限
    addOrderBy: { isTop: 'DESC', publishedAt: 'DESC' },
  },
})
export class AdminCmsArticleController extends BaseController { ... }
```

### 7.3 为什么不直接用框架 `tenantId`（已定稿）
见决策 D1。当前**同一组织统一运营，保持 `tenant.enable=false`**。若未来做 SaaS：`config.default.ts` 开启 `cool.tenant.enable=true`、`urls:['/admin/cms/**','/open/cms/**']`，即可在站点之上再叠一层租户隔离，**不需要改业务代码**（框架 Subscriber 自动注入 `tenantId`）。

---

## 8. 接口设计

> 遵循自动路由：`/admin/<module>/<file>/<method>`；自定义动作用 `@Post('/xxx')` 单层驼峰路径。所有写接口按 `ctx.admin` 鉴权 + 站点校验。

### 8.1 后台 CRUD
- 站点/模型/授权 直接 CRUD；**栏目、文章的 `_lang` 翻译随主实体 upsert 一起提交**（入参带 `langs: { [lang]: {...} }`，Service 拆分写主表 + `_lang`），不单独开翻译页。
```
POST /admin/cms/site/add | delete | update | list | page      GET /admin/cms/site/info?id=
POST /admin/cms/channel/add | delete | update | list | page   GET /admin/cms/channel/info?id=
POST /admin/cms/model/add | delete | update | list | page     GET /admin/cms/model/info?id=
POST /admin/cms/article/add | delete | update | list | page   GET /admin/cms/article/info?id=
POST /admin/cms/siteUser/add | delete | update | list | page  GET /admin/cms/siteUser/info?id=
```
> 列表/分页接受 `lang` 参数（缺省用当前站点 `defaultLang`），按该语言 join `_lang` 表展示标题等。

### 8.2 文章自定义动作（`controller/admin/article.ts`）
| 方法 | 路径 | 入参 | 说明 |
|---|---|---|---|
| POST | `/admin/cms/article/submit` | `{ ids: number[] }` | 草稿/驳回 → 待审核 |
| POST | `/admin/cms/article/approve` | `{ id, scheduledPublishAt? }` | 审核通过；不带时间=立即发布，带未来时间=定时待发布 |
| POST | `/admin/cms/article/reject` | `{ id, reviewRemark }` | 驳回 |
| POST | `/admin/cms/article/publish` | `{ id }` | 已下线→重新发布（立即） |
| POST | `/admin/cms/article/offline` | `{ id }` | 立即下线 |
| POST | `/admin/cms/article/setSchedule` | `{ id, scheduledPublishAt?, scheduledOfflineAt? }` | 设置定时发布/下线（进入状态 5/6） |
| POST | `/admin/cms/article/cancelSchedule` | `{ id, type: 'publish' \| 'offline' }` | 取消定时，回到对应状态 |
| POST | `/admin/cms/article/distribute` | `{ id, sites: [{siteId, channelId, seo?}] }` | 分发到多站，写 `cms_article_site` |
| POST | `/admin/cms/article/unDistribute` | `{ id, siteId }` | 取消某站分发 |
| GET | `/admin/cms/article/preview` | `?id=&lang=` | 预览（含未发布，仅登录可见） |

### 8.3 对外只读 API（`controller/open/`，不走 token）
> 站点前台消费。**只返回 `status=已发布` 且 `publishedAt<=now`**；用 `siteCode` 而非内部 `siteId` 暴露。所有接口支持 `lang`，缺省用站点 `defaultLang`，缺译回退默认语言（见 5.3、11.3）。

| 方法 | 路径 | 入参 | 说明 |
|---|---|---|---|
| GET | `/open/cms/site/info` | `?code=&lang?` | 站点信息 + 默认 SEO（按语言） |
| POST | `/open/cms/channel/list` | `{ siteCode, lang?, parentId? }` | 栏目树（isShow=1、启用），名称按 lang 取、缺译回退 |
| POST | `/open/cms/article/page` | `{ siteCode, lang?, channelCode?, keyword?, page, size }` | 已发布文章分页（多语言按 lang 展示） |
| GET | `/open/cms/article/info` | `?siteCode=&lang?=&id=` 或 `?siteCode=&lang?=&slug=` | 文章详情（含合并后 SEO），自增 viewCount |

返回结构遵循框架 `{ code:1000, message, data }`。对外接口返回时把 `seo` 做「文章 > 栏目 > 站点」**合并后**再输出（见第 11 节）。

### 8.4 对外 API 的 Redis 缓存（本期必做）
> 读多写少，用缓存兜住对外查询；**不做 appKey 限流**。缓存组件用框架内置 `@midwayjs/cache-manager`（底层 `cache-manager-ioredis-yet`，已是依赖）。

- **注入方式**：
  ```ts
  import { InjectClient, Provide } from '@midwayjs/core';
  import { CachingFactory, MidwayCache } from '@midwayjs/cache-manager';

  @Provide()
  export class CmsOpenService {
    @InjectClient(CachingFactory, 'default')
    cache: MidwayCache;
  }
  ```
- **Cache Key 规则**（统一前缀 `cms:`，含 `siteCode + lang`，保证多站多语言互不污染）：
  | 数据 | Key |
  |---|---|
  | 站点信息 | `cms:{siteCode}:{lang}:site` |
  | 栏目树 | `cms:{siteCode}:{lang}:channel:{parentId\|root}` |
  | 文章列表 | `cms:{siteCode}:{lang}:article:list:{channelCode\|all}:{page}:{size}:{hash(keyword)}` |
  | 文章详情 | `cms:{siteCode}:{lang}:article:detail:{id\|slug}` |
- **TTL 建议**：站点/栏目 `600s`（10 分钟）、文章列表 `300s`（5 分钟）、文章详情 `300s`；`keyword` 搜索类可更短或不做缓存。集中放 `config` 便于调。
- **失效（清缓存）策略**：发布 / 下线 / 编辑 / 定时任务生效 / 分发变更时触发清缓存。为避免逐个 key 枚举，推荐**版本号方案**：每个「站点+语言」维护一个版本号 `cms:{siteCode}:{lang}:ver`，所有读 key 拼上该版本号；数据变更时 `INCR` 版本号，旧 key 自然失效（可再配合短 TTL 兜底清理）。
- **一致性与降级**：缓存 miss 回源 DB；Redis 不可用时降级直读 DB（catch 后不抛错），保证前台可用。

---

## 9. 前端页面与模块结构

### 9.1 前后端目录（模块化：一个业务域 = 后端一个 module + 前端一个 module）
```
cool-admin-midway/src/modules/cms/
  controller/admin/{site,channel,model,article,site_user}.ts
  controller/open/{site,channel,article}.ts
  entity/{site,channel,channel_lang,model,article,article_lang,article_site,article_version,site_user}.ts
  service/{site,channel,model,article,publish}.ts
  middleware/site.ts          # 解析 x-cms-site-id + 站点权限校验
  schedule/publish.ts         # 定时发布 / 定时下线（本期必做）
  config.ts                   # name:'CMS内容管理', description, order
  db.json                     # 字典/示例站点种子（可选）
  menu.json                   # 由后台菜单管理导出，不手写

cool-admin-vue/src/modules/cms/
  config.ts                   # 模块配置（加载字典等）
  index.ts                    # 导出 useCms()
  views/
    site/index.vue            # 站点管理（cl-crud，含语言列表配置）
    channel/index.vue         # 栏目管理（树 + 拖拽排序 + 多语言 tab）
    model/index.vue           # 内容模型（字段设计器）
    article/index.vue         # 文章列表（cl-crud + 站点/栏目/状态/语言筛选）
    article/edit.vue          # 文章编辑（语言 tab + 富文本 + 扩展字段 + SEO tab + 定时设置）
    review/index.vue          # 审核台（待审核列表 + 通过/定时/驳回）
    site-user/index.vue       # 站点授权
  components/
    site-switcher.vue         # 顶部站点切换器（写 x-cms-site-id）
    lang-tabs.vue             # 语言 tab（按 site.langs 生成，切换语言编辑）
    field-designer.vue        # 模型字段可视化配置
    seo-form.vue              # SEO 三段表单（按语言）
    schedule-setting.vue      # 定时发布/下线设置与取消
```

### 9.2 页面清单与要点
| 页面 | 路由/菜单 | 关键交互 | 主要组件 |
|---|---|---|---|
| 站点管理 | `/cms/site` | 增删改查、绑定域名、默认语言+语言列表、默认 SEO、启停 | `cl-crud` + `cl-upsert` |
| 栏目管理 | `/cms/channel` | 左侧站点/树、右侧编辑；多语言 tab 编辑名称/路径/SEO；拖拽改 `parentId/orderNum` | `cl-view-group` + `cl-table`(toTree) + `lang-tabs` |
| 内容模型 | `/cms/model` | 字段设计器：加字段、选类型、必填、字典 | 自定义 `field-designer.vue` |
| 文章列表 | `/cms/article` | 按站点/栏目/状态/语言筛选、批量提交审核/删除、显示定时状态 | `cl-crud` + `cl-table` |
| 文章编辑 | `/cms/article/edit` | 语言 tab 分别录入标题/正文/扩展字段/SEO；封面；保存草稿/提交审核；定时设置 | `editor-wang` + `cl-upload` + `lang-tabs` + `schedule-setting` |
| 审核台 | `/cms/review` | 待审核列表、预览、通过（立即/定时）、驳回（填原因） | `cl-crud` + 预览抽屉 |
| 站点授权 | `/cms/site-user` | 给用户分配可访问站点 | `cl-crud` + 用户选择器 |

### 9.3 复用已有能力
- **富文本**：直接复用内置 `src/plugins/editor-wang`（或 `editor-tinymce`），不放新依赖。
- **图片**：复用 `upload` 插件与 `cl-upload` / `cl-upload-space`（已有，见 dict 页示例）。
- **CRUD**：统一 `@cool-vue/crud` 的 `useCrud/useTable/useUpsert`，风格对齐 `dict/views/list.vue`。
- **菜单/路由**：页面写好后在「系统管理 → 菜单管理」注册 `viewPath`（如 `modules/cms/views/article/index.vue`），导出 `menu.json`。

---

## 10. 权限与角色

### 10.1 菜单/按钮级权限（框架 `perms`，写入 menu.json）
命名规范 `cms:<实体>:<动作>`：
```
cms:site:add / update / delete / page / list / info
cms:channel:add / update / delete / ...
cms:model:add / update / delete / ...
cms:article:add / update / delete / page / list / info / submit / approve / reject / publish / offline / setSchedule / cancelSchedule / distribute
cms:siteUser:add / update / delete / page / list / info
```

### 10.2 角色 × 权限矩阵
| 能力 | 超管 | 站点管理员 | 内容编辑 | 审核员 |
|---|:--:|:--:|:--:|:--:|
| 站点/栏目/模型维护 | ✅ | ✅（本授权站） | ❌ | ❌ |
| 文章新增/编辑（含各语言） | ✅ | ✅ | ✅ | ❌ |
| 提交审核 | ✅ | ✅ | ✅ | ❌ |
| 审核通过/驳回（一级审批） | ✅ | ✅ | ❌ | ✅ |
| 发布/下线/定时设置 | ✅ | ✅ | ❌ | ✅ |
| 多站分发 | ✅ | ✅ | ❌ | ✅ |
| 站点授权 | ✅ | ❌ | ❌ | ❌ |
| 跨站数据可见 | ✅ | 仅授权站 | 仅授权站 | 仅授权站 |

### 10.3 数据权限
- 角色/菜单控制**功能**权限；站点可见范围由 `cms_site_user` + 中间件控制**数据**权限（超管除外）。

---

## 11. SEO 设计

### 11.1 三级继承（逐级覆盖，按语言分别生效）
```
同一 lang 下优先级：文章(cms_article_lang.seo) > 栏目(cms_channel_lang.seo) > 站点(site.seo.byLang[lang] || site.seo)
字段：title / keywords / description / canonical / robots
缺译回退：若当前 lang 无对应 seo，回退 site.defaultLang 的对应层级，再回退站点默认 seo
```
对外 API 返回合并结果，例如：
```ts
function mergeSeo(articleLang, channelLang, site, defaultLang) {
  const pick = (o?: any) => (o && Object.keys(o).length ? o : undefined);
  const artSeo = pick(articleLang?.seo) || pick(articleLang?.seo_default);
  const chSeo = pick(channelLang?.seo);
  const siteSeo = pick(site.seo?.byLang?.[site.lang]) || pick(site.seo);
  return {
    title: artSeo?.title || articleLang?.title || chSeo?.title || siteSeo?.title,
    keywords: artSeo?.keywords || chSeo?.keywords || siteSeo?.keywords,
    description: artSeo?.description || articleLang?.summary || chSeo?.description || siteSeo?.description,
    canonical: artSeo?.canonical || '',
    robots: artSeo?.robots || siteSeo?.robots || 'index,follow',
  };
}
```

### 11.2 多语言 SEO 要点
- 每个语言版本的 `title/keywords/description` 独立维护（存 `cms_article_lang.seo` / `cms_channel_lang.seo`）。
- 输出 `<link rel="alternate" hreflang="...">` 需要的内容：对外接口 `article/info` 可返回同文章的可用语言列表 `{ lang, url }`（由 `cms_article_lang` 现有语言行 + `slug` 生成），供前台渲染 hreflang。
- `canonical` 按语言自身的 slug 生成，不跨语言混指。

### 11.3 对外 SEO 与 `lang`
- 不传 `lang`：用 `site.defaultLang`；缺失该语言内容时回退默认语言。
- 传 `lang`：优先该语言；缺译回退默认语言，并在响应里可带 `_fallback: true` 提示前台。

### 11.4 站点级 SEO 资产（可选增强）
- `/open/cms/site/sitemap?code=&lang?` 生成 `sitemap.xml`（已发布文章 URL，按语言）。
- `/open/cms/site/robots?code=` 按 `site.seo.robots` 输出 `robots.txt`。

---

## 12. 非功能需求

| 维度 | 要求 |
|---|---|
| 性能 | 对外文章分页 P95 < 300ms（数据 10 万级），读接口命中 Redis 缓存；后台列表必须命中 `(siteId,status,publishedAt)` / `(siteId,status,scheduledPublishAt)` 索引 |
| 缓存 | 对外只读 API 走 Redis 缓存（key 见 8.4），写/发布/下线/定时生效时按「站点+语言版本号」失效 |
| 数据隔离 | 跨站点读写必须被拦截；对外 API 只能读已发布 |
| 多语言 | 内容存 MySQL（`_lang` 表）；**不引入 ES、不分库分表**，量级增长再评估 |
| 软删除 | 走框架 `cool.crud.softDelete=true`；删除进回收站（已内置 `recycle` 模块） |
| 审计 | 状态流转全部落 `cms_article_version`；后台操作另记框架操作日志 |
| 安全 | 富文本入库前做 XSS 过滤；对外接口参数化查询防注入（用 `setSql`/参数绑定） |
| 兼容 | 支持 MySQL 5.7+/8.0；PostgreSQL/SQLite 的 `json`/`longtext` 字段按数据库适配 |
| 可维护 | 一个业务域一个 module；不跨模块乱引用；实体无外键 |
| 国际化 | 后台界面文案走前端 `locales`；内容国际化走 `_lang` 表（两者独立） |

---

## 13. 迭代计划与里程碑（建议）

| 里程碑 | 范围 | 产出 |
|---|---|---|
| **M1 骨架（1 周）** | 主表实体（site/channel/channel_lang/model/article/article_lang/…）+ 通用 CRUD + `config.ts` + 基础菜单 + 站点切换器 | CRUD 接口与页面跑通，`npm run lint` / `pnpm type-check` 通过 |
| **M2 内容与栏目 + 多语言（1.5 周）** | 栏目树、内容模型字段设计器、文章编辑（语言 tab + 富文本 + 扩展字段 + SEO）、`_lang` 读写与缺译回退 | 可录入多语言图文内容 |
| **M3 发布闭环 + 定时（1 周）** | 一级审核状态机、发布/下线、version 快照、**定时发布/定时下线（`@Job`）** | /admin 流程闭环，定时到点自动生效 |
| **M4 多站分发 + 权限（1 周）** | `cms_article_site` 分发、`cms_site_user` 站点授权、中间件 | 一站编辑多站发布 + 数据隔离可验证 |
| **M5 对外 API + 缓存 + SEO（1 周）** | `/open` 只读接口、**Redis 缓存层**、按语言三级 SEO 合并、sitemap/robots（可选） | 站点前台可对接，缓存可失效 |
| **M6 联调验收（3 天）** | 全链路回归、埋点、验收清单 | 达验收标准，可上线 |

> 原则：一次只推进一个模块，每完成一屏用真实数据联调；先跑通主线（站点→栏目→文章→审核发布）再补定时/多语言/缓存增强。

---

## 14. 验收标准（可勾选）

### 14.1 数据模型 & 后端
- [ ] `cms_site/channel/channel_lang/model/article/article_lang/article_site/article_version/site_user` 首次启动自动建表，无建表报错。
- [ ] 全部实体继承 `BaseEntity`、字段驼峰带 `comment`、可选项用 `dict`、**无任何外键**。
- [ ] `cms_channel_lang(channelId,lang)`、`cms_article_lang(articleId,lang)` 唯一索引生效。
- [ ] 每个实体 6 个通用接口在 Swagger/前端可用；多表 `page` 已配 `select`，无重复字段报错。
- [ ] `npm run lint` 通过。

### 14.2 发布流程（一级审核）
- [ ] 草稿→提交审核→（通过）已发布 / （驳回）已驳回 全链路可走通。
- [ ] 未审核（草稿/待审核/驳回）内容在对外 API **查不到**。
- [ ] 每次状态流转在 `cms_article_version` 留痕（含操作人、动作、时间）。
- [ ] 已发布可下线，下线后对外 API 不可见；可重新发布。

### 14.3 定时发布 / 定时下线
- [ ] 审核通过时设未来 `scheduledPublishAt` → 进入「定时待发布」，到点（±1 分钟）自动转「已发布」且对外可见。
- [ ] 已发布设未来 `scheduledOfflineAt` → 进入「定时待下线」，到点自动转「已下线」且对外不可见。
- [ ] 「取消定时」能回到对应状态（定时待发布→待审核 / 定时待下线→已发布）。
- [ ] 定时任务重复执行不产生副作用（幂等）。

### 14.4 多站点
- [ ] 一篇文章可通过 `distribute` 分发到 ≥2 个站点，各自独立栏目/SEO/状态。
- [ ] 站点 A 的栏目/内容在站点 B 的列表与下拉中**不出现**。
- [ ] 非超管用户只能看到 `cms_site_user` 授权站点数据；越权请求返回 403。

### 14.5 多语言
- [ ] 站点可配置 `defaultLang` + `langs`；栏目/文章编辑页按语言生成 tab。
- [ ] 同一文章的多个语言版本分别保存、互不覆盖；切换语言读取对应内容。
- [ ] 缺译时对外 API 回退默认语言（`defaultLang`）。
- [ ] 对外接口带 `lang` 参数可按语言返回内容与 SEO。

### 14.6 内容与栏目
- [ ] 栏目支持多级树、排序、启停、显示/隐藏。
- [ ] 内容模型可自定义扩展字段，文章编辑页按模型动态渲染并正确存取 `extra`（按语言）。
- [ ] 富文本、封面图、多图上传可用。

### 14.7 SEO 与对外
- [ ] 文章详情对外接口返回「文章>栏目>站点」合并后的 SEO（按语言）。
- [ ] 对外 API 只读、无需 token、分页正常。
- [ ] 对外接口命中 Redis 缓存；发布/下线/编辑后缓存按「站点+语言」失效，随后读到新数据。
- [ ] 前端 `pnpm type-check` / `pnpm lint` 通过，页面在 9000 端口打开正常。

### 14.8 权限
- [ ] 角色-菜单权限生效（编辑看不到发布按钮；审核员看不到正文编辑入口）。
- [ ] `admin` 超管拥有全部站点全部权限。

---

## 15. 风险与开放问题

### 15.1 风险
| 风险 | 影响 | 缓解 |
|---|---|---|
| 站点隔离仅靠应用层过滤，漏写 `where` 会串数据 | 高 | 统一 `applySitePermission` 封装 + 单测覆盖每个 list/page |
| 富文本 XSS | 高 | 入库/输出双向过滤（白名单标签） |
| 缓存与 DB 不一致（发布后仍读旧缓存） | 中 | 版本号失效 + 短 TTL 兜底；写操作同步 `INCR` 版本号 |
| 多语言缺译导致前台空白/错乱 | 中 | 强制默认语言行必填 + 统一回退函数 + 对外返回 `_fallback` 标识 |
| `extra` JSON 字段无法索引，复杂筛选受限 | 中 | 高频筛选字段提升为实体列；必要时生成虚拟列 |
| 多站分发后母版与子站内容漂移 | 中 | 明确「分发是快照 + 站点级覆盖」，母版更新需手动重新分发 |
| 定时任务多实例重复执行 | 中 | 幂等 update（`where status=? and scheduled...<=now`）；多实例用分布式任务 |

### 15.2 已确认决策（定稿，v1.1）
| # | 问题 | 结论 |
|---|---|---|
| 1 | 多站点是否同一组织统一运营？ | **是，同一组织统一运营**；不做 SaaS 多租户，`tenant.enable=false`。D1 定稿 |
| 2 | 是否需要定时发布与定时下线？ | **需要，本期必做**：加 `scheduledPublishAt`/`scheduledOfflineAt` + 状态 5/6 + `@Job` 定时扫描 |
| 3 | 审核是否只需一级？ | **是，一级审核够用**；状态机草稿→待审核→已发布/已下线/已驳回，不做多级/会签 |
| 4 | 对外 API 是否要 appKey 限流？ | **不做限流**，但对外只读 API 结果放 **Redis 缓存**（见 8.4） |
| 5 | 内容是否需要多语言版本？ | **需要（核心）**：站点配语言列表，`cms_channel_lang`/`cms_article_lang` 存翻译，默认语言回退（见 5.2/5.3/11） |
| 6 | 量级是否需 ES/分库？ | **不引入 ES、不分库**；多语言内容存 MySQL + Redis 读缓存 |

### 15.3 待观察 / 后续（非本期）
- 站点/内容量级显著增长时的搜索与存储扩展（再评估 ES、分库）。
- 如出现被刷流量，再评估对外 API 的 appKey/限流。
- 如有机器翻译需求，再接入翻译服务（本期人工维护多语言）。

---

## 16. 附录：字典与菜单种子

### 16.1 建议字典（也可直接用 `@Column({ dict: [...] })` 内联，推荐内联以简化）
| 字典 key | 值 |
|---|---|
| `cmsSiteStatus` | 禁用 / 启用 |
| `cmsLang` | zh-cn / en / zh-tw / ja / ko …（按站点配置） |
| `cmsChannelType` | 列表 / 单页 / 外链 |
| `cmsModelType` | 文章 / 图集 / 单页 / 产品 |
| `cmsArticleStatus` | 草稿 / 待审核 / 已发布 / 已下线 / 已驳回 / 定时待发布 / 定时待下线 |
| `cmsPublishAction` | 提交审核 / 审核通过 / 驳回 / 发布 / 下线 / 定时设置 / 取消定时 |
| `cmsDistributeStatus` | 待发布 / 已发布 / 已下线 |

### 16.2 菜单结构（后台「菜单管理」配置后导出 menu.json）
```
CMS内容管理 (type 0, icon-content)
├─ 站点管理   /cms/site        modules/cms/views/site/index.vue      perms cms:site:*
├─ 栏目管理   /cms/channel     modules/cms/views/channel/index.vue   perms cms:channel:*
├─ 内容模型   /cms/model       modules/cms/views/model/index.vue     perms cms:model:*
├─ 内容管理   /cms/article     modules/cms/views/article/index.vue   perms cms:article:*
├─ 审核发布   /cms/review      modules/cms/views/review/index.vue    perms cms:article:approve/setSchedule/publish/reject
└─ 站点授权   /cms/site-user   modules/cms/views/site-user/index.vue perms cms:siteUser:*
```
每个菜单下挂「新增/删除/修改/查询」按钮权限，`type=2`，`perms` 按 10.1 命名。

---

**文档结束。** 落地顺序建议：先按第 5 节建实体（含 `_lang` 表）→ 第 8 节建 Controller → 后台「菜单管理 → 快速创建」生成前端 → 按第 9 节精修页面（语言 tab / 定时设置）→ 第 6/7 节补发布闭环、定时与站点权限 → 第 8.3/8.4 节补对外 API 与 Redis 缓存。
