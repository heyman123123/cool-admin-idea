# TECHNICAL · 三特性分支集成合并与全量功能验证

基线依赖：docs/teamflow/20261207-r1-ai-middle-platform、20261207-r7-cms-multisite、20261207-r5-pay-middle-platform
需求原话：「我现在有三个需求完成了，但是还没验证。帮我把三条分支合并成一条分支。然后帮我把所有的功能验证和修复了。」

> 本需求是**集成 + 验证 + 修复**，不新增功能、不改既有验收标准。技术设计的核心不是写新代码，而是**用可复现的工程动作**把三条分支无损合一，再用分层门禁把"绿"证明出来。

---

## 1. 架构判断（一句话）

单一 Git 仓库、三个独立业务模块（`ai` / `cms` / `pay`）在共享文件（`.gitignore`、`param.ts`、`memory.md`）上重叠，**真正的技术风险只有三处冲突 + 跨模块整体编译**；其余是把已有模块的验证做成"命令可复跑、结论逐条可核"的证据链。故设计为：**语义合并脚本化 → 分层门禁（模块内→整体）→ 三模块验证矩阵 → 缺陷闭环**。

## 2. 现状盘点（实测，非假设）

- 分支 tip：`feat/ai-middle-platform`=7961426、`cms-multisite`=22b37a6、`pay-middle-platform`=f83221f、`main`=9670558；`feat/integration-verify` 当前 = 7961426（仅 AI 基于 main 多 2 个提交）。
- 三模块目录在集成分支当前**只有 `ai`**；`cms`、`pay` 目录尚未合入（`ls src/modules` 无 cms/pay）。
- 文件规模（`git diff --name-only main..<branch>`）：AI 86、CMS 47、PAY 96。CMS/PAY 主体是新增模块文件，无删除。
- `plugin/controller/admin/info.ts` 三支 diff **完全相同**（仅 `import` 折行），可自动合并，无需人工。
- 后端 tsconfig：`rootDir:"src"`、`exclude:["test"]` → `tsc --noEmit` **不覆盖 `test/pay/**`**；pay 单测由 ts-jest 逐文件编译，门禁口径以此为准。
- 前端模块自动装载：`cool-admin-vue/src/cool/bootstrap/module.ts` 用 `import.meta.glob('/src/{modules,plugins}/*/…')`，**新增 `src/modules/{cms,pay}` 目录后无需手工注册**，路由用 `src/cool/router/index.ts` 的 glob 扫 `views|pages`。
- 后端模块装载顺序：`base`=10，`ai`=5，`cms`、`pay` 均 `order:0` → 都在 base 之后，无顺序冲突。

## 3. 合并方案（M1）

### 3.1 动作序列（逐条可执行）

```bash
cd <repo-root>
# 0) 起点确认：feat/integration-verify 已 checkout 且 == 7961426；工作区仅未跟踪 docs/teamflow/20261207-r9/（保留）
git rev-parse --abbrev-ref HEAD            # feat/integration-verify
git rev-parse HEAD                         # 7961426...
# 1) 合 cms（保留来源，--no-ff）
git merge --no-ff cms-multisite -m "merge: cms-multisite(22b37a6) 合入集成分支并语义解决 .gitignore/param.ts/memory.md 冲突"
# 2) 合 pay
git merge --no-ff pay-middle-platform -m "merge: pay-middle-platform(f83221f) 合入集成分支并语义解决 .gitignore/param.ts 冲突"
```

**禁止**：`-X ours` / `-X theirs` / `--strategy`；一次性"取一边"。冲突逐处语义解决后 `git add` 再 `git commit`。

### 3.2 三处冲突的语义解法（定稿）

| 文件 | 冲突性质 | 定稿内容（唯一正解） |
|---|---|---|
| `.gitignore` | 三支各自重写，内容覆盖不同 | **取并集**（见 3.3），不丢任一分支忽略项 |
| `cool-admin-midway/src/modules/base/service/sys/param.ts` | 三支都改 `info()` 的 `catch` 块 | 保留"解析失败**保留原始 `info.data`**、不再自赋值 `info.data = info.data`"的共同意图；注释取任一（建议 `// 解析失败时保留原始 data，忽略异常`）。**严禁**让 `info.data = info.data;` 复活 |
| `docs/teamflow/memory.md` | add/add | AI 侧"数据权限单一来源"约定 + CMS 侧产品约定**两段并存**，互不覆盖 |

`param.ts` 实测三支差异仅在 `catch` 注释文字（当前集成分支已是正确形态，无需回退），语义合并后保留正确形态即可。

### 3.3 `.gitignore` 并集目标（收尾提交前必须覆盖）

