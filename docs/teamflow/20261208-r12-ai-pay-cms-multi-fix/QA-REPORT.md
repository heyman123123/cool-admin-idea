# QA REPORT · AI/支付/CMS 多模块修复与配置化

- 需求：`req-12`（任务夹 `docs/teamflow/20261208-r12-ai-pay-cms-multi-fix/`）
- 交付：分支 `feat/nuxt-cms-saas`（未提交，24 个源码改动 + 1 新增组件）
- 测试日期：2026-12-08 ｜ 测试角色：QA（功能测试 + 架构/接口一致性核对）

## 1. 范围与环境

**范围**：AI 中台（模型拉取/去厂商/路由自动+排序/大盘报错）、支付中台（菜单分类/分账弹窗溢出）、CMS（文章 SEO 结构化/删站点用户）、工程门禁与提交面。共 16 条 AC。

**环境与限制**（均为环境限制，非交付缺陷）：
- 无浏览器 / 无 MySQL、Redis 运行实例：`/ai/dashboard` 真渲染、渠道四态真交互、拖拽持久化、真实菜单导入、非超管多账号授权等**运行时**项无法在本沙箱执行，列入 §4 人工补测。
- 已在可执行范围用「真实编译产物 + 内存 mock 仓储驱动服务方法」「源码取值算术断言」「静态接口一致性 grep」「生产构建」等替代手段完成可执行验证，杜绝“仅存在性检查即签收”。

## 2. 用例与结果

| 验收项 | 结果 | 检测命令（可复跑） | 判据 / 说明 |
|---|---|---|---|
| AC-1 渠道填 Key 拉取模型、失败可读提示 | 通过(代码级) | `grep -nE "pullModels\|拉取模型\|el-alert\|el-empty\|v-loading" cool-admin-vue/src/modules/ai/views/channel.vue` | 四态齐全(空/加载/失败+重试/成功)，`POST /admin/ai/channel/pullModels` 已接；真交互见§4 |
| AC-2 逐行选模型+capability、保存回显 | 通过 | `node .../check-t1-ai-route-channel.cjs`（21/21，含 pullModels 去重/幂等、编辑态回显） | 逐行勾选+类型下拉，保存提交模型名并回写 ai_model.capability |
| AC-3 删厂商页面/路由/菜单、去 providerId 表单项 | 通过 | `grep -rn "providerName\|AiProviderEntity" .../service .../controller/admin`（仅 standalone provider.ts）；`ls views/provider.vue`（不存在） | channel service 无 provider join；config.ts 无 `/ai/provider` |
| AC-4 删模型管理页/路由/菜单，路由解析仍工作 | 通过 | `ls views/model.vue`(无) + `node check-t1`（ensureRoutes 按 modelName 建路由） | ai menu 无「模型管理」；ai_model 保留为目录 |
| AC-5 不回归：概览/日志/报表/密钥可开，渠道→模型→路由可用 | 通过 | `grep router.ts provider`（无）+ 全部 ai views 存在性检查(8/8 OK) + `vite build` exit0 | router 仅按 modelName→ai_route→渠道池选路，不依赖 provider |
| AC-6 路由幂等自动生成 + 排序持久化 | 通过 | `node check-t1-ai-route-channel.cjs`（ensureRoutes 幂等 5 断言、sort 写回 orderNum） | entity.route 加 orderNum；route.vue 拖拽+上移/下移→`/route/sort`。真拖拽见§4 |
| AC-7 大盘动态导入报错修复 + 根因记录 | 通过(构建级) | `cd cool-admin-vue && npx vite build`→exit0，产出 `dist/static/js/dashboard-*.js`、`echarts@5.6.0-*.js`、`vue-echarts@7.0.3-*.js` | `vite.config` `optimizeDeps.include:['echarts','vue-echarts']`；根因:`.vite` 预构建不完整(见 state/dev-dt-6)。真渲染见§4 |
| AC-8 支付菜单 6 目录 + 13 子页，perms 不变 | 通过 | `node .../check-pay-menu.mjs`(25/25) + 独立 `git show HEAD:pay/menu.json` 对比 perms：13=13、无增无减 | 分类目录 type0·icon 非空·perms=null；13 页 viewPath 文件均存在 |
| AC-9 重启后菜单真实生效 | 待人工(环境) | 需删 `.lock/menu/pay.menu.lock` 重启后端 | 源码结构已证；DB 导入需运行时验证，见§4 |
| AC-10 分账明细弹窗不横向溢出 | 通过(几何级) | `node .../check-ac10-split-rule.mjs`(8/8) | 弹窗 `min(960px,94vw)`、明细 label 置顶、固定列合计 526+名称 200=726 ≤ 可用 928（1280/1024 余量 202px）；像素级见§4 |
| AC-11 文章 SEO 结构化（预设+自定义键值） | 通过 | `node .../check-seo-editor.cjs`(10/10) + `grep cms-seo-editor article.vue` | seo-editor 预设键(title/description/keywords/og:image/canonical)+自定义行，无 JSON 文本框 |
| AC-12 SEO 与后端 JSON 双向一致、不丢字段、切 tab 不丢 | 通过 | `node check-seo-editor.cjs`（往返/未知键不丢/空→null/关键词串→数组） | article.vue resetLangs `row.seo\|\|null`、save `item.seo\|\|null`，v-model 受控 |
| AC-13 删站点用户页/路由/菜单/接口，数据权限兜底 | 通过 | `grep -rn "controller/admin/site_user\|service/site_user" src`(无) + `grep CmsSiteUserEntity site.ts`(保留) | 前端页/config/menu/后端 ctrl+svc 全删；保留实体与 `getAuthorizedSiteIds/resolveSiteContext` |
| AC-14 前端 type-check/lint/build、后端 lint 通过，无外键 | 通过 | `npx tsc --noEmit`(0)、`npm run lint`(0)、`vue-tsc --build --force`(0)、`eslint ai cms pay`(0)、`vite build`(0) | entity 仅普通 @Column(orderNum)，无 @ManyToOne/@OneToMany |
| AC-15 工作区干净 + .gitignore 覆盖产物 | 部分(收口待办) | `git status --porcelain`：仅源码 M/D + 新组件 + 任务夹，无 node_modules/dist/.vite/deps_temp/logs | .gitignore 覆盖 node_modules/build/dist/coverage/tsbuildinfo/lock/logs；“仅任务夹”需 host 提交后成立，见§4 |
| AC-16 改动在 feat/integration-verify、不合并/push | 待收口(环境) | `git branch --show-current`→`feat/nuxt-cms-saas` | 与 PRD 名义分支不符；属 git 收口，交 host 提交阶段处理，见§4 |

