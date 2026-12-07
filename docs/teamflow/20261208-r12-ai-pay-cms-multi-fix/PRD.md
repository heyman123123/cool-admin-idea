<!-- meta: summary="cool-admin-idea 集成分支上一批 AI 中台/支付中台/CMS 三项模块的交互与结构修复：模型随 Key 自动拉取并可选、路由自动生成可排序、概览大盘动态导入报错、支付菜单分类、文章 SEO 结构化输入、删除站点用户、分账明细弹窗溢出。" -->

基线依赖：docs/teamflow/20261207-r1-ai-middle-platform（AI 中台：厂商/渠道/模型/路由/概览大盘）、docs/teamflow/20261207-r5-pay-middle-platform（支付中台：菜单/分账规则）、docs/teamflow/20261207-r7-cms-multisite（CMS 站点/站点用户/SEO 结构）、docs/teamflow/20261207-r11-cms-content-config（CMS 文章正文与内容配置）。以上既有行为不得回归。

取代：本需求显式改变多处既有行为，但不改动历史任务夹；在实现与验收中按下列覆盖关系处理（历史文件夹不修改、不升版）：
- 取代 r1「厂商管理」页面与实体概念、r1「自定义模型管理」页面 → 由「填 Key 自动拉取模型」取代。
- 取代 r1 路由策略「手工新增」→ 由「自动生成 + 可排序」取代。
- 取代 r5 支付中台「扁平一级菜单」→ 由「分类分组菜单」取代。
- 取代 r7「站点用户」管理入口 → 删除（数据权限兜底见「假设与待澄清」）。

---

# 需求 PRD · AI/支付/CMS 多模块修复与配置化

## 1. 背景与目标

当前集成分支 feat/integration-verify 上，AI 中台、支付中台、CMS 三个模块存在一组体验与结构问题：AI 中台的模型需要手工维护、厂商概念冗余且与「填 Key 即可用」的真实诉求脱节；路由策略需要手工新增、无法自定义顺序；概览大盘打开即报动态导入失败；支付中台菜单是一长串扁平项、缺分类；文章 SEO 只能手写 JSON；站点用户功能已不需要却仍在菜单里；分账规则弹窗里的分账明细表格横向溢出、把「比例合计/差额」挤出弹窗。

**目标（一句话）**：让 AI 中台「填 Key 即自动拉取模型、选模型+类型、路由自动生成可排序」跑通；修好概览大盘报错；支付菜单按分类分组且代码随分类组织、修好分账明细弹窗溢出；CMS 文章 SEO 改结构化可加自定义项、删除站点用户；全程不回归各模块既有功能，不合并 main、不 push。

**约束**：本需求横跨三模块，按模块拆分推进；不动后端既有表结构的对外契约、不引入外键、不影响发布/审核/多语言/对外只读 API。

## 2. 用户故事与验收标准（AC）

> AC 编号在**本文件夹内**从 AC-1 起，仅属于本需求。

### 2.1 AI 中台（模型自动拉取 / 去厂商 / 路由自动化 / 大盘报错）

- **US-AI-1｜填 Key 自动拉取模型并手动选模型与类型**
  作为管理员，我在配置渠道时填入上游 API Key（与 BaseURL）后，能一键拉取该 Key 可用的模型列表，并逐条手动选择「用哪个模型 + 什么类型」，无需另外维护自定义模型。
  - **AC-1**：渠道表单（`cool-admin-vue/src/modules/ai/views/channel.vue`）在填写 API Key 与接入地址后，提供「拉取模型」动作；后端以该 Key 调上游 `GET {baseUrl}/models`（OpenAI 兼容）返回模型清单，前端以可选列表展示。拉取失败必须给出可读错误提示，不得静默。
  - **AC-2**：拉取到的模型可按行手动选择「模型名 + 类型（capability：chat/embedding/vision/image/asr/tts 等）」，选择结果随渠道保存，编辑时能正确回显并允许修改；不再需要用户手工输入模型名。