`.DS_Store`、`.idea/`、`.vscode/`、`*.swp`、`*.sw?`、`.env`、`.env.local`、`.env.*.local`、`*.log`、`logs/`、`coverage/`、`*.tsbuildinfo`、`*.tsbuildinfo.*`、`node_modules/`（含 `**/node_modules`）、`.pnpm-store/`、`pnpm-store/`、`docker-data/`、`cache/`、`run/`、`cool-admin-vue/build/`、`cool-admin-vue/dist/`、`cool-admin-midway/dist/`、`*.local`、`.agents/`、`**/.lock/`。
判据：`node_modules`、`*.env*`、`logs`、构建产物**四类必须全在**（对应 AG-2）。

### 3.4 合并后校验（AC-1/AC-2/AC-3）

```bash
for s in 7961426f836c28cbfef5a2afcf514c08843c3386 22b37a635e030a0494377b934d2ef2f94f844ae0 f83221ffda0f4616309c1e7c2c1aa0e3b7ef99eb; do \
  git merge-base --is-ancestor $s feat/integration-verify && echo "OK $s" || echo "FAIL $s"; done   # 全 OK
ls cool-admin-midway/src/modules/{ai,cms,pay} && ls cool-admin-vue/src/modules/{ai,cms,pay}      # 目录齐全
git grep -nE '^(<<<<<<<|=======|>>>>>>>)' -- . ':!node_modules'  || echo "no-conflict-markers"   # 无残留
git log --oneline --graph -8                                                                      # 见两个 --no-ff 合并节点
```

文件数比对：`git diff --name-only main..cms-multisite | wc -l` = 47、`main..pay-middle-platform` = 96，合并后对应文件应"不少于源分支新增数"（新增文件只增不减）。

## 4. 数据模型与存储（三模块，均不改动）

统一约定（AGENTS.md 硬规则）：实体全部 `extends BaseEntity`（`cool-admin-midway/src/modules/base/entity/base.ts`）、字段驼峰 + `comment`、可选项用 8.x `dict`、**无 `@ManyToOne/@OneOfMany` 外键**。TypeORM 0.3.20 + MySQL；Redis 用于缓存/限流。

- **AI 中台**（`cool-admin-midway/src/modules/ai/entity/`，9 实体）：`apikey`(平台 Key，仅存 keyHash/keyPrefix)、`provider`/`channel`/`model`/`route`（厂商与路由）、`team`/`member`（团队/成员归属）、`usage_log`（requestId 唯一索引幂等）/`usage_daily`（日聚合）。
- **CMS 多站点**（`modules/cms/entity/`，9 实体）：`site`/`site_user`（站点授权）、`channel`/`channel_lang`（栏目+多语言，`(channelId,lang)` 唯一）、`article`/`article_lang`/`article_site`/`article_version`（文章/多语言/站点分发/版本留痕）、`model`（内容模型自定义字段 `extra`）。`article_lang(articleId,lang)` 唯一。
- **支付中台**（`modules/pay/entity/`，约 24 实体）：复式记账 `voucher`/`entry`、`account`、`order`、`idempotency`（幂等键）、`withdraw`/`deposit`、`recon_batch/bill/diff`、`risk_rule/risk_event`、`blacklist`、`settlement(_item)`、`split_rule(_item)/split_record`、`currency`、`channel`、`api_key`、`audit`、`webhook`。金额用字符串/整数分（`entity/_transformer.ts`）。

**存储不变**：本需求不建表语句、不改实体；启动自 `db.json`/实体元数据建表（依赖 MySQL，环境受限时列人工）。

## 5. API 设计（复核既有，不新增）

- **AI 网关**（`controller/gateway/`，prefix `/v1`）：`POST /v1/chat/completions`(含 SSE)、`GET /v1/models`、`POST /v1/embeddings`、`POST /v1/images/generations`、`POST /v1/audio/transcriptions|speech`。鉴权 `Authorization: Bearer sk-<平台key>`，错误体统一 `utils/openai-error.ts`（401/403/429/404/502/504）。
- **AI 后台**（`controller/admin/`，10 页）：provider/channel/model/route/apikey/team/member/log/report/dashboard 的 `page/list/add/update/delete` + `channel/test`。
- **CMS**：后台 `controller/admin/{site,site_user,channel,article,model}.ts`；对外只读 `controller/open/open.ts`（免 token、分页、按 `lang` 返回、Redis 缓存按站点+语言失效）。中间件 `middleware/site.ts` 做站点隔离；`schedule/publish.ts` 定时发布/下线。
- **PAY**：后台 `controller/admin/*`（account/order/withdraw/recon/settlement/risk/blacklist/channel/currency/split-rule/api-key/audit/dashboard）；开放 API `controller/app/open.ts`（签名 `middleware/sign.ts` + 幂等 `service/idempotency.ts` + `middleware/raw-body.ts`）、`controller/app/webhook.ts` 回调。

