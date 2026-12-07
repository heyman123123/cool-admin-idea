# CMS 多站点内容管理 · 交付 QA 报告（r7 / 20261207-r7-cms-multisite）

- **分支**：feat/pay-middle-platform（工作区 `.agents/worktrees/cms-multisite`）
- **交付范围**：新增后端 `cool-admin-midway/src/modules/cms/`（9 实体 + 8 服务 + 5 admin 控制器 + open 控制器 + 中间件 + 定时）、前端 `cool-admin-vue/src/modules/cms/`（5 页 + 站点切换组件 + hook）、根 `.gitignore` 完善。
- **测试环境**：macOS / Node 24.22 / 沙箱（workspace-write）。MySQL、Redis 未启动；浏览器因宿主沙箱限制（crashpad 需 PROCESS_ALL_ACCESS）不可用 → 运行时端到端与视觉列「人工补测清单」，非交付缺陷。
- **可执行验证的取舍**：本交付为全栈业务、主链路需 MySQL/Redis + 运行服务，不可直接拉起。按「不可直接运行」形态采用 fit 检查：`tsc --noEmit`（全量类型/接口解析）+ 编译纯函数做运行期断言 + 接口路由静态一致性核查 + 提交面卫生。纯存在性清单不作为放行依据。

## 一、用例与结果

| 编号 | 用例 | 命令 | 结果 |
|---|---|---|---|
| C1 | 后端全量类型/接口解析 | `cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json` | 通过 exit0 |
| C2 | 前端类型检查 | `cd cool-admin-vue && pnpm type-check` | 通过 exit0 |
| C3 | 后端质量门 lint | `cd cool-admin-midway && npm run lint` | 通过 exit0（仅有 mwts 更新检查警告，无 lint 报错） |
| C4 | 前端 CMS 模块 lint | `cd cool-admin-vue && npx eslint src/modules/cms` | 通过 exit0 |
| C5 | 纯逻辑运行期断言（XSS 白名单、多语言回退、流转表/契约） | `node logs/teamflow/tf-mxdbym5e-iifyfh/scripts/check-cms-logic.mjs` | 通过 37/37 |
| C6 | 前端 service.cms 调用 ↔ 后端路由接口一致性 | `node .../scripts/check-cms-interface.mjs` | 通过 30/30 |
| C7 | 三级 SEO 合并运行期断言（文章>栏目>站点，空值不覆盖） | `node .../scripts/check-cms-seo.mjs` | 通过 7/7 |
| C8 | 对外只读 API 站点隔离（B 站 siteCode 不得读到 A 站文章） | `node .../scripts/check-cms-open-isolation.mjs` | **失败 exit1 → BUG-001** |
| C9 | 提交面卫生（无依赖/构建产物/缓存/密钥入暂存） | `git status --porcelain` | 通过（仅 .gitignore + 2 处 OOS 修复 + cms/docs 新增，无噪声） |
| C10 | 定时发布/下线幂等（条件 update 状态守卫，多实例安全） | 静态审阅 `service/publish.ts` | 通过（`where id AND status=:status` + `res.affected`） |
| C11 | 审核发布状态机流转表（提交/通过/驳回/发布/下线/定时/取消） | 静态审阅 `service/article.ts` TRANSITIONS | 通过（0–6 七态收敛于 `transition`） |
| C12 | 富文本 XSS 入库+输出双向过滤 | C5 内运行期断言 + 静态审阅 open.ts | 通过（`sanitizeHtml` 于 save 与 open 输出均调用） |
| C13 | 端到端主链（建站→栏目→模型→文章→审核→发布→对外读取） | 需 MySQL/Redis + 后端 + 浏览器 | **阻塞（环境限制，见人工补测）** |

## 二、架构核查（M3 质量门）

- **模块化骨架**：后端 `modules/cms`、前端 `modules/cms` 一对模块，与 blueprint 一致；模块 config.ts 已注册 `CmsSiteMiddleware`；实体走 `**/modules/*/entity` glob 自动加载，控制器/@Provide 由 midway 扫描自动装配，无需中心注册。
- **权限唯一来源**：站点数据权限确实收口于 `CmsSiteService`（`resolveSiteContext/getAuthorizedSiteIds/siteWhere/applySitePermission/assertSiteAccess`）；channel/article/site_user 全部调用 `assertSiteAccess`/`applySitePermission`，未发现各 service 自写 `cms_site_user` 过滤 —— **blueprint 提示的「权限判定漂移」未发生（通过）**。
- **对外只读语义收口**：open 只返 `status=2 且 publishedAt<=now`，列表用 `a.siteId=:siteId OR EXISTS(cms_article_site)` 限定站点，SEO 三级合并、输出 sanitize —— 结构正确。**唯详情按 id 取文漏站点归属校验，见 BUG-001。**
- **偏差（可接受）**：blueprint 列的前端多文件（store/site.ts、article/edit.vue、review/index.vue、field-designer/seo-form 等组件）实际合并为 5 个视图 + 1 组件 + 1 hook；后端 open 三控制器合为 open.ts；cache/open 服务方法名与 blueprint 略异。均内部自洽（tsc 全绿），属实现粒度收敛，不阻断。
- **重复实现（P3）**：`channel.saveWithLangs` 与 `article.saveWithLangs` 各含一段 `_lang` 的 findOne→update/save upsert 循环（字段集不同），未按 blueprint 抽公共 helper。见 OBS-003。

