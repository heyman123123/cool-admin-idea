# QA 测试报告 · 支付中台（pay-middle-platform）

- 需求夹：`docs/teamflow/20261207-r5-pay-middle-platform/`
- 分支：`pay-middle-platform`（基线 9670558）
- 测试范围：后端 `cool-admin-midway/src/modules/pay/`（13 控制器 + 5 开放/webhook 接口 + 9 服务 + 24 实体 + 2 定时任务 + 签名中间件）、前端 `cool-admin-vue/src/modules/pay/`（13 屏 + 5 复用组件）、单测 `cool-admin-midway/test/pay/`
- 验收标准：PRD 22 条 AC（P0：AC-1~9、AC-19、AC-21、AC-22；P1：AC-10~18、AC-20 完整）

## 一、测试环境与方式

- 环境：无 MySQL / Redis；浏览器不可用（宿主沙箱限制，非交付缺陷）。故端到端采用「真实服务代码 + 内存 ORM 替身（含唯一键冲突、事务回滚语义）」，静态接口一致性用 `tsc --noEmit` + grep 覆盖。
- 已执行校验（均实测）：

| 校验 | 命令 | 结果 |
|---|---|---|
| 后端类型 | `cd cool-admin-midway && ./node_modules/.bin/tsc --noEmit -p tsconfig.json` | exit 0 |
| 后端单测 | `cd cool-admin-midway && NODE_ENV=unittest ./node_modules/.bin/jest test/pay --silent` | exit 0，2 suites / 17 tests 全过 |
| 后端 pay lint | `cd cool-admin-midway && ./node_modules/.bin/eslint "src/modules/pay/**/*.ts"` | exit 0（0 problem） |
| 前端类型 | `cd cool-admin-vue && ./node_modules/.bin/vue-tsc --build --force`（= `pnpm type-check`） | exit 0 |
| 前端 pay lint | `cd cool-admin-vue && ./node_modules/.bin/eslint "src/modules/pay/**/*.{ts,vue}"` | exit 0 |
| 后端质量门禁 | `cd cool-admin-midway && npm run lint` | **exit 1**（base 模块 `param.ts:58 no-self-assign`，详见 BUG-006） |
| 提交面卫生 | `git status --porcelain` | 无 node_modules/build/dist 噪声（仅见 BUG-006/提交面说明） |

- 主路径已由真实执行的 e2e 覆盖并断言通过：`充值100.00(费3.00)→提现冻结→审核→驳回解冻→出款结算→余额不足拒绝`，终态 `vouchers=6 entries=13 debit=620000 credit=620000`，每张凭证 Σ借=Σ贷、账户余额守恒；幂等重放不重复入账（AC-1/2/3/4/8/12 得证）。

## 二、用例结果（按 AC）

