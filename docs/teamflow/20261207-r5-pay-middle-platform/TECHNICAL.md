# 支付中台模块 TECHNICAL · cool-admin 8.x

> 产物夹：`docs/teamflow/20261207-r5-pay-middle-platform/`。基线沿用 **cool-admin 8.x**（后端 `cool-admin-midway`：Midway.js + TypeScript + TypeORM 0.3.20 + MySQL + Redis；前端 `cool-admin-vue`：Vue3 + Element Plus + Vite + `@cool-vue/crud`）。本方案在现有工程之上落点，不新造框架；承接 PRD（`PRD.md`）与 DESIGN（`DESIGN.md`）全部语义。金额一律整数最小单位（BigInt / 字符串），无外键，可选项用 8.x `dict` 写法。

---

## 0. 架构判断（一句话）

**复式记账内核（`LedgerService`）是所有资金动作的唯一落库入口；PSP 差异隔离在 `ChannelAdapter` 之后；`deposit/withdraw/split/settlement/recon` 只做编排、绝不各自写账。** 一句话：一个模块 `modules/pay`（后端）+ 一个模块 `src/modules/pay`（前端），业务只认「平台单号 + 币种 + 金额」，换渠道只实现一个适配器 + 改 `pay_channel` 配置。

### 分层

```
entity（表）  →  service（领域逻辑：记账/渠道/编排/风控）
              →  controller（admin CRUD + app 开放 API + webhook）
              →  middleware / schedule（验签、rawbody、补偿、对账、结算）
```

- **记账内核**：`LedgerService.post()` 唯一写 `pay_voucher` / `pay_entry` / `pay_account` 余额；其它服务只调它。
- **渠道适配**：`ChannelAdapter` 接口 + `ChannelRegistry` 注册表 + `CreemAdapter` 实现，编排服务不感知 PSP 字段。
- **编排服务**：`DepositService` / `WithdrawService` / `SplitService` / `SettlementService` / `ReconService` 负责状态机与流程，记账一律委托 `LedgerService`。
- **横切**：`IdempotencyService`（三层幂等）、`MoneyUtil`（精度）、`CryptoUtil`（加密/脱敏/hash）、`AuditService`（留痕）、`RiskService`（KYC/黑名单）。

---

## 1. 目录与文件清单（落点）

### 1.1 后端 `cool-admin-midway/src/modules/pay/`

```
modules/pay/
  config.ts                       # 模块配置（name/description/middlewares：[SignMiddleware]）
  menu.json                       # 13 个后台菜单（viewPath 指向 modules/pay/views/*）
  db.json                         # 初始数据：USD 币种、Creem 渠道样例、KYC 分级限额默认值
  entity/
    _transformer.ts               # payBigintTransformer（bigint↔string，防精度丢失）
    currency.ts channel.ts account.ts voucher.ts entry.ts order.ts withdraw.ts
    split_rule.ts split_rule_item.ts split_record.ts settlement.ts settlement_item.ts
    recon_batch.ts recon_bill.ts recon_diff.ts idempotency.ts webhook.ts
    risk_rule.ts blacklist.ts risk_event.ts audit.ts api_key.ts
  service/
    money.ts                      # 整数最小单位换算/格式化（BigInt）
    crypto.ts                     # AES-256-GCM 加解密 + sha256 + 脱敏 mask
    idempotency.ts                # 三层幂等统一封装
    account.ts                    # 账户创建/查询/余额推导
    audit.ts                      # 审计留痕
    ledger.ts                     # ★ 复式记账内核
    channel/
      base.ts                     # ChannelAdapter 接口 + 规范状态/请求返回类型
      registry.ts                 # 渠道注册/选路/熔断
      creem.ts                    # CreemAdapter 实现
    deposit.ts withdraw.ts split.ts settlement.ts recon.ts risk.ts openapi.ts
  controller/
    admin/
      currency.ts channel.ts account.ts order.ts withdraw.ts split_rule.ts
      settlement.ts recon.ts recon_diff.ts risk.ts audit.ts dashboard.ts
    app/
      open.ts                     # 开放 API：deposit/withdraw/transfer/refund/query
      webhook.ts                  # 渠道回调（免平台鉴权，靠渠道验签）
  middleware/
    sign.ts                       # 开放 API 签名校验（API Key + HMAC + nonce 防重放）
    rawbody.ts                    # 保留原始请求体供 webhook 验签
  schedule/
    compensate.ts                 # 处理中订单超时主动查单补偿（AC-9/AC-11）
    recon.ts                      # 定时拉单对账（AC-15）
    settlement.ts                 # T+1 生成结算单（AC-13）
```

### 1.2 前端 `cool-admin-vue/src/modules/pay/`