## 三、缺陷表

| 编号 | 严重级 | 功能模块 | 复现步骤 | 期望行为 | 实际行为 | 关联验收项 | 检测命令 | 通过判据 |
|---|---|---|---|---|---|---|---|---|
| BUG-001 | P1 | 对外只读API/站点隔离 | 对已发布且**归属 A 站、未分发到 B 站**的文章 id，调用 `GET /open/cms/article/detail?siteCode=B&id=<A站文章id>`（open.ts:246 `articleEntity.findOne({where:{id,status}})` 未校验归属） | 应拒绝（抛「文章不存在或未发布」），B 站 siteCode 只能读到本站或已分发到本站的已发布文章 | 正常返回 A 站的已发布文章，跨站读取成立（违负向目标 #1「站点串数据」；articleList 已用 siteId OR EXISTS 限定，articleDetail 未限定，行为不一致） | AC-13 / AC-17 / 负向目标#1 | `node logs/teamflow/tf-mxdbym5e-iifyfh/scripts/check-cms-open-isolation.mjs` | exit 0（articleDetail 按 id 取文补上 `article.siteId===site.id 或 cms_article_site(articleId,site.id,status=已发布)` 归属校验后脚本通过） |
| OBS-002 | P3 | 前端构建 | 已跟踪的 `cool-admin-vue/build/cool/eps.json`、`eps.d.ts` 中 cms 命名空间计数为 0 | 构建期由运行中的后端重建 eps（含 cms）后 `service.cms.*` 注入 | 当前提交的 eps 为陈旧缓存（0 cms）；前端均以 `(service as any)` 访问，type-check 无法暴露；离线 build 将缺 cms → CMS 五页白屏风险 | AC-11（后台页面） | `grep -c cms cool-admin-vue/build/cool/eps.json` | 后端运行重建后 >0，且浏览器 5 页正常（见人工补测） |
| OBS-003 | P3 | 架构 | 通读 `service/channel.ts:saveWithLangs` 与 `service/article.ts:saveWithLangs` | `_lang` upsert 抽公共 helper（blueprint duplications 项） | 两处各写一份 upsert 循环（字段集不同），维护易漂移 | 架构（M3） | - | - |
| OBS-004 | P3 | 前端/Craft | 打开栏目树页 `views/channel.vue` | 空数据应有明确空态提示 | 仅 `v-loading`，无 `el-empty`（其余列表页已有空态）；属 craft 观察不阻断 | AC-11 | - | - |
| OBS-005 | P3 | 安全/Craft | 审阅 `open.ts` 输出分支 | 非 HTML 的 `contentFormat` 内容若前端按 HTML 渲染仍有过 XSS 面 | 仅 `contentFormat==='HTML'{或空}` 才 `sanitizeHtml`，其他格式原样输出 | 负向目标#5 | - | - |

## 四、人工补测清单（环境限制，非交付缺陷）

| 项 | 验收标准 | 方法/工具 |
|---|---|---|
| 端到端主链 | 建站→栏目树/模型→文章多语言保存→提交→审核通过/驳回→发布/下线→`/open` 只读读取正确 | 启 MySQL+Redis+后端 8001；后台「菜单管理」注册 `modules/cms/views/*.vue` viewPath 后手动过一遍 |
| eps 重建 + 前端加载 | 后端运行后 `pnpm dev/build` 重建 eps 含 cms；浏览器打开站点/栏目/模型/文章/站点用户 5 页无白屏、`service.cms` 生效 | Chrome 打开 `http://localhost:9000`，看控制台无 `Cannot read properties of undefined (reading 'site')` |
| 定时发布/下线 | 设未来 1 分钟定时，到点自动发布/下线；并发多实例仅生效一次 | 后台设 scheduledPublishAt；观察 `cms_article.status` 与日志 |
| Redis 降级 | 停 Redis 后 `/open/cms/*` 仍可读（直读 DB）不报错 | 停 redis 后 curl open 接口 |
| 视觉/交互（craft） | 5 页布局、加载/空态、弹窗、切站联动符合 DESIGN.md | Chrome 人工目检；对照 docs/teamflow/20261207-r7-cms-multisite/DESIGN.md |
| 跨站隔离复验 | BUG-001 修复后，用 A 站文章 id 调 B 站 siteCode 详情应 404 | curl `GET /open/cms/article/detail?siteCode=B&id=<A站文章id>` |

## 五、结论

**不可验收（需修复 1 个 P1）**。质量门（tsc/type-check/lint）与可离线验证的业务逻辑（XSS、多语言回退、三级 SEO、接口一致性 30/30、纯逻辑 37/37）全部通过，提交面无噪声；但对外只读 API 的文章详情按 id 取文**漏做站点归属校验**（BUG-001 P1），
违背 PRD 负向目标 #1「站点串数据」，与已正确限定的 articleList 行为不一致，构成跨站读取。修复 BUG-001（并顺带评估 OBS 项）后，本交付即可复验通过。端到端与视觉因沙箱无 MySQL/Redis/浏览器，列入人工补测。

> 复验命令：`node logs/teamflow/tf-mxdbym5e-iifyfh/scripts/check-cms-open-isolation.mjs`（需 exit 0）+ 回归 C1–C9 全绿。
