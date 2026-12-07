# TECHNICAL · AI / 支付 / CMS 多项修复

基线依赖：无（本需求为多模块缺陷修复，不新增产品能力）
任务夹：docs/teamflow/20261208-r12-ai-pay-cms-multi-fix/
上游 PRD：./PRD.md ｜ 设计：./DESIGN.md

> 交付物只看本文件即可落地。技术栈沿用项目现有：后端 cool-admin-midway（Midway + TypeORM）、前端 cool-admin-vue（Vue3 + Element Plus + @cool-vue/crud + Vite）。全中文注释。

---

## 0. 分支与工程约束核对

- 现状：`git branch --show-current` = `feat/nuxt-cms-saas`；`feat/integration-verify` 分支已存在（本地 + origin）。
- PRD 工程约束要求「全在 `feat/integration-verify` 实施、不合并 main、不 push」。**开发前第一步切到/新建承载分支**（见任务 T0），避免在错误的 nuxt 分支上改 AI/支付/CMS。
- `.gitignore` 现状已覆盖 `node_modules/`、`**/.lock/`、`logs/`、`dist/`；`node_modules/.vite` 已被 `node_modules/` 覆盖，无需新增规则，仅需在自检里确认 `.vite` 不出现于 `git status`。
- 所有改动**不新增后端表、不改已有表结构语义**（仅 `ai_route` 加一列 `orderNum`），`cms_site_user` 表与权限解析保留。

---

## 1. 现状核实（先查代码再落方案，非臆测）

| 需求点 | 代码定位 | 现状事实 |
|---|---|---|
| AI 渠道「所属厂商 + 支持模型多选」 | `cool-admin-vue/src/modules/ai/views/channel.vue`（useUpsert `dialogWidth:720/labelWidth:110`，items 含 `providerId`、`models` 多选 api=`modelOptions`） | 要替换为「拉取模型」面板，删 `providerId` 表单项 |
| AI 厂商/模型管理页 | 前端 `views/provider.vue`、`views/model.vue`；`ai/config.ts` 注册 `/ai/provider`、`/ai/model`；后端菜单 `modules/ai/menu.json` 含「厂商管理」「模型管理」整棵子树（L63、L209 起） | 三处（页面+路由+菜单）同时移除，否则留 404 残入口 |
| 拉取模型能力 | 后端 `modules/ai/service/upstream.ts` 已有 `listModels(channel)`＝`GET {baseUrl}/models`+Bearer | 复用该方法，新增控制器入口即可，无需另写 HTTP |
| AI 路由手工新增/无排序 | `views/route.vue` 带 `cl-add-btn`；`entity/route.ts` 无顺序字段；`service/route.ts` 仅 preview | 去新增、加 `orderNum`、自动补建、拖拽排序 |
| AI 大盘动态导入报错 | `views/dashboard.vue` 用 `vue-echarts`+`echarts` core；`vite.config.ts` **无** `optimizeDeps`；`node_modules/.vite` 依赖预构建不完整 | 根因按「Vite 预构建缓存损坏」处理：清 `.vite` + `optimizeDeps.include` |
| 支付菜单扁平 13 项 | 后端 `modules/pay/menu.json`：一级目录下直接挂 13 个 type1 页面 | 改为 6 个分类目录 + 13 子菜单，perms 不变 |
| 分账弹窗溢出 | `views/split-rule/index.vue` 固定 `width:860px` + `label-width:90px`；`components/split-rule-editor.vue` 列宽合计 140+160+120+190+110+80≈800px | 空间不足必溢出，需响应式宽度+置顶 label+弹性列 |
| 文章 SEO 是 JSON textarea | `views/article.vue` L99-104 `el-input type="textarea"` 绑 `langs[l].seo`（字符串），`save()` 里 `JSON.parse` | 改结构化行编辑器，直接提交对象 |
| 文章 SEO 存储 | 后端 `entity/article_lang.ts`：`seo` 列 `type:'json'` + `transformerJson`；`service/seo.ts` `mergeSeo` 三级合并只覆盖非空键 | 键值仍写入 `seo` 对象即可，对外契约不变 |
| 站点用户 + 数据权限 | 前端 `views/site-user.vue`、`cms/config.ts` 注册、`cms/menu.json` L257 起；后端 `service/site.ts` `getAuthorizedSiteIds()` **直接读 `siteUserEntity`**；`service/site_user.ts`、`controller/admin/site_user.ts` 仅服务于授权 UI | 仅删前端入口/授权 UI + admin 站点用户接口；**保留** `entity/site_user.ts` 与 `site.ts` 解析 |