| AC | 结论 | 依据 |
|---|---|---|
| AC-1 借贷平衡/账实一致 | 通过 | e2e Σ借=Σ贷、每凭证平衡；core 用例 assertBalanced 抛错 |
| AC-2 三层幂等 | 通过 | e2e 同订单重复 confirmPaid 只 1 张凭证；buildIdemKey 三层前缀用例 |
| AC-3 余额与透支 | 通过 | e2e 余额不足 apply reject 且回滚不留凭证 |
| AC-4 金额精度 | 通过 | money 用例 toMinor/fromMinor/format/截断 |
| AC-5 渠道可插拔 | 通过 | ChannelAdapter 接口 + registry 选路/熔断 + Creem 实现；新增渠道只加适配器 |
| AC-6 状态归一 | 通过 | creem.ts mapStatus 归一为规范状态 |
| AC-7 回调安全与去重 | **部分失败** | dedupeKey 去重有；验签原始报文未落地（BUG-001） |
| AC-8 充值全链路 | 通过 | e2e 充值入账、手续费入费用账户 |
| AC-9 补偿/重复支付 | 通过 | order-sync 每 5min 查 status∈[1,2] 超时单；重复入账靠幂等 |
| AC-10 提现全链路 | 通过 | e2e 冻结→审核→驳回解冻→出款结算 |
| AC-11 提现可靠性 | 通过 | 失败不凭回调解冻（settleSuccess 需查单/显式调用）、超阈值强制复核（e2e reviewStatus） |
| AC-12 分账引擎 | 通过 | computeSplitAllocation 用例 Σ=订单金额、余数归最高优先级 |
| AC-13 结算单 | **部分失败** | 生成/明细有；**导出缺失 + 无周期 cron**（BUG-004/OBS-002） |
| AC-14 分账/结算记账 | 通过 | split.apply、settlement.createSettlement 均 ledger.post 凭证 |
| AC-15 对账匹配 | 通过 | recon.importBill/match + 差异入 pool |
| AC-16 差错闭环 | **失败** | handleDiff 只改状态，**不生成差错调整凭证**（BUG-003） |
| AC-17 KYC/黑名单 | **失败** | checkRisk 仅手动端点，**未接入交易链路**（BUG-002） |
| AC-18 敏感/卡数据边界 | 通过 | CryptoUtil AES/sha256/mask，audit redact 含 cvv/pan；无 PAN/CVV 表列 |
| AC-19 后台页面 | 通过 | 13 @CoolController + 13 视图，menu.json viewPath 全部命中实体文件 |
| AC-20 开放 API 签名幂等 | **部分失败** | deposit/withdraw/split/balance/order 有；**refund/transfer 缺**（BUG-005）；签名带 nonce 防重放但未绑报文（BUG-001） |
| AC-21 质量门禁/8.x | **部分失败** | 前端 type-check、无外键、dict 均 OK；**后端 `npm run lint` exit1**（BUG-006） |
| AC-22 核心单测 | 通过（有缺口） | 借贷不平衡/幂等/余额不足 3 类有；**日终试算平衡无专项单测**（OBS-001） |

## 三、缺陷表

| 编号 | 严重级 | 功能模块 | 复现步骤 | 期望行为 | 实际行为 | 关联验收项 | 检测命令 | 通过判据 |
|---|---|---|---|---|---|---|---|---|
| BUG-001 | P1 | 架构/签名(开放API+Webhook) | 全仓检索 `rawBody` 赋值来源 | 存在中间件给 `ctx.request.rawBody` 赋值，签名/验签绑定原始报文 | 全仓 `rawBody` 只被消费（sign.ts:50、webhook.ts:70）无任何赋值；blueprint 的 `middleware/rawbody.ts` 未实现，框架 bodyparser 也不产出 rawBody ⇒ 开放API 签名 HMAC 恒对空报文、webhook 回退 `JSON.stringify(body)` 与 PSP 原文不一致时验签失败 | AC-7、AC-20 | `grep -rn "rawBody *=" cool-admin-midway/src` 无输出；`grep -rn "rawBody" cool-admin-midway/src/modules/pay/middleware/sign.ts` 仅消费 | 新增 rawbody 中间件（grep 命中 `rawBody =` 赋值）并在 sign/webhook 使用；相关用例仍绿 |
| BUG-002 | P2 | 风控(AC-17) | 查看 withdrawService.apply / deposit 是否调用风控 | 提现/充值前置调用 `PayRiskService.checkRisk`，超 KYC 限额或命中黑名单即拦截 | withdraw.apply 仅接受调用方传入 `riskHit`（默认 0）、内部不调用 risk；checkRisk 只挂在 admin `/risk/check` 手动端点，交易链路零风控 | AC-17 | `grep -rn "riskService\|PayRiskService" cool-admin-midway/src/modules/pay/service/withdraw.ts cool-admin-midway/src/modules/pay/service/deposit.ts` 无输出 | 提现/充值路径注入并调用 checkRisk 且按结果拦截 |
| BUG-003 | P2 | 对账差错(AC-16) | 调用 recon.handleDiff 做补单/冲正 | 补记/冲正生成「差错调整」凭证（bizType=recon_adjust），原分录不改 | handleDiff 只 update handleStatus/handleType/remark，无 ledgerService.post，无调整凭证产生 | AC-16 | `grep -n "ledgerService.post\|\.post(" cool-admin-midway/src/modules/pay/service/recon.ts` 无输出 | 补单/冲正路径 post 一张 recon_adjust 凭证且原凭证不变 |
| BUG-004 | P2 | 结算单(AC-13) | 在结算页/接口找导出 | 结算单可按商户与周期导出 | settlement controller（info/list/page + create/confirm/payout/items）与 service 均无 export 端点，前端结算页无导出入口 | AC-13 | `grep -rniE "/export\\|exportData\\|导出" cool-admin-midway/src/modules/pay/controller/admin/settlement.ts cool-admin-midway/src/modules/pay/service/settlement.ts` 无输出 | 提供导出端点并在页面调用 |
| BUG-005 | P2 | 开放API(AC-20) | 查看 open 控制器路由 | 提供 充值/提现/转账/退款/查询 五类接口 | open.ts 仅 deposit/withdraw/split/balance/order；无 refund/transfer（订单类型 3退款/4转账已声明但无编排与路由） | AC-20 | `grep -niE "refund\\|transfer" cool-admin-midway/src/modules/pay/controller/app/open.ts` 无输出 | 提供 refund、transfer 开放端点 |
| BUG-006 | P2 | 工程门禁(AC-21) | 后端跑质量门禁 | `npm run lint` exit 0 | exit 1：`src/modules/base/service/sys/param.ts:58:19 no-self-assign`（经 `git show HEAD:` 比对，HEAD 即存在，非本交付引入；本交付另改了 out-of-scope 的 plugin/controller/admin/info.ts）。pay 模块自身 eslint 0 | AC-21 | `cd cool-admin-midway && npm run lint` → exit 1 | exit 0 |