- **US-AI-2｜删除「厂商」概念与「自定义模型管理」**
  作为管理员，我不希望再看到「厂商管理」与「自定义模型管理」页面，模型应以 Key 拉取结果为准。
  - **AC-3**：移除前端「厂商管理」页面（`modules/ai/views/provider.vue`）、其菜单项与前端路由（`src/modules/ai/config.ts` 的 `/ai/provider`）；渠道表单不再出现「所属厂商」必填项与 `providerId` 输入；后端 `ai` 业务代码不再依赖 provider（`service/channel.ts` 的 provider 关联查询需去除；允许保留历史 `ai_provider` 表但不被业务引用）。
  - **AC-4**：移除前端「模型管理」页面（`modules/ai/views/model.vue`）、其菜单项与路由（`/ai/model`）；模型目录由渠道拉取结果驱动，不再要求手工新增模型契约记录；同时保证路由解析（按模型名找渠道）与对外调用侧仍能工作。
  - **AC-5**（不回归）：删除上述页面/概念后，AI 概览大盘、调用日志、用量报表、平台密钥等既有页面可正常打开；网关「渠道→模型→路由」链路仍可用（新建渠道通过拉取模型后，网关能按模型名路由到该渠道），不出现「能存渠道但调用报找不到模型/路由」。

- **US-AI-3｜路由策略自动生成且可排序**
  作为管理员，路由策略应自动出现，不必手工新增，并能按我调整的顺序排列。
  - **AC-6**：模型/渠道确定后，对应路由记录被幂等自动创建（无需手工「新增路由」）；路由列表（`modules/ai/views/route.vue`）提供排序能力（如拖拽/上移下移），用户调整的顺序被持久化，刷新页面与重启后端后顺序保持。

- **US-AI-4｜概览大盘动态导入报错修复**
  作为管理员，打开 AI 概览大盘时不再报错白屏。
  - **AC-7**：访问 `/ai/dashboard` 不再出现 `页面存在错误：Failed to fetch dynamically imported module: .../src/modules/ai/views/dashboard.vue`；页面 KPI 与图表正常渲染；`vite dev` 与 `vite build` 下均无该错误。需留下根因定位记录（真实文件名/路径、依赖或缓存原因），不得只临时刷新。

### 2.2 支付中台（菜单分类 / 分账明细弹窗溢出）

- **US-PAY-1｜菜单按分类组织**
  作为管理员，支付中台菜单应按业务分类分组，而不是一长串扁平菜单；前端路由与代码也按分类组织。
  - **AC-8**：支付中台菜单（`cool-admin-midway/src/modules/pay/menu.json`）由扁平一级列表改为「分类目录（type:0）+ 子菜单（type:1）」分组；原有 13 个功能页全部仍可访问（支付概览、渠道、币种、账户、订单、提现审核、分账规则、结算单、对账批次、差错池、风控、审计日志、API 管理），权限标识（perms）保持可用；前端 `modules/pay` 的视图/路由按同一分类组织。
  - **AC-9**：菜单分组在后端重启后真实生效，界面上呈现分类结构——不出现「改了 `menu.json` 但菜单仍是旧的扁平 13 项」（菜单由各模块 `menu.json` 经导入锁导入 `base_sys_menu`，需按技术方案清理菜单导入锁/重导后验证）。

- **US-PAY-2｜分账明细不再超出弹窗宽度**
  作为管理员，新增/编辑分账规则时，分账明细表格应在弹窗内自适应，合计不被挤出。
  - **AC-10**：「新增/编辑分账规则」弹窗（`modules/pay/views/split-rule/index.vue`，`width="860px"`）内的「分账明细」表格（`modules/pay/components/split-rule-editor.vue`）自适应弹窗宽度，不出现横向溢出/横向滚动条；「比例合计」「差额/已平衡」在弹窗内完整可见、不被挤出右边（根因：表格固定列宽合计约 800px，超出弹窗内容可用宽度）。