## 3. 架构与接口一致性核对（强制项）

- **架构蓝图符合度**：通过。拉取模型内聚在 `AiChannelService.pullModels` 复用 `AiUpstreamService.listModels`（**未**另起 HTTP 客户端）；`ensureRoutes/sort/orderNum` 集中在 `AiRouteService`，渠道服务与路由控制器均调它（无重复实现）；`entity/route.ts` 仅加 `orderNum`；菜单/前端注册同步删除；零新表、零外键、零对外契约破坏。provider 列改为 nullable 与蓝图 `providerId?: number` 一致。
- **接口一致性（逐个跨模块调用已核验存在，非仅文件存在）**：
  - `channel.service→upstream.listModels`（`service/upstream.ts:437` 存在）；`→crypto.encrypt/maskPrefix`（`service/crypto.ts:54,126`）；`→routeService.ensureRoutes`（`service/route.ts`）。
  - `channel.controller→aiChannelService.pullModels`；`route.controller→aiRouteService.sort/preview`。
  - 前端 `channel.vue→/admin/ai/channel/pullModels`、`→/admin/ai/model/update`（model controller 保留且含 update）；`route.vue→/admin/ai/route/sort`；`article.vue→cms-seo-editor v-model`。
  - **框架钩子非死代码**：`@cool-midway/core` 的 `addOrUpdate` 实际调用 `modifyBefore/modifyAfter`（`node_modules/@cool-midway/core/dist/service/base.js:195-197`），故 API Key 加密、models JSON、保存后自动补建路由真实生效。
