# 验收报告 · CMS 多站点内容管理模块（r7 / 20261207-r7-cms-multisite）

- **验收人**：产品经理（验收负责人）
- **验收对象**：`cool-admin-midway/src/modules/cms/`（9 实体 + 8 服务 + 5 admin 控制器 + open 控制器 + 中间件 + 定时）、`cool-admin-vue/src/modules/cms/`（5 页 + 站点切换组件 + hook）、根 `.gitignore`。
- **基线**：PRD 20 条 P0 AC（AC-1~AC-20），基线依赖：无。
- **验收环境**：macOS / Node 24 / 沙箱 workspace-write；MySQL、Redis、浏览器不可用 → 依赖运行时的用例做结构核查并列入人工补测。

## 一、独立复验证据（本轮亲跑）

| 项 | 命令 | 结果 |
|---|---|---|
| 后端全量类型 | `cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json` | exit 0 |
| 前端类型 | `cd cool-admin-vue && pnpm type-check` | exit 0 |
| 后端 lint | `cd cool-admin-midway && npm run lint` | exit 0（仅 mwts 更新检查警告，无 lint 报错） |
| 后端 cms lint | `npx eslint src/modules/cms` | exit 0 |
| 前端 cms lint | `npx eslint src/modules/cms` | exit 0 |
| 纯逻辑断言 | `node .../scripts/check-cms-logic.mjs` | 37/37 |
| 接口一致性 | `node .../scripts/check-cms-interface.mjs` | 30/30 |
| 三级 SEO | `node .../scripts/check-cms-seo.mjs` | 7/7 |
| **对外站点隔离（BUG-001 复验）** | `node .../scripts/check-cms-open-isolation.mjs` | **exit 0（已含归属校验抛错）** |

**BUG-001（P1）已修复**：`service/open.ts` `articleDetail` 按 id 取文后新增站点归属校验（`article.siteId===site.id` 或 `cms_article_site(articleId,site.id,status=已发布)`），不满足抛「文章不存在或未发布」，与 `articleList` 的 `siteId OR EXISTS` 语义一致；隔离脚本由 QA 期 exit1 转为本轮 exit0。

## 二、逐条 AC 核对

| AC | 结论 | 依据 |
|---|---|---|
| AC-1 建表/无外键/唯一索引 | 通过 | 9 实体齐全；`grep @ManyToOne/@JoinColumn` 为空；`(articleId,lang)`、`(channelId,lang)`、`(articleId,siteId)`、`site.code` 唯一索引静态命中；tsc 0 err |
| AC-2 6 接口 + lint | 通过 | 控制器齐备；后端/前端 lint 0 problem |
| AC-3 栏目多级树 + 启停/显隐 | 通过 | channel 服务/控制器齐备；`(siteId,code)` 唯一索引命中 |
| AC-4 模型扩展字段 + 多语言 extra | 通过 | model 字段校验 + 文章编辑按语言存 extra（静态核对） |
| AC-5 富文本/封面/多图 | 通过 | 复用内置 editor-wang、upload，未新增重型依赖（依赖核查） |
| AC-6 审核发布闭环 | 结构通过·运行期望补测 | `TRANSITIONS` 状态机收口 `transition`；驳回回写 reviewRemark |
| AC-7 未审核不外泄 | 通过 | open 只查 `status=2 且 publishedAt<=now`（open.ts 静态） |
| AC-8 每次流转写 version 快照 | 通过 | transition 同事务写 cms_article_version（静态） |
| AC-9 下线/重发 | 通过 | 转 PUBLISHED 时 `publishedAt=now` 复位；下线态对外不可见 |
| AC-10 定时发布 ±1min | 结构通过·运行期望补测 | publish.ts `LessThanOrEqual(now)`+状态守卫 |
| AC-11 定时下线 | 结构通过·运行期望补测 | 同上 6→3 |
| AC-12 取消定时 + 幂等 | 通过 | 取消回退至对应态；条件 `update where status=... and scheduled<=now`+`res.affected` 多实例幂等 |
| AC-13 多站分发 + 站点不串 | **通过** | distribute 齐备；列表 `siteId OR EXISTS`；详情归属校验脚本 exit0 |
| AC-14 站点数据权限 403 | 通过 | `CmsSiteService` 单一来源，越权 `ctx.status=403`+抛错；channel/article/site_user 均调用 `assertSiteAccess/applySitePermission`，无自写过滤 |
| AC-15 多语言 tab 独立保存 | 通过 | `site.defaultLang/langs`；`(articleId,lang)` 唯一，逐语言独立写 |
| AC-16 缺译回退 | 通过 | `pickLang` 回退 defaultLang + `_fallback`（逻辑脚本含断言） |
| AC-17 对外只读 API | 通过 | `/open/cms/{site,channel,article}` 4 路由免 token（接口脚本 30/30） |
| AC-18 Redis 缓存 + 版本失效 + 降级 | 结构通过·运行期望补测 | `cms:ver:${siteId}` 版本号 INCR 失效；tryGet/trySet catch 降级直读 |
| AC-19 三级合并 SEO | 通过 | `mergeSeo` 纯函数 7/7（文章>栏目>站点，空值不覆盖） |
| AC-20 权限 + 质量门 | 部分·页面待补测 | type-check/lint 均 0 error；角色-菜单权限矩阵与 9000 页打开需人工补测 |