---

## 2. 数据模型与存储

> 原则：能不建表就不建表；能不加列就复用。本需求只动一处表结构。

### 2.1 `ai_route`（加一列）
`cool-admin-midway/src/modules/ai/entity/route.ts` 新增：
```ts
@Column({ comment: '排序号', type: 'int', default: 0 })
orderNum: number;
```
- TypeORM 启动自动建表/加列（项目已有 initDB 机制）；无外键、无关系注解。
- 排序列表：`LIST`/`PAGE` 默认 `order orderNum ASC, id ASC`。
- 兼容旧数据：默认 0，前端首次拖拽后写回。

### 2.2 `ai_model`（保留为「模型目录」，非管理页）
- 拉取模型时**幂等 upsert** 到 `ai_model`（按 `name` 唯一，已存在则跳过/更新 capability），供渠道「支持模型」下拉可选。
- 删除「模型管理」只是删前端页面/路由/菜单，`ai_model` 表与 `GET /admin/ai/model/list` 保留（下拉数据源）。

### 2.3 `ai_provider`（概念下线，表不动）
- 删前端厂商页/路由/菜单；`channel.providerId` 列保留（nullable、不再写入/校验），`service/channel.ts` 的 `page()/list()` **去掉 provider join**。
- 后端 provider controller/service/entity 可保留（无 UI 入口即无暴露面），不删表以免影响历史数据。

### 2.4 `cms_article_lang.seo`（不改结构）
- 仍为 JSON 对象，值形态：`{ title?, description?, keywords?: string[], "og:image"?, canonical?, ...自定义键 }`。
- 结构化编辑器输出对象直接写库；空存 `null`。

### 2.5 `cms_site_user`（保留）
- `entity/site_user.ts` 保留；`service/site.ts` 的 `getAuthorizedSiteIds`、`resolveSiteContext`、`siteWhere`、`applySitePermission` 全部不动（数据权限唯一来源）。
- 删除：`controller/admin/site_user.ts`、`service/site_user.ts`、`views/site-user.vue`、`cms/config.ts` 中 `/cms/site-user` 注册、`cms/menu.json` 「站点用户」节点。

---

## 3. API 设计

### 3.1 新增：拉取模型
`POST /admin/ai/channel/pullModels`
- 入参：`{ channelId?: number; baseUrl?: string; apiKey?: string }`
- 行为：
  - 传 `channelId`：读取渠道，解密 `apiKeyCipher`、用渠道 `baseUrl`（编辑态复用已存 Key，避免回显）。
  - 未传 `channelId`：用入参 `baseUrl + apiKey`（新建态，Key 只用于本次请求，**不落库、不写日志**）。
  - 调 `AiUpstreamService.listModels(channel)`，拿到模型名数组。
  - 幂等 upsert `ai_model`（name 唯一），并把模型名 `ensureRoutes(names)` 补建 `ai_route`。
- 返回：`{ list: Array<{ id: string; name: string; capability: string }> }`（`capability` 默认 `chat`，前端可逐行改）。
- 异常：baseUrl/apiKey 缺失→`400`；上游 401/超时→`502` 且 `message` 可读（前端 `el-alert` + 重试）。

### 3.2 变更：AI 渠道列表
- `GET /admin/ai/channel/list|page`：响应自动附 `providerName` 的 join **移除**；仍剔除 `apiKeyCipher`（`infoIgnoreProperty`）。
- 其余 CRUD 保持 `api:['add','delete','update','info','list','page']` 不变；`test`、`setStatus` 保留。