```
src/modules/pay/
  views/
    dashboard/index.vue           # 交易概览
    channel/index.vue             # 渠道管理（extraConfig JSON 编辑器）
    currency/index.vue            # 币种管理
    account/index.vue             # 账户管理（只读 + 调账）
    order/index.vue               # 交易订单（列表 + 详情抽屉/凭证链）
    withdraw/index.vue            # 提现审核
    split-rule/index.vue          # 分账规则（实时合计校验条）
    settlement/index.vue          # 结算单（导出）
    recon/index.vue               # 对账中心（批次 + 匹配率）
    recon-diff/index.vue          # 差错池（补单/冲正/挂账）
    risk/index.vue                # 风控合规（KYC 限额/黑名单）
    audit/index.vue               # 审计日志（筛选 + 导出）
    api-docs/index.vue            # 开放 API 文档（iframe 指向 /swagger 或说明）
  components/
    money-cell.vue                # 金额单元格：tabular-nums 右对齐 + 币种后缀
    status-tag.vue                # 规范状态徽标（圆点 + 文本，DESIGN §4.2 映射）
    credential-chain.vue          # 凭证链只读表格（借贷方向/账户/金额/凭证号）
    split-rule-editor.vue         # 分账规则编辑抽屉（含实时合计校验条）
    recon-diff-drawer.vue         # 差错处置抽屉（补单/冲正/挂账）
```

> 菜单由后端 `modules/pay/menu.json` 驱动，`viewPath` 形如 `modules/pay/views/order/index.vue`；前端页面通过 `useCool().service.pay.<controller>` 调后端（实体 CRUD 由 `@CoolController` 自动生成 eps）。

---

## 2. 数据模型与存储

**通用约定**：所有实体继承 `modules/base/entity/base`（`id/createTime/updateTime/tenantId`）；**金额列 `type:'bigint'` + `payBigintTransformer` 存字符串**（BigInt 运算，绝不用浮点）；**不用 `@ManyToOne/@OneOfMany` 外键**，关联全靠 `xxxId`；状态类用 8.x `dict`；表名 `pay_<业务>`；实体类名 `Pay<表名>Entity`；字段驼峰。

### 2.1 表清单

| 表 | 实体文件 | 关键字段 | 唯一/索引 | 说明 |
|---|---|---|---|---|
| `pay_currency` | `currency.ts` | code, name, decimals, status | `uk_code` | 币种，USD decimals=2 |
| `pay_channel` | `channel.ts` | code, name, type, status, priority, extraConfig(text), secretConfig(text 密文), remark | `uk_code` | 渠道配置；`extraConfig` 存 baseUrl/merchantId/feeConfig；`secretConfig` 为 AES 密文 |
| `pay_account` | `account.ts` | accountNo, accountType(dict 1用户可用/2用户冻结/3渠道在途/4费用收入/5分账应付/6结算待付/7平台自有), ownerType(dict 1商户/2子商户门店/3平台), ownerId, currency, available(bigint), frozen(bigint), balance(bigint 物化), version(int) | `uk_acct(accountType,ownerType,ownerId,currency)` | 账户；`balance=available+frozen` 的物化，由分录推导；`version` 乐观锁 |
| `pay_voucher` | `voucher.ts` | voucherNo, bizType, bizNo, requestNo, status, remark | `uk_voucherNo` | 凭证头（不可变，只增不改） |
| `pay_entry` | `entry.ts` | voucherId, accountId, direction(dict 1借/2贷), amount(bigint), currency, balanceAfter(bigint) | `idx_voucherId` | 分录（不可变） |
| `pay_order` | `order.ts` | orderNo, bizNo, merchantId, type(dict 充值/提现/退款/转账), amount, fee, currency, channelCode, channelOrderNo, status(dict 待支付/处理中/成功/失败/已关闭), requestNo, payUrl, paidAt, extra(text), remark | `uk_orderNo`, `uk_requestNo`, `idx_channelOrderNo` | 统一交易订单 |
| `pay_withdraw` | `withdraw.ts` | orderId, merchantId, kycLevel, riskHit(int), reviewStatus(dict 待审核/已通过/已驳回), reviewerId, reviewTime, freezeVoucherId, amount, fee, currency, channelOrderNo, settleVoucherId, status | `idx_orderId` | 提现申请/审核 |
| `pay_split_rule` | `split_rule.ts` | ruleNo, name, scopeType(dict 1商户/2门店/3商品), scopeId, status, priority, remark | `uk_ruleNo` | 分账规则头 |
| `pay_split_rule_item` | `split_rule_item.ts` | ruleId, receiverId, receiverName, method(dict 1比例/2固定额), value(int，比例存万分比/bp，固定额存最小单位), priority | `idx_ruleId` | 规则明细（多收款方） |
| `pay_split_record` | `split_record.ts` | orderId, orderNo, ruleId, receiverId, amount(bigint), currency, settleStatus(dict 待结算/已结算), settlementId | `idx_orderId`, `idx_receiver` | 分账结果 |
| `pay_settlement` | `settlement.ts` | settlementNo, receiverId, receiverName, periodStart, periodEnd, currency, receivable, settled, pending, fee, status(dict 待结算/结算中/已结算) | `uk_settlementNo` | 结算单头 |
| `pay_settlement_item` | `settlement_item.ts` | settlementId, splitRecordId, amount | `idx_settlementId` | 结算明细 |
| `pay_recon_batch` | `recon_batch.ts` | batchNo, channelCode, billDate, totalCount, matchedCount, diffCount, matchRate(int bp), status | `uk_batchNo` | 对账批次 |
| `pay_recon_bill` | `recon_bill.ts` | batchId, channelOrderNo, orderNo, type, amount, fee, currency, tradeTime, raw(text) | `idx_batchId`, `idx_channelOrderNo` | 渠道账单原文 |
| `pay_recon_diff` | `recon_diff.ts` | batchId, diffType(dict 内部有渠道无/渠道有内部无/金额不一致), orderNo, channelOrderNo, platformAmount, channelAmount, diffAmount, handleStatus(dict 待处理/已补单/已冲正/已挂账), handleType, handlerId, handleTime, remark | `idx_batchId` | 差错池（不可静默覆盖） |
| `pay_idempotency` | `idempotency.ts` | idemKey, layer(dict request/callback/ledger), bizType, bizNo, status(dict 处理中/成功/失败), result(text json), expireAt | `uk_idemKey` | 三层幂等记录 |
| `pay_webhook` | `webhook.ts` | channelCode, dedupeKey, orderNo, rawBody(text), signStatus, processStatus, errorMsg, processTime | `uk_dedupeKey` | 回调日志（去重） |
| `pay_risk_rule` | `risk_rule.ts` | kycLevel, currency, singleLimit, dailyLimit, monthLimit, status, remark | `uk_kyc(kycLevel,currency)` | KYC 分级限额 |
| `pay_blacklist` | `blacklist.ts` | listType(dict 1KYC/2AML/3自定义), matchType(dict 1商户/2收款方/3证件), matchValue, source, status, remark | `idx_matchValue` | 黑名单/AML |
| `pay_risk_event` | `risk_event.ts` | orderNo, merchantId, ruleId, hitType, action(dict 1拦截/2复核/3放行), detail, status | `idx_orderNo` | 风险事件 |
| `pay_audit` | `audit.ts` | operatorId, operatorName, action, targetType, targetId, beforeData(text 脱敏), afterData(text 脱敏), ip, requestId | `idx_target` | 审计留痕 |
| `pay_api_key` | `api_key.ts` | merchantId, keyPrefix, keyHash(sha256), secretHash(sha256), status, perms, expireAt | `uk_keyPrefix` | 开放 API Key（**只存 hash**） |

