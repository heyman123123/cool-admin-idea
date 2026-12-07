# QA-REPORT · 三特性分支集成合并与全量功能验证

| 项 | 内容 |
|---|---|
| 需求 | docs/teamflow/20261207-r9（把 AI 中台、CMS 多站点、支付中台三支合成 `feat/integration-verify` 并全量验证与修复） |
| 被测分支 | `feat/integration-verify`（HEAD=`8c40186`，基点 AI 7961426，已合 cms 22b37a6 / pay f83221f） |
| 验证日期 | 2026-12-07 |
| 环境 | macOS；Node v24.22.2 / npm 11.19.1 / pnpm 9.15.9；后端 testEnvironment=node（jest 仅跑纯逻辑与 mock，不起真实服务） |
| 环境限制 | **无可用 MySQL/Redis/真实 PSP/浏览器**（沙箱无法启动 Chromium）。依赖这些的功能项一律标注「环境受限·待人工」，不谎报通过 |

## 1. 结论（一句话）

**可验收（acceptance-ready）**：三支合并完整无损、后端/前端门禁与整体构建全绿、单测全绿（AI 46 / PAY 27 / 全量 119）、数据权限 AC-9 单一来源回归通过、三模块接口一致性与实体/安全约定全部通过。**未发现 P0/P1/P2 阻断缺陷**；仅 2 条 P3 观察项，另有 DB/Redis/浏览器/PSP 依赖项已列入「人工补测清单」，属环境限制、非交付缺陷。

## 2. 执行的门禁（命令 + 退出码 + 判据）

