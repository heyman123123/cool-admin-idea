# AI 中台对外售卖：计费与多租户方案（v1 设计稿）

> 状态：设计稿，待确认「预付 / 后付」与「结算币种」后进入实现。
> 已落地的基础：`ai_model.priceIn / priceOut`（USD per 1K tokens）、`ai_usage_log.cost`（每次调用成本）。

## 1. 结论先行

- **推荐预付制**：客户先充值到团队余额，调用时按量扣减，余额不足直接 402。跨境客户更容易接受、也无坏账。
- **金额全部用整数最小单位**：余额存 `bigint`，单位 **微美元（1e-6 USD）**。单价 0.15 USD/1M tokens 也能精确到 0.00000015 USD × 1000 tokens，不丢精度。
- **扣费必须幂等**：以 `requestId` 为幂等键，重试不重扣。
- **扣费与账单分离**：`ai_billing_log` 记流水（不可变），`ai_invoice` 按月汇总出账。

## 2. 数据模型

### 2.1 扩展 `ai_team`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| balance | bigint | 可用余额（微美元），默认 0，**允许为负**（并发透支兜底） |
| creditLimit | bigint | 授信额度（微美元），默认 0；后付客户用 |
| billingMode | tinyint | 1 预付 / 2 后付，默认 1 |
| currency | varchar(8) | 结算币种，默认 USD |
| priceLevel | varchar(20) | 价格档位（standard / vip），用于差异化报价 |

### 2.2 新增 `ai_billing_log`（只追加，不修改）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | int PK | |
| teamId | int | 团队 |
| requestId | varchar(64) UNIQUE | 幂等键（消费流水用它，充值流水用 `topup:<单号>`） |
| bizType | tinyint | 1 消费 / 2 充值 / 3 退款 / 4 调账 / 5 赠送 |
| amount | bigint | 变动额（微美元），消费为负 |
| balanceAfter | bigint | 变动后余额（对账锚点） |
| modelName | varchar(100) | 消费时记录 |
| promptTokens / completionTokens | int | 消费时记录 |
| unitPriceIn / unitPriceOut | decimal(12,6) | **下单时快照单价**，改价不影响历史 |
| refNo | varchar(64) | 外部单号（支付渠道流水号） |
| operatorId | int | 调账/退款的操作人 |
| remark | varchar(255) | |

> 关键点：`unitPriceIn/Out` 必须快照，否则调价会让历史账单无法复算。

### 2.3 新增 `ai_invoice`（月结账单）

| 字段 | 说明 |
| --- | --- |
| teamId + period(YYYY-MM) UNIQUE | 一团队一月一张 |
| amount | 本期消费合计（微美元） |
| status | 1 待确认 / 2 已确认 / 3 已开票 / 4 已付 |
| pdfUrl / invoiceNo | 发票文件与编号 |

## 3. 扣费流程

```
请求进入
  → 鉴权 Key
  → 读团队余额（Redis 缓存 5s，miss 回源 DB）
  → 余额 <= 0 且 billingMode=预付 → 402 insufficient_quota（不调上游）
  → 预估本次最低消耗（prompt 估算 × 单价）→ 余额 < 预估 → 402
  → 调上游
  → 拿到 usage → 计算 cost → 原子扣减
```

原子扣减 SQL（防并发超扣的兜底）：

```sql
UPDATE ai_team
SET balance = balance - :cost
WHERE id = :teamId
  AND (billingMode = 2 OR balance + creditLimit >= :cost);
-- affectedRows = 0 表示余额不足，落一条失败流水并告警
```

流水写入用 `INSERT ... requestId` 唯一索引幂等，重复直接忽略。

## 4. 对外接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/v1/dashboard/billing/subscription` | 当前余额、本月已用、硬限额（OpenAI 兼容） |
| GET | `/v1/dashboard/billing/usage?start_date&end_date` | 按日用量（美分，OpenAI 兼容口径） |
| GET | `/v1/dashboard/billing/invoices` | 月度账单列表 |
| POST | `/admin/ai/team/recharge` | 后台充值（需 `ai:team:recharge` 权限） |
| POST | `/admin/ai/team/adjust` | 调账（需审批痕迹） |

## 5. 计费边界（容易漏的钱）

1. **流式请求必须回传 usage**：上游要带 `stream_options: { include_usage: true }`，否则 completionTokens=0，白送。
2. **兜底换渠道的中间尝试**：上游已计费但失败，平台侧目前不计成本 → 毛利被低估。建议在 `runNonStream` 的 catch 里对**已产生 tokens 的失败尝试**再记一条 `status=0, cost>0` 的明细。
3. **图片/语音按次计价**：`capability=image/asr/tts` 不走 token 公式，改用 `pricePerCall`，在 `calcCost` 里分支。
4. **缓存命中**：若接 Anthropic prompt caching，cached tokens 单价不同，usage 里要区分 `cache_read_input_tokens`。
5. **测试调用**：`isTest=1` 不计费（但要计入成本核算，用于渠道 ROI）。
6. **负余额宽限**：并发场景允许瞬时负值，超过 `creditLimit` 后强制 402，并在后台标红。

## 6. 验收标准（QA 可执行）

- AC-1 同一 `requestId` 重复提交 10 次，`ai_billing_log` 只有 1 条消费流水。
- AC-2 并发 50 个请求同时打同一余额 1 USD 的团队，扣减总额不超过 1 USD + creditLimit。
- AC-3 把模型单价从 0.5 改到 5，历史流水 `unitPriceIn` 不变，重算账单金额不变。
- AC-4 流式请求完成后 `cost > 0`（验证 usage 透传）。
- AC-5 余额 0 的预付团队调用返回 `402 insufficient_quota`，且**不产生**上游请求（看渠道日志）。
- AC-6 报表按日汇总的 `sum(cost)` 与 `ai_billing_log` 消费流水合计一致（分不差）。

## 7. 实施顺序

1. 建表 + 实体（0.5 人日）
2. 充值/调账/余额查询 + 后台页面（1.5 人日）
3. 扣费接入网关 + 幂等 + 并发测试（1.5 人日）
4. 月结账单 + 导出 CSV（1 人日）
5. 对账脚本（余额 = 流水累计）作为上线门禁（0.5 人日）

## 8. 待确认

- 预付还是后付？（影响是否需要授信、发票流程）
- 币种只做 USD，还是要支持 CNY 双币种展示？
- 是否给新客户送免费额度（如 1 USD 试用）？

## 日汇总的耗时与历史回填

`ai_usage_daily` 新增 `durationMs`（当日耗时合计），报表 `avgDuration = durationMs / requests`，
不再恒为 0。

历史补数：`POST /admin/ai/report/rollup {from, to}`，逐日覆盖重算（幂等），单次上限 60 天；
不传 `from/to` 时仍按 `{date}` 或「昨天」单日汇总。