### 2.2 bigint 转换器（`entity/_transformer.ts`）

```ts
export const payBigintTransformer = {
  to: (v: string | number | bigint) => (v === null || v === undefined ? v : String(v)),
  from: (v: string) => (v === null || v === undefined ? v : String(v)),
};
```
> 应用层始终 `BigInt(string)` 运算、写回 `String(bigint)`；展示层按 `currency.decimals` 换算（`MoneyUtil`）。

---

## 3. 核心机制

### 3.1 复式记账内核 `service/ledger.ts`

**入参**：
```ts
interface VoucherInput {
  bizType: string;            // deposit/withdraw/refund/split/settlement/recon_adjust/transfer
  bizNo: string;              // 业务单号（幂等 bizKey = bizType:bizNo）
  requestNo?: string;
  currency: string;
  remark?: string;
  entries: Array<{ accountId: number; direction: 1 | 2; amount: string }>; // 1借 2贷
}
post(input: VoucherInput): Promise<{ voucherNo: string; voucherId: number }>
```

**流程（单事务）**：
1. 校验 `entries.length >= 2`、同 `currency`、每笔 `amount > 0`、**`Σ借 === Σ贷`（BigInt 比较，不平衡直接抛 `CoolCommException` 且不落库 → AC-1）**。
2. 记账层幂等：`IdempotencyService.run({ layer:'ledger', key:'biz:'+bizType+':'+bizNo })`，命中返回首张凭证（AC-2）。
3. 写 `pay_voucher`（status=成功）+ `pay_entry` 逐条。
4. 逐条更新账户：按账户 `accountType` 的**正常余额方向**换算 `delta`（资产类借增贷减；负债/权益类贷增借减）；**出账（delta<0 且落在 available）用条件更新**：
   ```sql
   UPDATE pay_account SET available = available - :amt, balance = balance - :amt, version = version + 1
   WHERE id = :id AND available >= :amt
   ```
   `affected === 0` → 抛“余额不足”，整事务回滚、不产生任何分录（AC-3）。入账 `available = available + :amt`。`frozen` 同理单独维护。
5. 提交；返回 voucherNo。

**账实一致**：`pay_account.balance` 与 `Σ(pay_entry 符号额)` 恒等由同一事务保证；日终试算由 `ReconService.dailyTrialBalance()` 校验 `Σ借 === Σ贷` 且逐账户 `balance === 期初 + Σentries`（AC-1）。