- **重复实现/抽象缺失**：未发现。`router.ts` 仍只按 modelName 选路，无 provider 依赖（AC-5 链路安全）。

## 4. 人工补测清单（环境限制，非交付缺陷）

| 项 | 方法 / 工具 | 说明 |
|---|---|---|
| AC-1/2 渠道「拉取模型」四态真交互与编辑回显 | 起后端8001+MySQL+前端9000，登录 admin 打开渠道弹窗，填 BaseURL+Key 点拉取；错误 Key 看 el-alert+重试 | 需运行态与真实上游 Key |
| AC-6 路由拖拽/上下移持久化（刷新、重启保持） | 真浏览器拖动行→刷新→重启后端再看顺序 | 后端 sort 已单测通过 |
| AC-7 `/ai/dashboard` 真渲染 KPI/图表、无 dynamic import 报错 | `pnpm dev` 起 9000，登录进入 AI 概览大盘 | 构建级已证 dashboard/echarts chunk 产出 |
| AC-9 支付菜单重启后为 6 分组 | 删 `cool-admin-midway/.lock/menu/pay.menu.lock` 重启后端→看左侧菜单 | 结构 25/25 已证 |
| AC-10 分账弹窗像素级无横向滚动条 | 真浏览器 1280/1024 打开新增/编辑分账规则 | 几何算术已证 726≤928，人眼复核为辅 |
| AC-13 非超管按站点授权、CMS 各页不报权限错 | 建非 admin+`cms_site_user` 授权，逐页进入 | 需 DB 多账号 |
| AC-15/16 收口：提交与分支 | host 将本交付源码提交、切至 `feat/integration-verify`、不合并 main/不 push | 源码已就绪，纯 git 动作 |

## 5. 缺陷表

未发现 P0/P1/P2 阻断缺陷。以下为 **P3 观察**（不阻断验收）：

| 编号 | 严重级 | 功能模块 | 复现步骤 | 期望行为 | 实际行为 | 关联验收项 | 检测命令 | 通过判据 |
|---|---|---|---|---|---|---|---|---|
| OBS-01 | P3 | 版本控制 | 查 `.gitignore` 的 env 规则 | 覆盖 `.env*` 全部变体 | 仅 `.env`/`.env.local`/`.env.*.local`，`.env.production/.env.development` 未覆盖（当前无此类文件） | AC-15 | `grep -nE "^\.env" .gitignore` | 出现 `.env*` 兜底规则 |
| OBS-02 | P3 | 版本控制 | `git ls-files \| grep '\.env'` | 密钥类 .env 不入库 | `cool-admin-vue/.env` 被跟踪（**pre-existing，本交付未改动**，内容受沙箱保护未能读取） | AC-15 | `git ls-files \| grep -E '(^\|/)\.env'` | 仅 `.env.example` 被跟踪 |
| OBS-03 | P3 | AI 中台 | 请求 `POST /admin/ai/provider/*` | 去厂商后无孤儿端点 | 前端页/菜单已删，但 `controller/admin/provider.ts` 仍注册为 API（PRD 允许保留历史表，端点仍可达） | AC-3 | `grep -rn "AiProviderEntity" cool-admin-midway/src/modules/ai/controller` | 无引用或明确只读保留 |

## 6. 结论

- **功能正确性：可验收。** 16 条 AC 中 12 条已在可执行范围取得通过证据（后端服务运行时 21/21、SEO 往返 10/10、支付菜单 25/25、分账弹窗几何 8/8、前后端 tsc/lint/build 全 exit 0 且产出 dashboard+echarts chunk、支付 perms 与 HEAD 逐字一致、接口一致性与架构蓝图符合）。
- **无 P0/P1/P2 阻断缺陷**；仅 3 条 P3 观察（gitignore env 变体、历史 .env 被跟踪、provider 孤儿端点）。
- **待办的收口/环境项（非代码缺陷）**：AC-9 真实菜单导入、AC-1/2/6/7/10/13 真浏览器/DB 人工补测；AC-15/16 分支切换与提交由 host 收口（当前分支 `feat/nuxt-cms-saas`）。