复核口径：以 `git grep` 静态核对路由前缀/参数/返回字段与源分支一致即可（不改契约）。

## 6. 前端组件与页面拆分（复核既有）

- `cool-admin-vue/src/modules/ai/`：10 个 `views/*/index.vue` + `service.ts` + `config.ts`（`@cool-vue/crud` 生成 CRUD）。
- `cool-admin-vue/src/modules/cms/`：`views/{site,site-user,channel,article,model}.vue` + `components/site-switch.vue` + `hooks/use-cms-site.ts`（当前站点上下文）。
- `cool-admin-vue/src/modules/pay/`：13 个 `views/*/index.vue` + `components/{money-cell,status-tag,credential-chain,split-rule-editor,recon-diff-drawer}.vue` + `service.ts`/`utils.ts`。
- 装载：`import.meta.glob` 自动扫描，**新增目录无需改 bootstrap**；菜单由各模块 `config.ts`/后端 `menu.json` 驱动。

## 7. 状态管理

前端不引额外全局 store：CRUD 页用 `@cool-vue/crud`(cl-crud) 的请求态；跨页共享的"当前站点"用 `hooks/use-cms-site.ts`（模块内 composable）；AI 的 token/用户信息沿用 `base` 模块既有 store。后端无新增状态；AI 网关无状态（会话/用量落库），PAY 幂等靠 `idempotency` 表 + Redis。

## 8. 关键实现要点与边界

1. **数据权限单一来源（AC-9，回归红线）**：`cool-admin-midway/src/modules/ai/service/data-scope.ts` 是唯一来源，导出 `DataScope` 类型 + `getScope(ctx, teamEntity, memberEntity)` + `applyScope(qb, scope)`；`usage.ts` 保留 `getScope()`/`applyScopeToQueryBuilder()` 两个 **public 薄委托**（外部 apikey/team/member 依赖），`report.ts` 原生 SQL `scopeSql` 局部映射保留。合并后四文件必须仍符合此形态，`git diff` 对 apikey/team/member 调用方应为零改动。
2. **SSE**：`utils/sse.ts`（init/write/comment/end/error/heartbeat）+ `gateway/chat.ts`，分帧 `data:` 与 `[DONE]`，`X-Accel-Buffering:no`；不挂全局中间件（`config.ts` 已 `middlewares:[]`）以免污染其他模块。
3. **CMS 缓存失效**：发布/下线/编辑后按"站点+语言"失效（`service/cache.ts`），对外 API 只读 + TTL 兜底，防脏读。
4. **PAY 复式记账**：`ledger.post()` 借贷不平衡抛错不落库；`bizKey` 幂等；余额条件更新影响行数=0 即拒。
5. **边界（不碰）**：不改 `base`/`plugin` 之外的共享行为；修复若触及共享代码，必须对三模块 + 整体构建回归重跑（AG-5）。

## 9. 测试策略（分层门禁，口径固定）

| 层 | 命令 | 通过判据 | 对应 AC |
|---|---|---|---|
| 后端 lint | `cd cool-admin-midway && npm run lint` | exit 0 | AC-4/15 |
| 后端类型 | `cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json` | 0 error | AC-4/6 |
| 前端类型 | `cd cool-admin-vue && pnpm type-check` | 0 error | AC-5/15 |
| 前端 lint | `cd cool-admin-vue && pnpm lint` | exit 0 | AC-5/15 |
| 整体构建 | `cd cool-admin-vue && pnpm build` | exit 0（跨模块类型不割裂） | AC-6 |
| AI 单测 | `cd cool-admin-midway && NODE_ENV=unittest npx jest src/modules/ai --silent` | ≥46 用例全过（实测 5 suite/46） | AC-7 |
| PAY 单测 | `cd cool-admin-midway && NODE_ENV=unittest npx jest test/pay --silent` | ≥27 用例全过（pay-core 16 + pay-fixes 10 + pay-e2e 1） | AC-7 |
| 冲突残留 | `git grep -nE '^(<<<<<<<\|=======\|>>>>>>>)' -- . ':!node_modules'` | 无输出 | AC-2 |
| 祖先校验 | 3× `git merge-base --is-ancestor <sha> feat/integration-verify` | 全 exit 0 | AC-1 |
| 洁净 | `git status --porcelain=v1` | 无构建/日志/依赖噪声 | AC-11 |

**功能验证矩阵（AC-8，逐条给结论，依赖环境项如实标注"环境受限·待人工"并附复现命令）**
- AI 中台 AC-1~15：静态核对 + 单测证据为主；`/v1` 真调端到端、误差比对、P95 压测 → 环境受限·待人工（复现命令见附录 A）。
- CMS 14.1~14.8：实体/无外键/lint 可静态核；建表、发布流、定时、多站隔离、缓存失效、页面 CRUD → 需 MySQL/Redis/浏览器 → 环境受限·待人工。
- PAY 14.1~14.5：`ledger` 借贷平衡/幂等/余额条件更新可单测核（pay-fixes 覆盖）；沙箱充值/提现/对账/风控落库 → 环境受限·待人工。
- **铁律（AG-3/AG-4）**：每条"通过"必须附命令或请求证据；无环境支撑的项一律"环境受限·待人工"，不得写"通过"。