### 3.3 变更：AI 路由
- `GET /admin/ai/route/list|page`：默认按 `orderNum ASC` 返回。
- `POST /admin/ai/route/sort`：入参 `{ ids: number[] }`，按顺序写回 `orderNum`（拖拽/上移下移共用）。
- 自动补建：`AiRouteService.ensureRoutes(modelNames: string[])` — 对每个模型名，若 `ai_route` 不存在则插入 `{ modelName, strategy:'priority', status:1, orderNum: 增量 }`；存在则跳过（幂等）。触发点：拉取模型成功后、渠道保存成功后。
- 删除前端「新增」按钮；路由不再手工创建（避免与自动生成打架）。

### 3.4 删除：站点用户 admin 接口
- 移除 `AdminCmsSiteUserController`（`/admin/cms/siteUser/*`）。
- 保留 `CmsSiteService` 全部公共方法（数据权限解析不走该控制器）。

### 3.5 不变契约（对外 Open API）
- `GET /open/cms/*` 文章输出 SEO 的 `mergeSeo` 三级合并逻辑不变；seo 仍是 JSON 对象。

---

## 4. 前端组件与页面拆分

### 4.1 AI 渠道页 `views/channel.vue`
- 删除 useUpsert `items` 中「所属厂商 `providerId`」项与 `providerOptions` 加载。
- 新增浅底分组「模型配置」面板：
  - 顶部「拉取模型」按钮 → 调 `pullModels`（新建态用当前表单 `baseUrl + apiKey`，编辑态传 `channelId`）。
  - 四态：空态 `el-empty`（提示先填地址与 Key）/ 加载 `v-loading` / 失败 `el-alert(type=error)` + 「重试」 / 成功 `el-table`。
  - 结果表列：勾选 `48` / 模型名 `min-width:240` / 类型 `el-select`（复用 `capabilityOptions`）`200` / 状态 `110`。
  - 逐行勾选后并入 `form.models`（JSON 数组）与类型映射；编辑回显已存 `models`。
- 弹窗宽度改 `width="min(880px, 94vw)"`，`labelWidth:110`。

### 4.2 AI 路由页 `views/route.vue`
- 去掉 `<cl-add-btn>`；顶部加提示条「渠道保存/拉取模型后自动生成路由」。
- 列表加拖拽手柄列（宽 24）+ 顺序列（宽 88），拖拽结束调 `/route/sort`；另留「上移/下移」按钮做键盘/无障碍兜底；空态 `el-empty`。

### 4.3 AI 页面删除
- 删除 `views/provider.vue`、`views/model.vue`；`ai/config.ts` 移除对应两条 `views` 注册。
- `modules/ai/menu.json` 删除「厂商管理」「模型管理」整棵子树（含 type2 权限节点）。

### 4.4 支付菜单 `modules/pay/menu.json`
- 一级「支付中台」(`type:0`) 下改为 6 个分类目录（`type:0`，icon 非空）+ 13 个子菜单（`type:1`，perms 不变）：

| 分类目录 | icon | 子菜单(router / perms) |
|---|---|---|
| 概览 | icon-monitor | 支付概览 /pay/dashboard pay:dashboard:page |
| 交易 | icon-list | 订单管理 /pay/order pay:order:page；提现审核 /pay/withdraw pay:withdraw:page |
| 资金与账户 | icon-card | 币种管理 /pay/currency；账户管理 /pay/account；渠道管理 /pay/channel；API 管理 /pay/api-key |
| 分账结算 | icon-component | 分账规则 /pay/split-rule pay:split:page；结算单 /pay/settlement pay:settlement:page |
| 对账 | icon-match | 对账批次 /pay/recon pay:recon:page；差错池 /pay/recon-diff pay:reconDiff:page |
| 风控与安全 | icon-ban | 风控管理 /pay/risk pay:risk:page；审计日志 /pay/audit pay:audit:page |

- 改菜单必须删 `cool-admin-midway/.lock/menu/pay.menu.lock` 再重启，否则界面不更新（写进验收）。