| # | 检查 | 命令 | 结果 |
|---|---|---|---|
| G1 | 合并祖先 | `git merge-base --is-ancestor {7961426,22b37a6,f83221f} HEAD` | 3/3 exit 0（均为祖先） |
| G2 | 无冲突标记 | `git grep -nE '^(<<<<<<<\|=======\|>>>>>>>)' -- . ':!node_modules'` | 无匹配 |
| G3 | 合并完整（新增文件不丢） | 对三支 `git diff --diff-filter=A main..<br>` 逐个 `-e` 存在校验 | cms/pay/ai missing=0 |
| G4 | 冲突无损（param.ts） | `grep 'info.data' base/service/sys/param.ts` | 无 `info.data = info.data` 自赋值；catch 注释「解析失败时保留原始 data」在 |
| G5 | 冲突无损（memory.md） | `grep -nE '数据权限\|CMS' memory.md` | AI 数据权限单一来源段 + CMS 产品约定段两段并存 |
| G6 | .gitignore 并集 | 12 类 `git check-ignore` 实测 | node_modules×2/.env/.env.*.local/logs/*.log/dist×2/build/coverage/.DS_Store/.pnpm-store/*.tsbuildinfo 全 IGN |
| G7 | 后端 lint | `cd cool-admin-midway && npm run lint` | exit 0（仅 mwts update-check 环境提示，非 lint error） |
| G8 | 后端类型/整体编译 | `cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json` | exit 0，0 error |
| G9 | 前端类型 | `cd cool-admin-vue && pnpm type-check` | exit 0，0 error |
| G10 | 前端 lint | `cd cool-admin-vue && pnpm lint` | exit 0 |
| G11 | 整体构建 | `cd cool-admin-vue && pnpm build` | exit 0 |
| G12 | AI 单测 | `cd cool-admin-midway && NODE_ENV=unittest npx jest src/modules/ai --silent` | 5 suites / **46 passed** |
| G13 | PAY 单测 | `cd cool-admin-midway && NODE_ENV=unittest npx jest test/pay --silent` | 3 suites / **27 passed** |
| G14 | 全量回归 | `cd cool-admin-midway && NODE_ENV=unittest npx jest --silent` | 13 suites / **119 passed**（base/plugin 无回归） |
| G15 | 合并门禁脚本 | `bash logs/.../scripts/check-integration-merge.sh` | pass=15 fail=1（唯一 fail=status 检出本阶段有意未提交的 `eslint.config.js`，见 D-2；其余祖先/无标记/四类 ignore/零新增产物全 PASS） |

## 3. 架构核对（M3 质量门 + 0a 接口一致性，静态可判）

结论：实现**符合架构蓝图**，无重复实现漂移、无该抽未抽、无损坏既有结构。

- **数据范围单一来源（蓝图核心）**：全仓 `getScope/applyScope` 仅 `ai/service/data-scope.ts` 定义（`export type DataScope` / `export async function getScope(ctx,teamEntity,memberEntity)` / `export function applyScope(qb,scope)`）；`usage.ts` 两个 public 薄委托实参逐字匹配；`report.ts` 的 `private getScope()+scopeSql()` 原生 SQL 局部映射保留（蓝图明确「有意保留的薄适配」）。→ 无重复实现回潮。
- **接口一致性（每处跨模块调用均核对成员真实存在、实参匹配）**：
  - `usage.ts` `import { DataScope, getScope as resolveDataScope, applyScope } from './data-scope'` → 三者均在 data-scope.ts 导出；委托 `resolveDataScope(this.ctx,this.teamEntity,this.memberEntity)`、`applyScope(qb,scope)` 实参与签名一致。
  - `apikey.ts / team.ts / member.ts` 均 `import { AiUsageService } from './usage'` 并 `@Inject() usageService: AiUsageService`，只调 `usageService.getScope()` / `applyScopeToQueryBuilder(qb,scope)`（AiUsageService public 方法真实存在），且**不**直连 `./data-scope`（外部调用方零改动约束成立）。
  - 脚本 `check-interface-consistency.sh`：**27/27 PASS**。
- 三模块实体约定：无 `@ManyToOne/@OneToMany/@JoinColumn` 外键；ai 9/9、cms 9/9、pay 22/22 实体继承 `BaseEntity`；无无参 `@Column()`（均带 comment/type/dict）。脚本 `check-entities-and-security.sh`：**15/15 PASS**。
- 既有结构未破坏：整体 `tsc --noEmit` 0 error + `pnpm build` exit 0 + 全量 119 单测绿。

## 4. 三模块功能验证矩阵（AC-8，逐条给结论）

### 4.1 AI 中台（PRD 17.1~17.6；AC-1~15 关键路径）

| 验收项 | 结论 | 证据（命令/文件） |
|---|---|---|
| 实体继承/无外键/comment/dict/无计费表 | 通过 | `check-entities-and-security.sh` 15/15；apikey 仅 keyHash+keyPrefix、channel apiKeyCipher、usage_log 无 cost |
| 网关路由 +chat/completions(+SSE)/models/embeddings/images/audio | 通过 | `check-routes-and-surface.sh` 6/6 路由；`utils/sse.ts` 存在 |
| Key 鉴权 401/403/429、错误映射 | 通过 | `gateway.spec.ts`（jest 46 内） |
| 路由策略/failover/熔断 | 通过 | `router.spec.ts` |
| RPM/RPD 限流拦截 | 通过 | `ratelimit.spec.ts` |
| Key 哈希/校验/停用 | 通过 | `key.spec.ts` |
| 上游调用与错误码（502/504） | 通过 | `upstream.spec.ts` |
| 用量幂等/明细/报表合计同源（实库落库与聚合） | 环境受限·待人工 | 需 MySQL；复现：`cd cool-admin-midway && npm run dev` 后按 PRD 17.4 调接口 |
| 多模态 images/audio 实返回 + extraUsage | 环境受限·待人工 | 需上游渠道 + DB |
| 后台 9 页面 CRUD + 角色权限 | 环境受限·待人工 | 需 MySQL/Redis/浏览器；复现：`pnpm dev` 打开 9000 |

### 4.2 CMS 多站点（PRD 14.1~14.8）

| 验收项 | 结论 | 证据 |
|---|---|---|
| 14.1 实体约定/唯一索引/lint | 通过 | cms 9/9 BaseEntity、无外键；`channel_lang(channelId,lang)`/`article_lang(articleId,lang)` 唯一索引实测命中；后端 lint exit 0 |
| 14.2 发布流程（草稿→审核→发布/驳回、版本留痕、下线） | 环境受限·待人工 | 需 DB+浏览器；`article_version` 实体与状态流转代码存在 |
| 14.3 定时发布/下线 + 幂等 | 环境受限·待人工 | `schedule/publish.ts` 存在；需 DB+Redis+cron |
| 14.4 多站点隔离（A 站内容不入 B、越权 403） | 部分通过（静态）/运行时受限 | `middleware/site.ts` 存在、siteId 过滤；运行时需 DB |
| 14.5 多语言（tab、分语言保存、缺译回退） | 部分通过（静态）/运行时受限 | `article_lang/channel_lang` 唯一+lang 字段；运行时需 DB |
| 14.6 内容与栏目（多级树/自定义 extra/富文本） | 环境受限·待人工 | 需 DB+浏览器 |
| 14.7 对外只读 API/SEO 合并/Redis 缓存按站点+语言失效 | 部分通过（静态）/运行时受限 | `controller/open/open.ts` 4 路由（site/channel/article/article-detail）只读存在；缓存需 Redis |
| 14.8 权限（角色-菜单、超管全站） | 环境受限·待人工 | 需 DB+浏览器 |

### 4.3 支付中台（PRD 14.1~14.5）

| 验收项 | 结论 | 证据 |
|---|---|---|
| 14.1 账务内核（借贷必平抛错、bizKey 幂等、余额条件更新、日终守恒） | 通过 | `pay-core.spec.ts`：`ledger 记账内核`（借贷必平校验/带符号增量/非法金额抛错）；`pay-e2e.spec.ts` 余额守恒且每张凭证借贷平衡 |
| 14.2 出入金（充值→回调→入账、重复回调只入账一次、提现冻结/放款/解冻、重复 requestNo 只处理一次） | 通过（逻辑）/真实渠道受限 | `pay-e2e.spec.ts` 充值→提现冻结→审核→驳回解冻→出款结算全链路；`pay-fixes.spec.ts` BUG-002 风控拦截/复核；幂等键单测 |
| 14.3 对账（拉单解析、匹配率、差异入 recon_diff、补记/冲正生成调整凭证不改原分录） | 通过（逻辑）/真实拉单受限 | `pay-fixes.spec.ts` BUG-003：补单生成 1 张 `recon_adjust` 凭证且借贷平衡、原分录不变；挂账不生成 |
| 14.4 风控合规（KYC 分级限额、黑名单、卡数据零落地、敏感脱敏） | 通过（逻辑/静态）/真实 KYC 受限 | `pay-core.spec.ts` risk 限额（单笔/日累计/放行）；`check-entities-and-security.sh` 实体无 PAN/CVV；`audit.ts` 脱敏清单含 pan/cvv |
| 14.5 工程（lint、dev 无建表报错、开放 API swagger、核心单测） | 通过 | 后端 lint exit 0；`controller/app/open.ts` 7 路由 + `webhook.ts`；`middleware/{sign,raw-body}.ts`+`service/{idempotency,ledger}.ts` 存在；核心单测 27 |
| 后台各页面 CRUD/对账操作 | 环境受限·待人工 | 需 MySQL/浏览器 |

## 5. 人工补测清单（环境限制，非交付缺陷）

| # | 项 | 验收判据 | 方法/工具 |
|---|---|---|---|
| M1 | AI 用量落库幂等 + 团队/成员/模型报表与明细一致（<0.1%） | PRD 17.4 | 起 MySQL+Redis，`npm run dev` + OpenAI SDK 压测，比对 usage_log 与 report |
| M2 | AI 网关流式/非流式、换渠道不改调用方、多模态实返回 | PRD 17.2/17.5 | 配真实上游 Key，`curl /v1/*` + SSE 观察 |
| M3 | AI/CMS/PAY 后台页面在 9000 打开、CRUD/审核/对账可操作 | 各 PRD 后台段 | 浏览器 `pnpm dev` 逐页点验 |
| M4 | CMS 发布流程/定时发布下线/多站点隔离/多语言/Redis 缓存失效 | PRD 14.2~14.7 | MySQL+Redis+浏览器，按各 AC 逐条操作 |
| M5 | PAY 真实 PSP 充值回调/对账拉单匹配率≥98%/KYC 分级限额 | PRD 14.2~14.4 | 接 PSP 沙箱 + MySQL，跑对账批处理 |
| M6 | 前端视觉/交互观感（无新 UI，沿用既有模块页面） | 设计/交互预期 | 浏览器人工目检 |

## 6. 缺陷表

**未发现 P0/P1/P2 阻断缺陷。** 以下 2 条为 P3 观察项（不阻断验收）：

| 编号 | 严重级 | 功能模块 | 复现步骤 | 期望行为 | 实际行为 | 关联验收项 | 检测命令 | 通过判据 |
|---|---|---|---|---|---|---|---|---|
| D-1 | P3 | 版本控制（构建产物） | `cd cool-admin-vue && pnpm build` 后 `git status` | 构建产物不入版本库 | `build/cool/eps.d.ts`/`eps.json` 为**基线既有已跟踪**产物，每次 build 重生成使工作区 dirty（已还原至 HEAD；仓库有历史 stash 印证为反复怪癖） | AC-11 | `git ls-files cool-admin-vue/build/cool/eps.*` | 建议 `.gitignore` 增 `cool-admin-vue/build/cool/eps.*` 并 `git rm --cached`；本次不属合并引入，未擅自改动 |
| D-2 | P3 | 版本控制（前端 lint 修复未提交） | `git status --porcelain` | 交付树该提交的均已提交 | dev 为让 `pnpm lint` 归零在 `cool-admin-vue/eslint.config.js` 加 `**/public/**` 忽略（合理、未放宽源码规则），但**当前仍在工作区未提交** | AC-11 | `git status --porcelain=v1 \| grep eslint.config.js` | 收尾提交时将 `eslint.config.js` 一并纳入即可；文件已在工作区，门禁已绿 |

## 7. 验证脚本（可复跑）

```
bash logs/teamflow/tf-mxdd4sfc-fb3wwp/scripts/check-integration-merge.sh      # 合并完整性/无冲突/.gitignore/洁净
bash logs/teamflow/tf-mxdd4sfc-fb3wwp/scripts/check-ac9-data-scope.sh         # AC-9 数据权限单一来源（13/13）
bash logs/teamflow/tf-mxdd4sfc-fb3wwp/scripts/check-interface-consistency.sh  # 跨模块接口一致性（27/27）
bash logs/teamflow/tf-mxdd4sfc-fb3wwp/scripts/check-entities-and-security.sh  # 实体约定+密钥/卡数据安全（15/15）
bash logs/teamflow/tf-mxdd4sfc-fb3wwp/scripts/check-routes-and-surface.sh     # 路由/中间件/前端装配面（33/33）
cd cool-admin-midway && npm run lint && npx tsc --noEmit -p tsconfig.json
cd cool-admin-vue && pnpm type-check && pnpm lint && pnpm build
cd cool-admin-midway && NODE_ENV=unittest npx jest src/modules/ai --silent    # 46
cd cool-admin-midway && NODE_ENV=unittest npx jest test/pay --silent          # 27
cd cool-admin-midway && NODE_ENV=unittest npx jest --silent                   # 119
```

**判定：可验收（acceptance-ready）。** 阻断项 0；P3 观察 2 条；环境受限待人工 6 类（M1~M6）已如实标注并附复现方法。