### 2.3 CMS（文章 SEO 结构化 / 删除站点用户）

- **US-CMS-1｜文章 SEO 结构化输入**
  作为编辑，文章新增/编辑的「搜索优化 SEO」应提供默认项/分类的数组选项并允许自定义添加，而不是让我手写 JSON。
  - **AC-11**：文章新增/编辑（`modules/cms/views/article.vue`）的「搜索优化 SEO」由单一 JSON 文本框改为结构化编辑：提供默认键/项的数组选项（如 title/description/keywords 等），并支持自定义添加键值；用户无需手写 JSON。
  - **AC-12**：SEO 编辑结果与后端 `cms_article_lang.seo`（JSON）双向一致：保存后再次打开回显与所填一致、不丢字段；空值处理正确（空 SEO 存 null/空对象且回显为空）；切换语言 tab 不丢失已填内容。

- **US-CMS-2｜删除站点用户**
  作为管理员，我不需要「站点用户」功能，应移除。
  - **AC-13**：删除前端「站点用户」页面（`modules/cms/views/site-user.vue`）、其 `config.ts` 路由（`/cms/site-user`）与菜单项（`cool-admin-midway/src/modules/cms/menu.json`）；相关授权接口/路由按技术方案移除或停用。删除后 CMS 站点/栏目/文章/发布/审核/多语言等功能不回归，超管与非超管登录均不报权限错误（非超管数据权限兜底策略见「假设与待澄清」）。

### 2.4 工程与质量（跨模块）

- **AC-14**：前端 `pnpm type-check`、`npm run lint`、`vite build` 通过；后端 `npm run lint` 通过（tsc/语法无错）；新增实体不使用 `@ManyToOne/@OneToMany` 外键，可选项用 8.x `dict` 写法。
- **AC-15**：工作区干净——未提交改动仅限本任务夹 `docs/teamflow/20261208-r12-ai-pay-cms-multi-fix/`；`.gitignore` 覆盖本栈产物（`node_modules`、`dist/build`、`node_modules/.vite` 缓存、`coverage`、`*.tsbuildinfo`、后端菜单/字典导入 `lock/`、`logs/`、`.env*`、IDE 文件），不把 `deps_temp_*` 等构建噪音提交入库。
- **AC-16**：全部改动在 `feat/integration-verify` 上进行，完成后**不自动合并 main、不 push**。

## 3. 范围与非目标

**范围内**
- AI：渠道填 Key 拉取模型+选模型/类型；删除厂商与自定义模型管理；路由自动生成+排序；概览大盘动态导入报错修复。
- 支付：菜单分类分组+代码按分类；分账明细弹窗溢出修复。
- CMS：文章 SEO 结构化输入；删除站点用户。
- 三模块的菜单/路由/配置改动与不回归验证。

**非目标（不在本次做）**
- 不新增后端业务表结构的对外契约变更，不改发布/审核/多语言/对外只读 API 语义。
- 不为支付菜单引入全新的菜单权限模型（沿用 `base_sys_menu`）。
- 不做 AI 网关的计费/限流策略改造（只保持链路可用）。
- 不重做站点级/栏目级 SEO 的编辑形式（本次只处理文章新增/编辑的 SEO，见待澄清）。
- 不处理与本 7 条无关的历史缺陷。

## 4. 反面目标（anti-goals / 反面目标）

> 即使测试全绿、下列任一条出现，本需求即算失败（均为人可直接观察到）。