### 4.5 分账弹窗 `views/split-rule/index.vue` + `components/split-rule-editor.vue`
- 弹窗 `width="min(960px, 94vw)"`；`el-form label-width` 保持 90，但「分账明细」`el-form-item` 的 label **置顶**（`label-position="top"` 或自定义 label 在上），使明细占满约 920px。
- 明细列宽改：收款方ID `120` / 名称 `min-width:200`（flex）/ 方式 `96` / 值 `160` / 优先级 `86` / 操作 `64`（固定列合计 526，最小可用 726 ≤ 920，1280 与 1024 两宽度均不溢出）。
- footer `.footer` 加 `flex-wrap: wrap; gap: 8px`，窄屏「比例合计/差额」换行不挤压。

### 4.6 CMS 文章 SEO 结构化编辑器
- 新增 `cool-admin-vue/src/modules/cms/components/seo-editor.vue`：
  - `props.modelValue: Record<string, any> | null`，`emit('update:modelValue', obj|null)`。
  - 预设键行：`title`、`description`（input）、`keywords`（`el-tag` 数组 + 输入回车添加）、`og:image`、`canonical`。
  - 自定义键值对行：键 `el-input` 宽 180 + 值 `flex min-width:220` + 删除按钮 40。
  - 加载时：把 `modelValue` 中**不在预设**的键全部落成自定义行（未知键不丢失）；`keywords` 若为逗号串则 `split(',')` 兜底成数组。
  - 输出：全空→`null`；否则组装对象（空值键省略）。
- `views/article.vue`：SEO 区把 `el-input type="textarea"` 换成 `<cms-seo-editor v-model="langs[l.value].seo" />`；`resetLangs` 里 `seo` 由 `row.seo || null`（**不要** `JSON.stringify`）；`save()` 里去掉 `JSON.parse`，直接 `seo: item.seo || null`。

### 4.7 CMS 删站点用户
- 删 `views/site-user.vue`；`cms/config.ts` 移除 `/cms/site-user` 注册；`cms/menu.json` 删「站点用户」节点（type1 + type2 子节点）。

### 4.8 大盘根因（工程）
- `cool-admin-vue/vite.config.ts` 加：
```ts
optimizeDeps: { include: ['echarts', 'vue-echarts'] }
```
- 清理 `cool-admin-vue/node_modules/.vite` 后重启 `pnpm dev`；`views/dashboard.vue` 现有 error 兜底保留（视觉不动）。

---

## 5. 状态管理

- 无需全局 store：渠道拉取模型面板用组件内 `ref`（`pullState: 'idle'|'loading'|'error'|'done'`、`pulledRows`）。
- 路由拖拽用本地数组顺序，`sort` 成功后 `refresh()`；不做乐观并发控制。
- SEO 编辑器为受控组件（`v-model`），父级 `langs` 是唯一数据源，切 tab 不丢（`langs` 为 reactive）。
- 其余走既有 `cl-crud`/`useUpsert`，不引入新状态层。

---

## 6. 关键实现点与边界

1. **Key 安全**：拉取模型新建态用入参 Key，仅内存传给上游，不落库、不写日志、接口响应不回显 `apiKey`；编辑态用 `channelId` 解库内密文。
2. **幂等**：`ai_model` 按 `name` 唯一 upsert；`ensureRoutes` 按 `modelName` 存在即跳过，重复拉取不产生重复路由。
3. **上游异常**：401/超时统一 502 + 可读 message，前端 `el-alert` 显示并可重试；不把上游原始堆栈透给前端。
4. **菜单生效**：改 `menu.json` 后必须删对应 `.lock/menu/<module>.menu.lock` 重启；否则 AC 验收会被旧菜单误导。
5. **SEO JSON 契约**：后端 `mergeSeo` 只覆盖非空键；`keywords` 存数组；未知键保留在自定义行，不因不在预设而丢弃。
6. **分账溢出**：核心是把「明细 label」从左侧 90px 挪到顶部，并压缩固定列到 526，使 1024 宽也不溢出；两档宽度都要量。
7. **删页面残留**：删除页面文件后同步删 `config.ts` 注册与菜单节点，避免 `import.meta.glob` 找不到 → `Failed to fetch dynamically imported module`。
8. **不回归**：CMS 数据权限（非超管按 `cms_site_user` 过滤）与 `/open/cms/*` SEO 合并不得受影响（删 UI 不删实体/服务）。