### 3.2 三层幂等 `service/idempotency.ts`

```ts
run<T>(opts: { layer: 'request' | 'callback' | 'ledger'; key: string; bizType?: string; bizNo?: string },
       fn: () => Promise<T>): Promise<T>
```
- **L1 request（订单层）**：`pay_order.requestNo` 唯一 + `idemKey = 'req:'+bizType+':'+requestNo`；重复返回首笔订单快照。
- **L2 callback（回调层）**：`pay_webhook.dedupeKey` 唯一 + `idemKey = 'cb:'+channelCode+':'+dedupeKey`；重推 10 次只处理一次（AC-7）。
- **L3 ledger（记账层）**：`idemKey = 'biz:'+bizType+':'+bizNo`；只生成一张凭证（AC-2）。
- 实现：先 `INSERT` 一条 `status=处理中` 占位（依赖唯一索引，并发下第二个 insert 抛重复键 → 查已存在记录返回其 `result`），`fn` 成功后 `status=成功` 写 `result` 快照，失败 `status=失败`（可按策略重试）。

### 3.3 金额精度 `service/money.ts`

```ts
toMinor(decimalStr: string, decimals: number): string   // "12.34" -> "1234"
fromMinor(minor: string, decimals: number): string     // "1234" -> "12.34"
format(minor: string, decimals: number): string        // 千分位展示 "1,234.50"
```
全部 `BigInt` 运算；手续费计算用整数除法并**向下取整，余数归平台**（可配置）；全程无浮点（AC-4）。

### 3.4 账户 `service/account.ts`

```ts
ensureAccount(accountType: number, ownerType: number, ownerId: string, currency: string): Promise<PayAccountEntity>
findAccounts(ownerType: number, ownerId: string, currency?: string): Promise<PayAccountEntity[]>
```
按 `uk_acct` 幂等创建（并发靠唯一索引兜底）；余额只读接口从 `pay_entry` 推导校验。

---

## 4. 渠道适配层 `service/channel/`

### 4.1 接口 `base.ts`

```ts
export type CanonicalStatus = 'PENDING' | 'PROCESSING' | 'SUCCESS' | 'FAILED' | 'CLOSED';

export interface ChannelAdapter {
  code: string;
  createDeposit(req: { orderNo: string; amount: string; currency: string; returnUrl?: string }): Promise<{ channelOrderNo: string; payUrl?: string }>;
  createPayout(req: { orderNo: string; amount: string; currency: string; receiver: Record<string, any> }): Promise<{ channelOrderNo: string }>;
  queryOrder(channelOrderNo: string): Promise<{ status: CanonicalStatus; paidAmount?: string; fee?: string; raw: any }>;
  verifyWebhook(rawBody: string, headers: Record<string, any>): boolean;
  mapStatus(rawStatus: string): CanonicalStatus;
  fetchBill(date: string): Promise<Array<{ channelOrderNo: string; orderNo?: string; type: string; amount: string; fee: string; currency: string; tradeTime: string; raw: any }>>;
}
```

### 4.2 注册与选路 `registry.ts`

```ts
register(adapter: ChannelAdapter): void
get(code: string): ChannelAdapter
pick(channelCodes?: string[]): Promise<PayChannelEntity>   // 按 priority 选启用渠道 + 熔断降级
recordFailure(code), recordSuccess(code)                   // Redis 计数，超阈值熔断 N 秒
```
熔断：连续失败达阈值（参数 `channel.circuitBreakerFails`）则跳过该渠道选下一个；全不可用抛 `502`（AC-5 故障转移）。

### 4.3 Creem 适配器 `creem.ts` + 状态归一（AC-6）

`CreemAdapter implements ChannelAdapter`：`extraConfig` 解密取 `baseUrl / merchantId / feeConfig`；`secretConfig` 取 `apiKey / webhookSecret`（AES 解密）。状态映射表：

| Creem 原始 | 规范状态 |
|---|---|
| `pending` / `requires_action` | `PENDING` |
| `processing` / `authorized` | `PROCESSING` |
| `paid` / `succeeded` / `completed` | `SUCCESS` |
| `failed` / `canceled` / `declined` | `FAILED` |
| `expired` / `abandoned` | `CLOSED` |

> 原始状态以 `extra` 保留在 `pay_order.extra`。新增渠道 = 新增一个 `XxxAdapter` + `pay_channel` 一行配置，**改核心账务 0 行**（AC-5）。

### 4.4 回调安全（AC-7）

`controller/app/webhook.ts`：`rawbody` 中间件保留原始流 → `verifyWebhook` 验签（Creem HMAC-SHA256，密钥从 `secretConfig` 解密）→ 验签失败记 `pay_webhook.signStatus=失败` 并拒绝 → 通过则按 `dedupeKey` 唯一去重入 `pay_webhook` → 投递队列。**处理器不凭回调直接入账**：先 `queryOrder` 主动查单，确认真实成功后才记账（回调先到但查单未成功 → 丢弃/待补偿）。