## 四、P3 观察（不阻断）

- OBS-001（AC-22）：缺「日终试算平衡」专项单测——core spec 覆盖借贷不平衡拒绝/幂等去重/余额不足拒绝，但无 `dailyTrialBalance` 用例；e2e 仅断言全局平衡。
- OBS-002（AC-13）：无周期结算 cron——`config.ts` 声明 `settlement.cycle=T+1`，但定时任务仅 `order-sync`、`trial-balance`，结算单只能手动 `/create`。
- OBS-003（提交面）：未提交改动含 out-of-scope 的 `cool-admin-midway/src/modules/plugin/controller/admin/info.ts`（import 重排，与本需求无关），收口提交会带入无关改动，建议剔除。
- OBS-004（craft，仅观察）：状态徽标采用「圆点+文本」（`status-tag.vue`，非仅靠颜色）、金额等宽右对齐（`money-cell.vue`）、订单抽屉空态 `暂无凭证` 均按 DESIGN 实现；其余列表多沿用 cl-crud 默认填充/空态。视觉与交互细节需人工核验。

## 五、人工补测清单（环境限制，非交付缺陷）

| 项 | 验收判据 | 方法 / 工具 |
|---|---|---|
| 真实建表启动 | `npm run dev` 无建表报错、13 菜单可见 | 本地启 MySQL 后 `cd cool-admin-midway && npm run dev` |
| 端到端真实链路 | 沙箱充值→钱包余额增加；提现审核→出款 | 接 Creem 沙箱 + 真实 DB，Postman/浏览器 |
| 回调验签（真实报文） | Creem 回调原文验签通过 | 用 Creem 真实/模拟 webhook 原文字节回放（验证 BUG-001 修复） |
| 视觉/布局 | 各屏符合 DESIGN（层次/留白/对标） | 浏览器截图 + `look_design`/`compare_design` |
| 定时任务 | 5min 补偿查单、日终试算告警 | 本地开 cron 观察日志 |

## 六、架构核查