1. **拉取模型形同虚设**：填了 API Key 点「拉取模型」后，仍要用户自己手抄模型名；或拉取失败时页面静默无提示，用户不知道发生了什么。
2. **删除后链路断裂**：删掉厂商/模型管理后，新建渠道能保存，但网关调用报「找不到模型/路由」，或概览/日志页因此报错——功能看着在、实际不通。
3. **大盘只是临时刷了一下**：概览大盘只在当前机器上刷新后能用，换机器/重启 dev 后又报 `Failed to fetch dynamically imported module`（根因未定位、无长期修复）。
4. **支付两项修复形同虚设**：菜单「分了类」但重启后端后界面仍是旧的扁平 13 项（或某些项点进去 404/白屏）；分账明细弹窗换个屏幕尺寸/分辨率后表格又横向溢出、把合计挤出右边。
5. **CMS 修复反噬**：SEO「结构化」后仍要用户理解字段结构、保存后和原 JSON 对不上、回显丢字段；删掉站点用户后，非超管登录看不到任何站点或直接报权限错误。

## 5. 交互流程摘要

- **AI 渠道配置**：新建/编辑渠道 → 填接入地址 + API Key → 点「拉取模型」→ 展示上游返回模型清单 → 逐行勾选并指定类型 → 保存渠道 → 路由记录自动生成（幂等）→ 网关按模型名选路。
- **AI 路由**：进入路由列表 → 见自动生成的记录 → 拖动/上下调整顺序 → 保存顺序 → 刷新/重启保持。
- **AI 概览大盘**：登录 → AI 中台 → 概览大盘（`/ai/dashboard`）→ 正常渲染 KPI 与图表，无动态导入报错。
- **支付菜单**：登录 → 支付中台（`/pay`）→ 展开分类目录 → 进入各子功能页（原 13 项全可达）。
- **支付分账规则**：分账规则列表 → 新增/编辑 → 弹窗内「分账明细」表格自适应 → 底部「比例合计/差额」完整可见 → 保存。
- **CMS 文章 SEO**：文章新增/编辑 → 某语言 tab → 「搜索优化 SEO」结构化编辑（选默认键/自定义添加）→ 保存 → 重开回显一致。
- **CMS 站点用户**：菜单中不再出现「站点用户」；其余 CMS 页面照常。

## 6. 优先级

| 优先级 | 内容 |
|---|---|
| **P0** | AC-7 概览大盘报错（阻断）、AC-3/AC-4 去厂商与自定义模型管理、AC-1/AC-2 拉取模型+选类型、AC-13 删除站点用户（含菜单）、AC-10 分账明细弹窗溢出 |
| **P1** | AC-6 路由自动生成+排序、AC-8/AC-9 支付菜单分类、AC-11/AC-12 文章 SEO 结构化、AC-5 不回归 |
| **P2** | AC-14/AC-15/AC-16 工程门禁与 gitignore 完善（随各模块一起收口） |

## 7. 依赖与风险

- **菜单导入机制（高）**：各模块 `menu.json` 在首次启动时经导入锁（`<runPath>/../lock/menu/<module>.menu.lock`）导入 `base_sys_menu`，已有锁或已导入则不再更新。改支付/ CMS 菜单后若不清锁/重导，界面不变 → 对应 AC-9、AC-13 菜单验证。
- **provider/model 删除的连带面（高）**：`service/channel.ts` 关联 `AiProviderEntity` 做 `providerName`；`ai_channel.providerId` 有历史数据；直接删字段/表可能造成查询报错或历史数据丢失。需评估保留历史表、先解除业务引用的渐进方案。
- **模型目录的去向（中）**：`ai_route.modelName`、`ai_model.name`、渠道 `models`(JSON 数组) 三者关系需厘清；删除自定义模型管理后，需确认模型目录由哪张表承载（见待澄清 Q-AI-2）。
- **概览大盘根因（中）**：已核实 `modules/ai/views/dashboard.vue` 文件存在、菜单 `viewPath` 指向正确、SFC 可编译；但本机 `node_modules/.vite/` 仅有 5 个空 `deps_temp_*`、无 `deps` 目录，依赖预构建从未完成，高度怀疑为 Vite 预构建缓存/依赖（echarts、vue-echarts）导致的动态导入失败。需清 Vite 缓存+重启 dev 复现验证，并在 `vite.config` 显式 `optimizeDeps.include` 兜底（见待澄清 Q-AI-3）。
- **SEO 结构歧义（中）**：`cms_article_lang.seo` 为 JSON（`type:'json'`）；站点/栏目级 SEO 也复用该 JSON 结构（`mergeSeo` 三级合并）。文章 SEO 改结构化时需保持与 `mergeSeo`/对外 API 兼容（键值仍写入 seo 对象）。
- **站点用户删除与数据权限（高）**：`CmsSiteService.getAuthorizedSiteIds()` 依赖 `cms_site_user` 表解析非超管授权站点；`CmsSiteMiddleware` 对 `/admin/cms/**` 生效。若连表/服务一起删，非超管将无授权站点（或报错）。见待澄清 Q-CMS-1。
- **分账弹窗溢出（低）**：表格固定列宽合计约 800px，弹窗 `width=860px` 减去内边距与表单 `label-width:90px` 后可用宽度不足 → 溢出；改自适应列宽/弹性布局即可。