---

## 5. 业务流程（编排服务）

### 5.1 充值 `service/deposit.ts`

1. `create(req)`：L1 幂等创建 `pay_order`（type=充值，status=待支付）→ `registry.pick()` → `createDeposit` → 写 `channelOrderNo/payUrl`，status=处理中 → 返回支付入口。
2. `onCallback(webhook)`：去重 → `queryOrder` → `SUCCESS` 调 `LedgerService.post` 凭证；`FAILED` 置失败不记账。
3. 手续费按 `feeConfig` 计算入 `order.fee`。

**充值成功凭证**（Σ借=Σ贷）：
```
借 渠道在途资产 (accountType 3)                 amount
贷 用户可用     (accountType 1, ownerId=商户)      amount - fee
贷 手续费收入   (accountType 4)                  fee
```

### 5.2 提现 `service/withdraw.ts`（AC-10/AC-11）

1. `create(req)`：L1 幂等创建 `pay_withdraw`（status=待审核）→ `RiskService.check()`（限额/KYC/黑名单）→ 冻结凭证（见下）→ 待运营审核。
2. `approve(id)` / `reject(id)`（后台）：通过 → `createPayout`，status=处理中；驳回 → 解冻凭证。
3. `onCallback`：**必须 `queryOrder` 确认**；成功 → 结算凭证；失败 → 解冻凭证（**不凭回调直接解冻**）。
4. 大额（≥ 参数 `withdraw.manualReviewUsd`）强制人工复核，不可绕过。

**凭证**：
```
冻结：   借 用户可用 amount        / 贷 用户冻结 amount
出款成功：借 用户冻结 amount        / 贷 渠道在途资产 (amount - fee) / 贷 手续费收入 fee
驳回解冻：借 用户冻结 amount        / 贷 用户可用 amount
```

### 5.3 分账 `service/split.ts`（AC-12/AC-14）

```ts
compute(orderAmount: string, rule: PaySplitRuleEntity & { items: PaySplitRuleItemEntity[] }): Array<{ receiverId: string; amount: string }>
```
- 比例项：`amount_i = floor(orderAmount * bp_i / 10000)`；固定项直接取；**剩余余数归优先级最高的主收款方**（参数 `split.remainderToTopPriority=true`）。
- **强约束：`Σ amount_i === orderAmount`（BigInt 精确相等），否则抛错拒绝**（AC-12 反面目标）。
- 交易成功后 `pay_split_record` 逐收款方落库 + 分账应付凭证（Σ借=Σ贷）：
```
借 用户可用(商户) amount_total / 贷 分账应付-各收款方 amount_i（逐条） 
```
- 原交易凭证只增不改；分账为独立凭证（AC-14）。

### 5.4 结算 `service/settlement.ts`（AC-13/AC-14）

`generate(receiverId, periodStart, periodEnd)`：聚合 `pay_split_record(settleStatus=待结算)` → 生成 `pay_settlement`（receivable/已结算/待结算/手续费）+ `pay_settlement_item`；`export(settlementNo)` 出 CSV/Excel。
结算打款：资金层优先 Creem Revenue Splits（`extraConfig.revenueSplit=true` 时向渠道下发），平台侧补足；凭证：
```
结算确认：借 分账应付 amount / 贷 结算待付 amount
打款完成：借 结算待付 amount / 贷 渠道在途资产 amount
```

### 5.5 对账 `service/recon.ts`（AC-15/AC-16）

- `pullBill(channelCode, date)`：`fetchBill` → 入 `pay_recon_bill`。
- `match(batchId)`：按 `channelOrderNo` / `orderNo` 双向匹配内部 `pay_order`；金额一致=匹配；统计 `matchRate=bp`；差异入 `pay_recon_diff`（内部有渠道无/渠道有内部无/金额不一致）。自动匹配率目标 ≥98%，**差异全部入池**（不上浮覆盖）。
- `handleDiff(id, action)`：`补单`（生成补记凭证）/`冲正`（生成反向调整凭证，原分录不改）/`挂账`（标记挂起）。`先按阈值`：单笔 < 参数 `recon.autoThresholdUsd` 可自动补记留痕，≥ 强制人工。
- `dailyTrialBalance()`：校验全账 `Σ借===Σ贷` 且逐账户平衡，不平衡写告警（页面常驻 alert）。

### 5.6 风控合规 `service/risk.ts`（AC-17/AC-18）

- `check({ merchantId, amount, currency, kycLevel, receiver })`：KYC 分级限额（单笔/日/月累计）+ 黑名单（商户/收款方/证件）→ 返回 `{ pass, action, hitRules }`；命中写 `pay_risk_event`。
- 敏感数据：密钥/证件/银行账号用 `CryptoUtil.encrypt`（AES-256-GCM）；展示 `mask`；**PAN/CVV 绝不落库/落日志**（订单只存 `channelToken` / `maskedLast4`，AC-18）。
- 审计：关键操作（审核/冲正/调账/密钥变更）经 `AuditService.record()` 写 `pay_audit`（before/after 脱敏），可导出。