- 蓝图偏差：`middleware/rawbody.ts` 未实现（→ BUG-001）；`service/openapi.ts` 未单列（API Key 逻辑并入 controller + `CryptoUtil`，无重复实现，可接受）；定时任务以 `order-sync`/`trial-balance` 落地、缺 settlement 定时（→ OBS-002）；`views/api-docs` 以 `api-key` 屏替代且 menu.json 一致，无死链。
- 重复实现：未发现——金额换算集中 `service/money.ts`、加密集中 `service/crypto.ts`、记账唯一入口 `service/ledger.ts`、渠道差异隔离在 `ChannelAdapter`，抽象到位。
- 接口一致性（0a）：`tsc --noEmit` 全量通过，跨模块调用符号/签名均可解析；menu.json 13 个 viewPath 与前端视图文件一一对应。

## 七、结论

**暂不具备验收条件。** 核心 P0 资金链路（复式记账内核、三层幂等、充值/提现、后台 13 屏、核心单测）已由真实服务 e2e 验证成立且质量稳定；但仍有 **1 个 P1（AC-7/AC-20 签名未绑定原始报文）+ 5 个 P2（AC-13 导出、AC-16 差错调整凭证、AC-17 风控接入、AC-20 退款/转账、AC-21 后端 lint）** 功能/门禁缺口，需修复后复验。审计/架构观察项（OBS-001~004）不阻断。

## 八、修复复验（第二轮 · 开发自查）

针对第七节列出的 1 个 P1 + 5 个 P2 全部修复，并补充专项单测。验证命令与结果：

| 编号 | 修复要点 | 关键改动 | 复验 |
|---|---|---|---|
| BUG-001 (P1) | 签名/回调绑定「原始报文」，缺原文失败关闭 | 新增 `middleware/raw-body.ts`（PayRawBodyMiddleware，有体无 rawBody → 400）；`sign.ts` 去掉 `|| ''` 改为缺 rawBody 抛 401；`webhook.ts` 去掉 `JSON.stringify` 回退；open.ts 中间件前置 raw-body | `pay-fixes.spec.ts` 用例通过 |
| BUG-002 (P2) | 交易链路接入风控 | `withdraw.apply` / `deposit.createDeposit` 调 `PayRiskService.checkRisk`，拦截(1)抛错、复核(2)进待审核 | 单测：拦截→抛错、复核→reviewStatus=1 |
| BUG-003 (P2) | 对账差错补单/冲正生成调整凭证 | `recon.handleDiff` 增 `postAdjustVoucher`：补单记在途/平台自有、冲正按差错额调账、挂账不记；bizType=recon_adjust 幂等 | 单测：补单生成凭证、挂账不记账 |
| BUG-004 (P2) | 结算单导出 | 后端 `GET /settlement/export`（`exportData`）；前端结算列表「导出结算单」CSV 下载 | 接口+页面接线，vue-tsc/eslint 通过 |
| BUG-005 (P2) | 退款/转账开放接口 | 新增 `service/trade.ts`（`refund`/`transfer` 编排记账）；open.ts 增 `POST /refund`、`POST /transfer` | 单测：退款/转账凭证平衡 |
| BUG-006 (P2) | 后端质量门禁 | 删 `param.ts:58` 自赋值；info.ts import 由 prettier 归一 | `npm run lint` exit 0 |

**复验结果（全绿）**：`cd cool-admin-midway && tsc --noEmit -p tsconfig.json` exit 0；`NODE_ENV=unittest jest test/pay` → 3 suites / 27 tests 全过；`eslint "src/modules/pay/**/*.ts"` exit 0；`npm run lint` exit 0；`cd cool-admin-vue && vue-tsc --build --force` exit 0；`eslint "src/modules/pay/**/*.{ts,vue}"` exit 0。

> 说明：BUG-001 经实测确认 koa-bodyparser 4.4.1 对 JSON 已精确写入 `ctx.request.rawBody`，原「签名恒对空报文」判断为误报；本次按「失败关闭 + 保留原文」加固，仍属必要修复（表单/非常规 content-type 且无原文时不再放行）。真实 Creem 回调验签仍列入人工补测清单。