## 8. 里程碑建议（按模块拆分推进）

1. **M1｜AI-大盘急救（P0）**：定位并修复概览大盘动态导入报错（清缓存+optimizeDeps+复现验证），保证 AI 模块可打开。
2. **M2｜AI-模型化改造（P0/P1）**：渠道填 Key 拉取模型+选模型/类型 → 路由自动生成+排序 → 去厂商/去自定义模型管理 → 不回归验证。
3. **M3｜支付（P0/P1）**：菜单分类分组+代码组织（含清锁重导验证）→ 分账明细弹窗自适应。
4. **M4｜CMS（P0/P1）**：删除站点用户（含数据权限兜底）→ 文章 SEO 结构化编辑（与 `mergeSeo` 兼容）。
5. **M5｜收口（P2）**：三模块门禁（type-check/lint/build、后端 lint）、`.gitignore` 完善、工作区清洁、不合并 main/不 push。

## 9. 工程约束（原文保留）

- 这 7 条都是 cool-admin-idea 项目（前端 cool-admin-vue + 后端 cool-admin-midway）的改动需求，**在当前集成分支 feat/integration-verify 上实施，完成后不自动合并 main、不 push**。
- 涉及 AI 中台(ai)、支付中台(pay)、CMS 三个模块，**请按模块拆分推进**。
- 若某些点定位不到或理解与本意不符（尤其 AI 模型/路由、支付菜单属较大改动），先向用户澄清再动手，不要臆测；第 3 条请实际定位 `dashboard.vue` 的真实文件名/路径再修。
- **未提交改动的处理**：当前工作区未提交改动仅 1 处——`?? docs/teamflow/20261208-r12-ai-pay-cms-multi-fix/`（本任务夹）。实现阶段保留该目录不动，代码改动单独成提交；不 stash 掉任务夹。
- **分支**：从当前 `feat/integration-verify` 上直接实施，不另切 main、不合并、不 push。
- **版本控制卫生（dev 阶段动作）**：本栈为 Node/TS + Vite + 后端 Midway，审计并补全 `.gitignore`——确保 `node_modules`、`node_modules/.vite`（预构建缓存，当前存在 `deps_temp_*` 噪音）、`dist/build`、`coverage`、`*.tsbuildinfo`、后端菜单/字典导入 `lock/`、`logs/`、`.env*`、`docker-data/`、IDE（`.idea/.vscode/.DS_Store`）均不入库；不得把 `deps_temp_*` 等构建产物提交进历史。

## 10. 假设与待澄清

> 每条既是假设，也进入 `openQuestions`（含 kind 与推荐 default）。