---

## 6. API 设计

### 6.1 后台 admin（`@CoolController`，自动前缀 `/admin/pay/<controller>`）

统一 `BaseController.ok(data)` / `fail(message)` 返回 `{ code, message, data }`。均 `@Provide() @CoolController({ api:[...], entity, service? })`，不重写 add/update/delete/page。

| 控制器 | api | pageQueryOp / 自定义 | 说明 |
|---|---|---|---|
| `currency.ts` | add/delete/update/info/list/page | fieldEq:['status'] | 币种 CRUD |
| `channel.ts` | add/delete/update/info/list/page | fieldEq:['type','status']; `POST /test`（连通性测试，密钥脱敏回显） | 渠道 CRUD + 即时生效提示 |
| `account.ts` | info/list/page | fieldEq:['accountType','ownerType','currency']; `POST /adjust`（调账，二次确认+审计） | 账户只读 + 调账 |
| `order.ts` | info/page | fieldEq:['type','status','merchantId','channelCode']; `GET /detail`（含凭证链） | 订单列表 + 详情 |
| `withdraw.ts` | info/page | fieldEq:['reviewStatus','merchantId']; `POST /approve` `POST /reject` `POST /requery` | 提现审核 |
| `split_rule.ts` | add/delete/update/info/list/page | `POST /validate`（实时合计校验 Σ=订单金额/比例和） | 分账规则 |
| `settlement.ts` | info/page | fieldEq:['receiverId','status']; `GET /export` | 结算单 + 导出 |
| `recon.ts` | info/page | fieldEq:['channelCode','status']; `POST /pull` `POST /match` `GET /diff` | 对账中心 |
| `recon_diff.ts` | info/page | fieldEq:['handleStatus','diffType']; `POST /handle`（补单/冲正/挂账） | 差错池 |
| `risk.ts` | add/delete/update/info/list/page | 同时管 `pay_risk_rule` 与 `pay_blacklist`（两个子接口 `/rule` `/blacklist`） | 风控合规 |
| `audit.ts` | info/list/page | fieldEq:['action','targetType']; `GET /export` | 审计日志 |
| `dashboard.ts` | — | `GET /overview`（交易量/成功率/手续费收入） | 概览 |

### 6.2 开放 API（`controller/app/open.ts`，路径 `/app/pay/open/*`）

免后台 JWT，但需 **API Key + 签名**（`middleware/sign.ts`）。Header：`X-Api-Key / X-Timestamp / X-Nonce / X-Sign`，签名 `HMAC-SHA256(secret, method + path + timestamp + nonce + rawBody)`；`nonce` Redis 防重放（TTL 5min）；`X-Api-Key` 前缀查 `pay_api_key`、比对 `keyHash`，已禁用/过期拒绝。

| 方法 | 路径 | 入参（关键） | 返回 |
|---|---|---|---|
| POST | `/app/pay/open/deposit` | requestNo, merchantId, amount, currency, returnUrl | orderNo, payUrl, status |
| POST | `/app/pay/open/withdraw` | requestNo, merchantId, amount, currency, receiver | orderNo, status |
| POST | `/app/pay/open/transfer` | requestNo, fromMerchantId, toMerchantId, amount, currency | orderNo, status |
| POST | `/app/pay/open/refund` | requestNo, orderNo, amount, reason | orderNo, status |
| GET | `/app/pay/open/query` | orderNo 或 bizNo | order 详情 + 凭证链摘要 |

**统一错误码**：`401` 未授权/签名错、`403` 无权限、`404` 不存在、`422` 参数校验、`429` 限流、`500` 内部错、`502` 渠道错、`504` 渠道超时。swagger 由 `/swagger` 自动生成（`cool.eps`）。

### 6.3 回调 `controller/app/webhook.ts`

`POST /app/pay/webhook/:channel` —— 免平台鉴权（`@CoolTag(TagTypes.IGNORE_TOKEN)`），**靠渠道验签**；`rawbody` 保留原文，验签 + `dedupeKey` 去重后入队；立即返回 `{ code:0 }`（异步处理，P95<2s）。

---

## 7. 前端拆分与状态管理

### 7.1 页面（13 屏，对应 DESIGN §1 IA）
见 §1.2；均为「搜索区 + 工具栏 + 表格 + 分页」四段式（`cl-crud` 骨架），详情用右侧 `el-drawer`（640px）。

### 7.2 组件拆分（复用，避免重复）
`money-cell.vue`（金额 tabular 右对齐）、`status-tag.vue`（规范状态徽标，DESIGN §4.2 映射）、`credential-chain.vue`（凭证链只读）、`split-rule-editor.vue`（分账编辑 + 实时合计校验条）、`recon-diff-drawer.vue`（差错处置）。