## 三、架构一致性核查（M3 质量门）

- **模块化骨架**：后端/前端各一对 `modules/cms`，与蓝图一致；config 挂 `CmsSiteMiddleware` 不污染全局，实体走 glob 自动加载。
- **蓝图防漂移 5 项**：权限判定单一来源 ✅、已发布可见条件单一 ✅、SEO 合并纯函数 ✅、前端请求头统一注入 ✅、**`_lang` upsert 抽 helper ❌ 未落地**。
- **OBS-003（架构返工）**：`service/channel.ts:28` 与 `service/article.ts:75` 的 `saveWithLangs` 各含一份 `_lang` upsert 循环，蓝图 duplications #5 明确要求「抽 CmsLangUpsertHelper 或约定统一签名」，实际无 helper、无统一签名约定。属「应抽未抽」的重复实现 → 触发有条件通过。
- **OBS-002（构建卫生）**：`cool-admin-vue/build/cool/eps.json` 仍被 git 跟踪且 cms 计数为 0（陈旧缓存），真机若直接读该 eps 将使 `service.cms` 为空 → 5 页白屏风险；`.gitignore` 虽加 `build/` 但已跟踪文件未 `git rm --cached`，需后端运行后重建 eps 或移出跟踪。
- **OBS-004/005（craft P3）**：栏目页缺 `el-empty` 空态；`contentFormat` 非 HTML 分支未 sanitize。均 P3 不阻断。

## 四、意见与遗留

**⏳ 有条件通过（返工项）**
1. **R1（OBS-003 架构）**：抽 `_lang` upsert 公共 helper（或书面统一签名约定），消除 channel/article 两份写库逻辑。
2. **R2（OBS-002 构建）**：重建/移出跟踪 `cool-admin-vue/build/cool/eps.json`，确保 cms 命名空间存在后再交付前端。
3. **R3（交付卫生）**：工作区 `cms` 前后端模块与 `docs/teamflow/` 仍为未提交（untracked），3 处修改（.gitignore/OOS 两文件）未提交，需落提交后方可合入。

**🧪 人工补测（环境限制，非交付缺陷）**：端到端主链；定时发布/下线 ±1min 与并发幂等；Redis 停用降级直读；5 页视觉与空态；9000 端口页面加载（eps 生效）。

**✅ 已确认修复**：BUG-001（P1 跨站详情读取）已修复且隔离脚本 exit 0；其余质量门与离线可验逻辑全绿。

验收结论：⚠️ 有条件通过