---

## 7. 测试策略与验证脚本

| 验证目标 | 命令 / 方法 |
|---|---|
| 后端编译 & lint | `cd cool-admin-midway && npm run lint`；`cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json` |
| 前端类型 & lint | `cd cool-admin-vue && pnpm type-check`；`cd cool-admin-vue && pnpm lint` |
| 前端可构建 | `cd cool-admin-vue && pnpm build` |
| 大盘不报错 | 清 `node_modules/.vite` 后 `pnpm dev`，打开 `/ai/dashboard`，控制台无 `Failed to fetch dynamically imported module`；`vite.config.ts` 含 `optimizeDeps.include` |
| 拉取模型 | 新建渠道填 baseUrl+key 点「拉取模型」→ 返回列表并可勾选；再次拉取不产生重复 `ai_model`/`ai_route` |
| 路由自动生成+排序 | 拉取后 `/ai/route` 出现自动行；拖拽/上下移后 `orderNum` 持久化，刷新顺序不变 |
| 去厂商/模型页 | 菜单中无「厂商管理」「模型管理」；直访 `/ai/provider`、`/ai/model` 无残入口（菜单不可达） |
| 支付菜单 | 6 目录 + 13 页；13 个 `perms` 与改前一致；目录 icon 非空；删 `pay.menu.lock` 重启后生效 |
| 分账不溢出 | 1280 与 1024 两宽度打开分账弹窗，`比例合计/差额` 完整可见不被挤出，无横向滚动 |
| SEO 结构化 | 文章编辑填 title/description/keywords/og:image/canonical + 自定义键，保存后 `cms_article_lang.seo` 为对象；未知键回显不丢；全空存 null；切 tab 不丢 |
| 站点用户删除 | CMS 菜单无「站点用户」；`/admin/cms/siteUser/*` 不可用；非超管仍能按 `cms_site_user` 看到授权站点文章（数据权限不回归） |
| 工作区干净 | `git status --porcelain=v1` 无 `.vite`/构建产物/`.lock` 入库 |

**交付自检（自检任务 T7，非 QA）**：跑上述 lint/type-check/build + 逐条对照 AC 自查，发现问题当场修；不写 QA-REPORT/ACCEPTANCE，不跑跨浏览器/真机全矩阵。

---

## 8. 任务拆分（按文件边界，disjoint files 并行）

> 无 [PIPELINE-DISPATCHED TASKS]，以下为可并行任务表。`files`=将修改的文件；`reads`=只读依赖（用于排序，不阻塞并行）。