### 7.3 状态管理
- 数据层统一走 `useCool().service.pay.<controller>`（后端 eps 自动生成），CRUD 用 `useCrud/useTable/useUpsert`（`@cool-vue/crud`）。
- 无自建全局 store；页面内局部 `reactive` 管筛选/选中；跨页无共享状态需求。
- 导出类走后端接口，异步任务用 `el-message` 提示下载入口。

### 7.4 关键交互（照 DESIGN §0/§2）
金额一律 `tabular-nums` + 千分位 + 币种后缀；状态徽标圆点+文本（不只靠颜色）；分账校验条差额≠0 禁用保存；危险操作二次确认（确认键非默认焦点）；已终态记录按钮 disabled；错误不吞（显示错误码 + traceId）。

---

## 8. 关键实现点与边界（edge cases）

- **精度**：只用 BigInt/字符串；禁止 `parseFloat` 做金额运算；手续费向下取整、余数归平台。
- **事务边界**：`LedgerService.post` 单事务；编排服务的状态更新与记账分开（先记账成功再改订单状态，或同事务），避免“记账成功但订单没更新”。
- **并发**：余额靠条件更新 + `affected` 判断；幂等靠唯一索引插入竞态兜底；账户创建靠 `uk_acct`。
- **重复支付**（AC-9）：渠道侧同一订单两笔款 → 对账识别 → 入差错池处置，**不重复入账**。
- **退款**：反向凭证，校验原单成功且可退金额充足。
- **负余额**：任何 available 扣减 `WHERE available >= amt`，绝不透支。
- **熔断/时区**：熔断 Redis 计数；对账切日 UTC（参数 `recon.timezone=UTC`，cron T+1）。
- **敏感数据**：`secretConfig`/证件/银行账号 AES 密文；API Key 仅存 `sha256` + `keyPrefix`；PAN/CVV 零落地；日志禁打敏感字段。
- **8.x 规范**：无外键、`dict` 写法、字段驼峰、接口路径单层驼峰、`@Provide()` Controller 不加 `@Provide`（除自定义注入按 8.x 骨架）、`pageQueryOp` 多表必写 `select`。
- **配置化参数**：`split.remainderToTopPriority`、`recon.autoThresholdUsd=50`、`settlement.cycle=T+1`、`withdraw.manualReviewUsd=1000`、`channel.circuitBreakerFails` 全部落 `base sys param` 或 `modules/pay/config.ts`，不硬编码。

---

## 9. 测试策略

- **单元测试（jest，`cool-admin-midway/test/pay/*.spec.ts`）**——针对纯逻辑，mock Repository，无需真实 DB：
  - `ledger.spec.ts`：借贷不平衡拒绝不落库；余额不足条件更新 `affected=0` 拒绝；日终 `Σ借===Σ贷` 且 `balance=期初+Σentries`（AC-1/AC-3/AC-22）。
  - `idempotency.spec.ts`：三层重复只处理一次并返回首笔结果（AC-2/AC-22）。
  - `money.spec.ts`：整数最小单位换算无尾差（AC-4）。
  - `split.spec.ts`：比例/固定混合，`Σ===orderAmount`，余数归最高优先级（AC-12）。
  - `channel.spec.ts`：Creem 状态归一映射、验签正反例（AC-6/AC-7）。
- **前端**：`pnpm type-check` + `eslint src/modules/pay` 通过（AC-21）。
- **门禁**：`npm run lint` 通过、`npm run dev` 无建表报错（AC-21）。
- **接口联调**：开放 API 充值/查询在沙箱跑通（AC-8/AC-20）；后台各页 CRUD/审核/对账操作可用（AC-19）。

**验证脚本**（供 QA/验收复用）：
```bash
cd cool-admin-midway && npm run lint
cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json
cd cool-admin-midway && NODE_ENV=unittest npx jest test/pay --silent
cd cool-admin-vue && pnpm type-check
cd cool-admin-vue && npx eslint src/modules/pay
curl -s -X POST http://127.0.0.1:8001/app/pay/open/deposit -H 'X-Api-Key: <key>' -H 'X-Sign: <sig>' -d '{"requestNo":"r1","merchantId":"m1","amount":"100.00","currency":"USD"}'
```

---

## 10. 任务拆分（按文件边界 · 可并行）

> 无预派发任务清单，以下为可按文件边界并行的开发任务；`files` 互斥即可并行，`reads` 只读不阻塞并行、但用于**依赖排序**（下游任务必须在 reads 里列出上游产物文件）。