## 10. 缺陷修复闭环（AC-10）

发现 → 记根因 → 最小修复（只修阻断验收项，超范围记待办）→ 复测 → 受影响模块回归重跑。判据：修复后 AI/pay 单测仍全绿、后端 tsc/lint、前端 type-check/lint、整体构建全绿，且 `base`/`plugin` 无回归。修复提交落同一分支 `feat/integration-verify`。

## 11. 任务拆分（按文件边界，供 dev 并行/顺序执行）

> 依赖靠 `reads` 表达顺序；文件集合互斥才可并行。**git 动作来自 PRD §9，逐条落进任务**，不得丢失。

| # | 任务 | files(改) | reads(依赖) | 要点 |
|---|---|---|---|---|
| T1 | 合并 cms-multisite 并语义解三处冲突 | `.gitignore`、`.../base/service/sys/param.ts`、`docs/teamflow/memory.md` | — | `git merge --no-ff cms-multisite`；三处按 §3.2；无 `-X`；无残留标记；提交 |
| T2 | 合并 pay-middle-platform 并解冲突 | `.gitignore`、`.../param.ts` | 上述两文件（T1 产物） | `git merge --no-ff pay-middle-platform`；同 §3.2；提交 |
| T3 | 后端门禁 + 跨模块编译修复 | 视报错（动态） | `ai/cms/pay` 三后端模块、`tsconfig.json` | 依次 `npm run lint`→`tsc --noEmit`；修到 0 error/0 problem；不得降标准 |
| T4 | 前端门禁修复 | 视报错（动态） | `cool-admin-vue/src/modules/{ai,cms,pay}` | `pnpm type-check`→`pnpm lint`→`pnpm build` 全绿 |
| T5 | 单测回归 | 视报错（动态） | `ai/service/__tests__`、`test/pay` | AI≥46、PAY≥27 全过；既有模块无回归 |
| T6 | `.gitignore` 并集审计 + 工作区洁净 | `.gitignore` | T1/T2 产物 | 覆盖 §3.3 四类；`git status` 无噪声；构建产物不入库 |
| T7 | 数据权限回归核对（AC-9） | 视回归（默认零改动） | `data-scope.ts`、`usage.ts`、`report.ts`、apikey/team/member | 单一来源 + 薄委托形态不变；外部调用方零改动 |

**并行性**：T1→T2 严格顺序（共享文件）；T3/T4 在 T2 之后可并行（后端 vs 前端，读写不重叠）；T5 在 T3/T4 之后；T6/T7 收尾。功能验证矩阵（M4）与 QA-REPORT 由 QA 阶段执行与落盘，dev 只提供证据，**不写 QA-REPORT/ACCEPTANCE**。

## 12. 里程碑映射

M1(AC-1/2/3)=T1,T2 · M2(AC-4/5/6)=T3,T4 · M3(AC-7/9)=T5,T7 · M4(AC-8)=QA 阶段 · M5(AC-10)=修复循环 · M6(AC-11)=T6 + QA 报告。

## 13. 风险与对策

| 风险 | 对策 |
|---|---|
| 误用 `-X ours/theirs` 导致丢改动/密钥入库 | 强制语义合并；§3.4 冲突标记 grep + `.gitignore` 四类断言 |
| 单模块绿、合并整体编不过 | 以 `tsc --noEmit` + `pnpm build` 为准（AC-6） |
| 环境受限被谎报为通过 | 依赖 DB/Redis/浏览器/PSP 项一律"环境受限·待人工"+复现命令 |
| 修复波及 `base`/`plugin` 弄坏他模块 | 修复后三模块 + 整体构建回归重跑（AG-5） |
| pay 测试被 `tsconfig exclude:test` 漏检 | 单测走 jest(ts-jest) 已覆盖；tsc 门禁口径明示不含 test |

## 附录 A · 环境受限项复现命令（交人工）

```bash
docker compose up -d mysql redis                      # 起依赖
cd cool-admin-midway && npm run dev                    # 8001，观察建表无报错
curl -s http://127.0.0.1:8001/v1/models -H 'Authorization: Bearer sk-<平台key>'
cd cool-admin-vue && pnpm dev                          # 9000 打开 ai/cms/pay 各页做 CRUD
# PAY 沙箱充值→回调→查单→入账；对账拉单；KYC/黑名单拦截；见 docs/技术方案-支付中台模块.md §14
```

**文档结束。**