| 任务 | files（ownership） | reads | 验收 |
|---|---|---|---|
| **T0 · 分支与工程基线** | （git 操作，无源码文件；`.gitignore` 确认） | — | 切到 `feat/integration-verify`（不存在则从当前分支新建）；确认 `.vite`/构建产物不入库 |
| **T1 · AI 后端：拉取模型 + 去 provider join + 路由 orderNum/自动生成** | `/cool-admin-midway/src/modules/ai/controller/admin/channel.ts`、`service/channel.ts`、`controller/admin/route.ts`、`service/route.ts`、`entity/route.ts`、`menu.json` | `service/upstream.ts`、`entity/channel.ts`、`entity/model.ts` | `pullModels` 可用且幂等；`ensureRoutes` 幂等；`/route/sort` 持久化；菜单删厂商/模型；lint+tsc 通过 |
| **T2 · AI 前端：渠道拉取面板 + 路由拖拽 + 删厂商/模型页** | `/cool-admin-vue/src/modules/ai/views/channel.vue`、`views/route.vue`、`config.ts`、删除 `views/provider.vue`、`views/model.vue`、`index.ts`（如需 helper） | T1 的 `controller/admin/channel.ts`、`controller/admin/route.ts`、`entity/route.ts` | 四态拉取面板；路由拖拽+上下移；菜单无厂商/模型；type-check+lint 通过 |
| **T3 · 支付菜单分类** | `/cool-admin-midway/src/modules/pay/menu.json` | `../cool-admin-vue/src/modules/pay/views/*/index.vue`（确认 viewPath） | 6 目录+13 页、perms 不变、icon 非空、删锁重启生效 |
| **T4 · 分账弹窗溢出** | `/cool-admin-vue/src/modules/pay/views/split-rule/index.vue`、`components/split-rule-editor.vue` | — | 1280/1024 两宽度不溢出，合计/差额完整可见 |
| **T5 · CMS 文章 SEO 结构化编辑器** | `/cool-admin-vue/src/modules/cms/views/article.vue`、新增 `components/seo-editor.vue` | `../cool-admin-midway/src/modules/cms/entity/article_lang.ts`、`service/seo.ts` | 预设键+自定义键、keywords 数组、未知键不丢、空存 null、切 tab 不丢 |
| **T6 · CMS 删站点用户入口 + 大盘根因** | `/cool-admin-vue/src/modules/cms/config.ts`、删除 `views/site-user.vue`、`/cool-admin-midway/src/modules/cms/menu.json`、删除 `controller/admin/site_user.ts`、`service/site_user.ts`、`/cool-admin-vue/vite.config.ts` | `../cool-admin-midway/src/modules/cms/service/site.ts`、`entity/site_user.ts` | 菜单/接口无站点用户；非超管数据权限不回归；清 `.vite` 后大盘无报错 |
| **T7 · 交付自检** | （无新源码；只修自查发现的缺陷） | T1–T6 全部 | 跑 §7 全部脚本，逐条 AC 自查通过 |

**并行策略**：T1/T3/T4/T5/T6 文件互不重叠→同批并行；T2 依赖 T1 接口（reads 标注）随后；T7 最后。

---

## 9. 依赖与风险

- **R1 分支**：当前在 `feat/nuxt-cms-saas`，PRD 要求在 `feat/integration-verify` 实施——T0 必须先切分支，否则改动落错分支。
- **R2 菜单导入锁**：pay/cms/ai 改 `menu.json` 后不删 `.lock/menu/*.lock` 不生效，验收必须重启验证。
- **R3 provider 残留**：`channel.providerId` 列保留但停用，若历史数据依赖 join 需确认（已去除 join，不影响展示）。
- **R4 站点用户删除边界**：只删授权 UI/接口，`cms_site_user` 表与 `site.ts` 解析保留；删多了会导致非超管看不到站点（AC13 高风险）。
- **R5 大盘根因**：若清缓存+`optimizeDeps` 后仍报错，回退排查 vue-echarts 版本/路径（PRD Q6 已留口）。
- **R6 SEO 契约**：编辑器必须输出对象而非字符串，否则后端 `transformerJson` 与原 `mergeSeo` 会拿到错误结构。

---

## 10. AC 对照

| AC | 落地位置 |
|---|---|
| AC1 拉取模型可选择类型 | T1 `pullModels` + T2 渠道面板 |
| AC2 拉取模型四态/幂等 | T1/T2（四态 + upsert） |
| AC3 去「厂商」概念 | T1 去 join + T2 删 provider 页/菜单 |
| AC4 去「模型管理」页 | T1 删菜单 + T2 删 model 页，保留 ai_model 目录 |
| AC5 CMS 数据权限不回归 | T6 保留 `cms_site_user`+`site.ts` |
| AC6 路由自动生成+可排序 | T1 `ensureRoutes`/`sort` + T2 拖拽 |
| AC7 大盘不报错 | T6 `optimizeDeps`+清 `.vite` |
| AC8 支付菜单 6 分类 | T3 |
| AC9 支付菜单导入生效 | T3 删锁重启 |
| AC10 分账弹窗不溢出 | T4 |
| AC11 SEO 结构化编辑 | T5 |
| AC12 SEO 键值/数组契约 | T5 输出对象+keywords 数组 |
| AC13 删站点用户入口 | T6 |
| AC14 后端 lint 0 | all |
| AC15 前端 type-check/build 通过 | all |
| AC16 工作区干净/.gitignore | T0/T7 |