| # | 任务 | files（修改） | reads（依赖） |
|---|---|---|---|
| T1 | 实体与模块地基 | `modules/pay/config.ts`, `modules/pay/db.json`, `modules/pay/entity/_transformer.ts` + 全部 `entity/*.ts`（22 个） | `modules/base/entity/base.ts` |
| T2 | 基础工具与横切服务 | `service/money.ts`, `service/crypto.ts`, `service/idempotency.ts`, `service/account.ts`, `service/audit.ts` | `entity/*` |
| T3 | ★复式记账内核 | `service/ledger.ts` | `entity/*`, `service/money.ts`, `service/idempotency.ts` |
| T4 | 渠道适配层 | `service/channel/base.ts`, `service/channel/registry.ts`, `service/channel/creem.ts` | `entity/channel.ts`, `service/crypto.ts` |
| T5 | 充值/提现编排 | `service/deposit.ts`, `service/withdraw.ts` | `service/ledger.ts`, `service/channel/registry.ts`, `entity/order.ts`, `entity/withdraw.ts`, `service/risk.ts` |
| T6 | 分账与结算 | `service/split.ts`, `service/settlement.ts` | `service/ledger.ts`, `entity/split_rule*.ts`, `entity/split_record.ts`, `entity/settlement*.ts` |
| T7 | 对账与差错 | `service/recon.ts` | `service/ledger.ts`, `entity/recon_*.ts`, `service/channel/registry.ts` |
| T8 | 风控 | `service/risk.ts` | `entity/risk_rule.ts`, `entity/blacklist.ts`, `entity/risk_event.ts` |
| T9 | 后台控制器 + 菜单 | `controller/admin/*.ts`（12 个）, `menu.json` | `service/*` |
| T10 | 开放 API + 回调 + 定时任务 | `controller/app/open.ts`, `controller/app/webhook.ts`, `middleware/sign.ts`, `middleware/rawbody.ts`, `service/openapi.ts`, `schedule/compensate.ts`, `schedule/recon.ts`, `schedule/settlement.ts` | `service/deposit.ts`, `service/withdraw.ts`, `service/recon.ts`, `service/settlement.ts` |
| T11 | 前端 13 屏 + 组件 | `src/modules/pay/**`（views 13、components 5） | 后端 eps 契约（§6） |
| T12 | 单测 + git 收尾 + 自检 | `test/pay/*.spec.ts`, `.gitignore`(根) | 全部 |

**git 动作（PRD 工程约束，落实在 T12）**：
- 从 `main`（提交 `9670558`）派生/确认特性分支 `feat/pay-middle-platform` 开发，**不改 `main` 与其它分支**；不得在 `main` 上提交。
- 工作区现有未提交 `?? docs/teamflow/`（本需求产物夹）随特性分支一并提交。
- **根 `.gitignore` 审计**（当前仅 `docker-data`，需补齐 Node/TS + pnpm 噪声）：`node_modules/`、`dist/`、`build/`、`coverage/`、`*.tsbuildinfo`、`.env`、`.env.*.local`、`logs/`、`cache/`、`public/uploads/*`、`.idea/`、`.DS_Store`、`dist-ssr/`、`.vite/`、`vite.config.ts.timestamp*`、`.env*.local`；复核两个子项目 `.gitignore` 不遗漏不冲突。

**自检（T12，交付自检，不写 QA 报告）**：跑通 §9 验证脚本，修掉发现的问题即可。

---

## 11. AC 覆盖映射

| AC | 落点 |
|---|---|
| AC-1 / AC-3 / AC-4 | `service/ledger.ts`（平衡校验/条件更新/整数 BigInt），`service/money.ts` |
| AC-2 | `service/idempotency.ts`（三层） |
| AC-5 / AC-6 / AC-7 | `service/channel/*`（接口/归一/验签），`controller/app/webhook.ts`, `middleware/rawbody.ts` |
| AC-8 / AC-9 | `service/deposit.ts`, `schedule/compensate.ts` |
| AC-10 / AC-11 | `service/withdraw.ts`, `controller/admin/withdraw.ts` |
| AC-12 / AC-14 | `service/split.ts` |
| AC-13 / AC-14 | `service/settlement.ts`, `controller/admin/settlement.ts` |
| AC-15 / AC-16 | `service/recon.ts`, `controller/admin/recon_diff.ts`, `schedule/recon.ts` |
| AC-17 / AC-18 | `service/risk.ts`, `service/crypto.ts`, `service/audit.ts` |
| AC-19 | `controller/admin/*`, `src/modules/pay/views/*`, `menu.json` |
| AC-20 | `controller/app/open.ts`, `middleware/sign.ts`, `service/openapi.ts` |
| AC-21 | 8.x 规范（无外键/dict/驼峰），门禁脚本 |
| AC-22 | `test/pay/*.spec.ts` |

---

## 12. 承接 PRD 待澄清（按 openQuestions 默认值实现，均可配置）

分账余数归最高优先级主收款方；对账差异 < 50 USD 自动补记、≥ 人工；结算 T+1；提现 < 1000 USD 自动、以上人工复核；对账 UTC 切日 T+1 拉单。上述阈值与口径落 `modules/pay/config.ts` + `base sys param`，上线前按 Creem 实际能力与合规结论校准，代码不改。Creem 本地钱包/Revenue Splits 覆盖不足处，`CreemAdapter` 内降级为平台侧账务拆分 + 补结算（`extraConfig.revenueSplit` 开关）。