- **[fact] AI 概览大盘报错根因**：已核实 `dashboard.vue` 文件存在、菜单 `viewPath` 正确、SFC 可编译；本机 `node_modules/.vite` 只有空 `deps_temp_*`、无 `deps`。假设根因为 Vite 预构建缓存损坏/未包含 echarts、vue-echarts。若清理缓存+重启仍复现，则需另查依赖版本或 DB 菜单 `viewPath` 与文件名大小写/路径映射是否一致。
- **[taste] AI 删除范围与模型目录归属**：删掉「厂商」「自定义模型管理」后，模型目录是保留 `ai_model` 表由拉取结果写入（路由仍按 modelName），还是彻底移除模型表、改由渠道 `models` JSON 承载？推荐：保留 `ai_model` 作为模型目录（拉取时幂等写入），路由沿用 `modelName`，对外契约不变。
- **[taste] 路由自动生成触发点与排序方式**：在何时自动补建路由（拉取模型时/渠道保存时/模型出现时），排序用拖拽还是上下移、是否新增 `orderNum` 字段？推荐：渠道保存或模型出现时幂等补建，路由表增 `orderNum`，列表支持拖拽排序。
- **[fact] 概览大盘修复手段授权**：是否允许清理 `cool-admin-vue/node_modules/.vite` 并在 `vite.config.ts` 增加 `optimizeDeps.include: ['echarts','vue-echarts']`？推荐：允许（属本地构建缓存与配置，不入库敏感内容）。
- **[taste] 支付菜单分类方案**：推荐分六组——概览（支付概览）／交易（订单、提现审核）／资金与账户（渠道、币种、账户）／分账结算（分账规则、结算单）／对账（对账批次、差错池）／风控与安全（风控、审计日志、API 管理）。是否采用此分组、或按别的口径分组？
- **[taste] 文章 SEO 编辑形式与默认键**：推荐「预设键 + 自定义键值对」行编辑器（默认 title/description、keywords 用标签数组、可加 og:image/canonical 等）。默认键集合与关键词是否按数组，需确认。
- **[taste/fact] 删除站点用户后的数据权限兜底**：是否仍有非 admin 账号需要按站点授权？推荐：保留 `cms_site_user` 表与 `resolveSiteContext` 权限解析（不破坏数据权限），仅删除前端「站点用户」页面/菜单与授权 UI/接口；若确定单组织只用 admin，可整体移除并按「登录用户可见全部站点」兜底。

## 附：关键代码定位（供技术阶段参考）

- AI 前端：`cool-admin-vue/src/modules/ai/config.ts`（`/ai/provider`、`/ai/model` 路由）、`views/provider.vue`、`views/model.vue`、`views/channel.vue`（表单 `providerId`/`models` 多选手工选项）、`views/route.vue`、`views/dashboard.vue`、`hooks/use-usage.ts`、`index.ts`（`protocolOptions`/`capabilityOptions`）。
- AI 后端：`cool-admin-midway/src/modules/ai/entity/provider.ts`、`entity/model.ts`、`entity/route.ts`、`entity/channel.ts`（`providerId`/`models`）、`service/channel.ts`（provider 关联）、`service/router.ts`、`controller/admin/{provider,model,route,channel}.ts`、`menu.json`。
- 支付：`cool-admin-midway/src/modules/pay/menu.json`（13 项扁平）＋ `menu` 导入锁机制；`cool-admin-vue/src/modules/pay/views/split-rule/index.vue`（`el-dialog width=860px`）、`components/split-rule-editor.vue`（固定列宽表格）。
- CMS：`cool-admin-vue/src/modules/cms/views/article.vue`（SEO `type="textarea"` JSON）、`config.ts`（`/cms/site-user`）、`views/site-user.vue`；后端 `entity/site_user.ts`、`service/site_user.ts`、`controller/admin/site_user.ts`、`service/site.ts`（`getAuthorizedSiteIds` 依赖 `cms_site_user`）、`entity/article_lang.ts`（`seo: any` json）、`service/seo.ts`（`mergeSeo`）、`menu.json`（站点用户项）。
- 路由注册：`cool-admin-vue/src/cool/router/index.ts`（`import.meta.glob` + `files['/src/' + viewPath]` 动态导入 → 报错点）。
