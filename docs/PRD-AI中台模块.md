# PRD · AI 中台模块（内部统一 AI 网关）

| 项 | 内容 |
|---|---|
| 文档版本 | v1.1 |
| 状态 | 待评审（Draft） |
| 目标系统 | cool-admin 8.x 全栈（`cool-admin-midway` + `cool-admin-vue`） |
| 涉及模块 | 后端新增 `ai` 模块；前端新增 `src/modules/ai` |
| 技术基线 | Midway.js(Koa) / TypeORM 0.3.20 / MySQL / Redis；Vue3 + Element Plus + `@cool-vue/crud` |
| 使用范围 | **仅公司内部团队使用**（非对外商业化、非卖给外部客户） |
| 容量量级 | 按**每月约 1000 人**使用设计（见第 13 节） |
| 一句话目标 | 让内部各团队**共用一套统一网关接入多家大模型，密钥集中托管、按团队/成员分发并归属统计，用现有 OpenAI SDK 直达原生 `/v1` 接口，用量算得清、供应商可切换、故障有兜底** |
| 需求原话 | 「我要搭建一个 AI 中台模块，可以接入不同的 apikey 提供给我的客户使用 ai。」 |

> 说明：本 PRD 所有实体字段、接口、路由、页面路径均按本仓 `AGENTS.md` / `.cursor/rules` 的 cool-admin 8.x 写法给出，可直接落到代码。凡标 **〔待定〕** 的是尚未确认项，集中在第 18.2 节「开放问题」。

---

## v1.1 变更记录（相对 v1.0）

> v1.0 按「对外商业化 SaaS」设计（客户/计费/余额/支付/多租户）。经 5 条决策确认后，v1.1 把范围**大幅收窄为「公司内部统一 AI 网关 + Key 分发与用量统计中台」**。具体改动：

| # | 变更点 | v1.0 | v1.1 | 为什么 |
|---|---|---|---|---|
| 1 | 用途 | 对外商业化卖给外部客户 | **内部团队使用** | 决策①：只服务公司内部，不对外售卖 |
| 2 | 角色概念 | 「客户 customer」 | 改为「**团队 team / 成员 member**」，成员可挂框架已有 `base_sys_user` | 决策①④：内部组织形态 |
| 3 | 数据模型 | `ai_customer`、`ai_billing`、`ai_account` | **删除客户/计费/账户**，新增 `ai_team` + `ai_member`；Key 增加 `teamId/memberId` 归属 | 决策②④：不计费，但要按人/团队统计归属 |
| 4 | 用量字段 | 含 cost/售价/毛利率 | `ai_usage_log` **只保留 tokens、请求数、维度、时间**（+ 多模态非 token 口径） | 决策②：不算钱，只算用量 |
| 5 | 对外接口 | `/open/ai/gateway/chat` | **原生 `/v1/chat/completions`（含 SSE）** 作为核心对外路径，补 `/v1/embeddings`、`/v1/models` | 决策③：直接对接现有 OpenAI SDK |
| 6 | 多租户 | 可选开启 `tenantId`（客户=租户） | **不考虑多租户**，单租户内部系统；归属靠 `teamId/memberId` | 决策④ |
| 7 | 计费相关 | 余额扣费/充值/支付/开票/账单 | **全部删除**；后台只保留内部运营管理 | 决策② |
| 8 | 权限矩阵 | 超管/运营/财务/客户管理员 | 改为内部角色：**超管 / 接入管理员 / 团队负责人 / 普通成员 / 系统任务** | 决策①④ |
| 9 | 容量/性能 | 无 | **新增第 13 节「每月千人级估算」** | 决策⑤ |
| 10 | 多模态 | 列为 P2 一句话 | **独立第 14 节**：范围/协议/存储/统计口径 | 决策⑤ |
| 11 | 里程碑 | M1~M6（含计费闭环） | 重排为 **M1 网关+Key+用量+原生 chat；M2 路由/熔断/统计报表/多模态** | 决策收窄后重排 |

> 保留的 v1.0 优点：厂商/渠道/模型/路由的分层模型、Key 两类分治的加密策略、路由熔断与高可用设计、cool-admin 8.x 的落地写法。

---

## 1. 背景与要解决的问题

### 1.1 用户问题（Opportunity）

公司内部多个团队都在各自接大模型 API（写文案、做客服、跑批、代码补全、做多模态等）。当前没有统一入口，导致四类问题：

- **Key 分散、成本不透明**：每个团队各自去厂商官网申请 Key、各自硬编码 / 放各自配置里。到底谁在用、哪个团队用了多少 token、哪家供应商更划算，全公司**没有一本总账**。
- **换供应商麻烦**：业务代码里写死了某家模型名与 SDK 接入方式，一旦要换厂商（价格、稳定性、合规、断供）就得**每个项目改代码重新联调**。
- **没有统一用量统计与归属**：无法回答「本月哪个团队/哪个人/哪个模型消耗最多」，也无法为内部成本分摊、预算管控提供依据。
- **缺统一限流与兜底**：某家厂商限流或宕机时，各团队调用直接失败，没有统一的重试、熔断、切换与告警。

> 一句话：**团队要的是「接得快、用得统」；公司要的是「算得清（用量）、换得动、有兜底」。** 这两者需要一个中间层来承接——这就是内部 AI 中台。

### 1.2 证据 / 假设 / 偏好（显式分开）

- **证据**：
  - 代码库现状：`cool-admin-midway/src/modules/` 仅 `base / dict / plugin / recycle / space / swagger / task` 七个模块，无 AI 相关实体或服务（已核对目录）。
  - 依赖现状（`cool-admin-midway/package.json`）：已内置 `axios@^1.8.4`（调上游厂商 API 够用）、`cache-manager-ioredis-yet`（Redis 限流/计数够用）、`cron@^4.1.3` 与 `modules/task`（定时任务够用）、`@midwayjs/upload` 与 `plugin` 上传（多模态素材够用）、`uuid`（请求 ID 够用）。**无需新增重型依赖即可实现 P0。**
  - 框架能力：`modules/base/entity/sys/user.ts` 已有 `BaseSysUserEntity`（成员可挂 `userId`）；`@CoolTag(TagTypes.IGNORE_TOKEN)` 支持免登录路由（网关自建 Key 鉴权）；`recycle` 软删除；`swagger` 接口文档。
- **已确认的决策（权威）**：
  - **用途**：内部团队使用，不对公司外卖。
  - **计费**：不做余额扣费、售价、毛利、账单、支付、开票。**保留用量统计**（token 用量、调用次数、按人/Key/模型/团队的报表）。
  - **对外路径**：必须提供**原生 `/v1/chat/completions`（OpenAI 兼容）**，团队用现有 OpenAI SDK 可直接调。
  - **租户**：不考虑多租户；自定义生成 Key 发给内部团队/成员，用 Key 做使用统计与归属。
  - **多模态**：可纳入规划（图像/语音等），容量按每月约千人设计。
- **偏好**：优先「统一网关 + 模型别名」而非「直连转发」；优先「配置化接入新厂商」而非「写死适配代码」。

### 1.3 为什么是「中台」而不是「让各团队自己申请 Key」

| 方案 | 团队体验 | 用量可统计 | 换供应商 | Key 安全 | 结论 |
|---|---|---|---|---|---|
| A. 各团队各自申请 Key（现状） | 差，每家对接一次 | 否，账散在各处 | 要各项目改代码 | 差，散了 | 否 |
| B. 统一转发（每厂商写死） | 中 | 部分 | 要改后端代码 | 中 | 过渡 |
| **C. 内部 AI 中台（本 PRD）** | **好，一套 /v1 接口一个 Key** | **是，按团队/成员/模型统一统计** | **配置化切换** | **好，Key 集中加密托管** | **采用** |

> **决策 D1（定位）**：AI 中台 = **内部统一 AI 网关 + Key 分发与用量统计中台**。对外只暴露「平台自己的模型名 + 平台自己的 Key」，厂商与真实 Key 对使用者不可见。代价是平台承担**上游稳定性风险**，由第 12 节的路由/熔断设计来兜底。

---

## 2. 目标与成功指标

### 2.1 目标（Outcome，不是功能清单）

1. **接得快**：新增一个厂商/一把 Key 以「配渠道 + 填 Key + 登记模型」为主，**≤ 半天**，尽量不改代码。
2. **用得统**：成员拿一个平台 Key，用 OpenAI SDK 指向网关即可调，**换上游不改调用方代码**；入口统一为原生 `/v1`。
3. **算得清（用量）**：每次调用都有 token 用量与请求数可追溯，**能按团队/成员/Key/模型出统计报表**，统计准确率误差 < 0.1%。
4. **可换供应商**：改路由/渠道即可切换上游，**调用方无感**。
5. **有兜底**：单渠道故障时自动重试/切换到同类渠道，尽量让调用方无感。

### 2.2 成功指标（建议基线，待埋点后校准）

| 指标 | 定义 | 目标 |
|---|---|---|
| 接入提效 | 新增一家厂商（渠道+模型+路由）耗时 | ≤ 4 小时（配置为主） |
| 网关可用性（平台侧，不含上游） | 网关自身 2xx+业务错误可返回比例 | ≥ 99.9% |
| 用量统计准确率 | 报表汇总 vs 明细汇总的 token/次数一致率 | 误差 ≤ 0.1% |
| 拦截准确率 | 超限/超配额被正确拦截比例 | 100%，且无错杀 |
| 故障自愈率 | 单渠道故障时自动转移成功的请求占比 | ≥ 95% |
| 原生兼容 | 现有 OpenAI SDK 零改造调 `/v1/chat/completions` 成功率 | 100%（非流式/流式均通） |
| 采纳度 | 内部接入团队数 / 成员活跃数 | 上线 2 个月覆盖主要团队 |

---

## 3. 范围

### 3.1 本期做（In Scope）

- **厂商/渠道接入**：多厂商、多渠道（一厂商可挂多把 Key / 多账号），厂商 Key 加密托管。
- **统一对外网关**：**原生 `/v1/chat/completions`（含流式 SSE）为核心**，辅以 `/v1/embeddings`、`/v1/models`；OpenAI 兼容请求体。
- **平台 Key 管理**：为内部团队/成员生成 Key，按 Key 限制可用模型/token 额度/RPM/RPD/IP；Key 带 `teamId/memberId` 归属。
- **团队与成员管理**：团队、成员（可挂框架 `base_sys_user`）、团队负责人。
- **限流与配额**：token 上限（可选）+ 每分钟/每天请求数 + 并发。
- **模型路由**：逻辑模型名 → 渠道池，支持优先级/加权轮询/最快响应/随机，失败重试与故障转移、熔断。
- **用量统计**：调用明细、按团队/成员/Key/模型/渠道/时间聚合的报表与概览大盘。
- **后台管理页面**：厂商、渠道、模型、路由、团队与成员、Key 发放、用量统计报表、概览大盘、审计日志。
- **审计**：全部调用留 `requestId`，可检索排障。

### 3.2 本期不做（Out of Scope，且是明确决定）

| 不做 | 原因 | 什么条件下重议 |
|---|---|---|
| 计费 / 余额扣费 / 售价 / 毛利 / 账单 | 决策②：内部使用，不算钱 | 若将来需要内部成本分摊到金额，再基于厂商成本单独立项 |
| 支付 / 在线充值 / 开票 | 内部无交易 | 不适用（内部） |
| 多租户（框架 `tenantId` 强隔离） | 决策④：单租户内部系统 | 若将来要独立部署给外部机构 |
| 客户自助门户 | 内部无需对外门户，运营统一发 Key | 若团队量大需要自助领 Key（列入开放问题） |
| 自研/微调模型训练平台 | 与「接入与分发」是两码事，投入极大 | 有模型定制需求单独立项 |
| Agent / RAG / 知识库编排 | 属于上层应用，可基于本网关再建 | 有明确内部场景单独立项 |
| Prompt 模板管理平台 | 非调用链路必需 | P2，视诉求 |
| 图像生成 / TTS / ASR 全量支持 | 先聚焦 Chat + Embedding 主线 | **P1/P2 规划，见第 14 节** |

---

## 4. 角色与核心用户故事

| 角色 | 能做什么 | 关键约束 |
|---|---|---|
| 超管 `admin` | 全部操作 | 框架超管默认全权限 |
| 接入管理员 | 管厂商、渠道（Key）、模型、路由、团队与成员、Key 发放、看用量 | 渠道 Key 脱敏可见，不导出明文 |
| 团队负责人 | 看本团队及成员的 Key 与用量 | 只能看 `teamId` 属于自己团队的数据 |
| 普通成员 | 用平台 Key 调 `/v1` 接口 | 通常无后台登录；如需登录，只看自己 Key 与用量 |
| 系统（定时任务） | 渠道健康检查、用量归档、聚合统计、告警 | 后台运行，异常告警 |

**用户故事（示例）**
- 作为**接入管理员**，我想在后台填一家新厂商的 BaseURL 和 3 把 Key，配好模型和路由，10 分钟内让团队可用，而不必发版。
- 作为**接入管理员**，我想给「数据团队 / 张三」发一个 Key，限定只能用 `deepseek-chat` 和 `gpt-4o-mini`、每分钟 60 次，防止被刷爆，并能按人统计用量。
- 作为**普通成员**，我想把 `base_url` 指向网关、填一个 Key，就能用现有 OpenAI SDK 跑通 `chat.completions.create`，不用关心背后是哪家模型。
- 作为**团队负责人**，我想看本团队本月每人、每模型的 token 用量和调用次数，用于内部预算与成本分摊沟通。
- 作为**值班同学**，当某渠道 Key 额度耗尽/被限流时，我想看到告警并一键停用，系统也能自动切到备用渠道。

---

## 5. 术语与概念对齐（避免「Key」歧义）

> 「接入不同的 apikey」里的 Key 和「发给成员的 Key」是两类，必须分清：

| 术语 | 英文 / 表 | 含义 |
|---|---|---|
| 厂商 | Provider / `ai_provider` | 大模型服务商，如 OpenAI、Azure OpenAI、Anthropic、通义千问、DeepSeek、智谱、月之暗面、Ollama 本地 |
| **渠道（上游 Key）** | Channel / `ai_channel` | 厂商下的**一条具体接入**：一把（或一组）**厂商 API Key** + BaseURL + 支持的模型。这是「接入不同 apikey」的落点 |
| 模型（逻辑名） | Model / `ai_model` | 平台**对外**的模型契约名（如 `gpt-4o`、`deepseek-chat`），成员只认它；内部再映射到渠道真实模型 |
| 路由 | Route / `ai_route` | 一个逻辑模型 → 选哪些渠道、按什么策略选 |
| 团队 | Team / `ai_team` | 内部团队，用量归属主体 |
| 成员 | Member / `ai_member` | 团队成员，可挂框架已有 `base_sys_user.userId`，用量的最细归属粒度 |
| **平台 Key（对外 Key）** | ApiKey / `ai_apikey` | 平台**发给团队/成员**的密钥（`sk-xxx`），用它调平台网关，并带 `teamId/memberId` 用于归属统计 |
| 用量 | Usage / `ai_usage_log` | 每次调用的明细（token/请求数/耗时/状态，**不含金额**） |

> 记忆：**厂商 Key 进「渠道」，成员 Key 进「apikey」。** 两者加密方式不同（见 7.3）。

---

## 6. 核心流程

### 6.1 接入一个新厂商（运营操作链）

```
建厂商(ai_provider) → 建渠道(ai_channel, 填加密Key/BaseURL/该渠道支持的模型)
   → 测试连通(自测) → 登记逻辑模型(ai_model) 并映射到渠道可用模型
   → 配路由(ai_route: 该模型走哪些渠道、策略) → 上架(对成员开放) → 发 Key 给团队/成员
```

### 6.2 一次成员调用链路（网关核心，务必准确）

```
成员/服务 POST /v1/chat/completions   Header: Authorization: Bearer sk-平台key
 1) 鉴权：sha256(key) → 查 ai_apikey（status=启用 且 未过期）；否则 401
        取出归属 teamId / memberId
 2) 权限：ipWhitelist 校验、allowedModels 校验；否则 403
 3) 限流：Redis 令牌桶（rpm / rpd / 并发）；超限 429
 4) 配额：apiKey.quotaLimit 若设，校验 usedQuota；否则 403（超 token 配额）
 5) 解析模型：model → ai_model（对成员开放 且 status=启用）；否则 404/403
 6) 路由：按 ai_route[modelName] 选一个健康渠道（优先级/权重/最快响应/随机，排除禁用/额度耗尽/熔断）
 7) 调上游：axios 调厂商（stream 时 responseType='stream'），协议按渠道协议适配/透传
 8) 流式：SSE 逐块写回 ctx.res，边写边累计 completion tokens
 9) 计量：结束后写 ai_usage_log(requestId 幂等)，累加 usedQuota；记录 teamId/memberId/apiKeyId/modelName
10) 失败：上游 5xx/超时 → 同请求换下一渠道重试（次数由 route.maxRetry），仍失败 502/504；并记熔断计数
```

> 说明：v1.1 **没有余额扣费**，第 4 步的拦截只剩「可选 token 配额」一道，逻辑比 v1.0 更轻。

### 6.3 关键决策（附理由）

- **D2（对外协议）**：对外网关优先 **OpenAI 兼容**，主路径为**原生 `/v1/chat/completions`**，请求体字段对齐 `model/messages/stream/temperature/max_tokens`。理由：成员用现成 OpenAI SDK 零改造接入，`base_url` 改一下即可。代价：需维护「平台逻辑模型 ↔ 渠道真实模型」映射与响应格式归一。
- **D3（模型解耦）**：`ai_model.name` 是对外契约，渠道真实模型名只存在 `ai_channel.models` 里。理由：换供应商时只改路由/渠道，**调用方代码不动**。
- **D4（统计口径）**：以 **token 用量 + 请求数** 为统计口径，**不做金额/售价/毛利**。理由：内部使用要的是「谁用了多少、哪个模型烧得多」，不是结算。多模态按非 token 口径（图片数/音频秒）单独记（见 14）。
- **D5（密钥两类分治）**：上游厂商 Key **可解密**（要用它去调厂商）→ 对称加密（AES-256-GCM，密钥来自环境变量）；平台对外 Key **不可逆** → 只存 `sha256` + 明文前缀用于展示定位（见 7.3）。理由：安全边界不同，绝不能混存明文。
- **D6（不做多租户）**：不叠加框架 `tenantId` 强隔离，单租户内部系统；用量归属靠 `teamId/memberId`。理由：决策④，内部系统无需租户隔离，省掉一层复杂度。

---

## 7. 信息架构与数据模型

> 遵循 `cool-admin-midway/AGENTS.md`：表名 `模块_业务`（`ai_xxx`），实体继承 `../../base/entity/base` 的 `BaseEntity`（自带 `id/createTime/updateTime/tenantId`），字段驼峰 + `comment`，可选项用 8.x `dict` 写法，**不使用** `@ManyToOne/@OneOfMany` 外键，关联靠 `xxxId` 逻辑关联。`tenantId` 列保留但恒为 `null`（不启用多租户）。

### 7.1 实体关系总览（无外键）

```
ai_provider 1 ──< ai_channel (providerId)        渠道承载厂商 Key
ai_model    1 ──< ai_route   (modelName)         逻辑模型 → 渠道池
ai_team     1 ──< ai_member  (teamId)            团队 → 成员
ai_team     1 ──< ai_apikey  (teamId)            团队 → 多把平台 Key
ai_member   0/1 ─< ai_apikey (memberId, 可空)    成员级 Key（空=团队级 Key）
ai_apikey   1 ──< ai_usage_log (apiKeyId)        每个 Key 的调用明细
ai_channel  1 ──< ai_usage_log (channelId)       每个渠道的调用明细
ai_team/member 1 ─< ai_usage_log (teamId/memberId)  用量归属
```

> 相对 v1.0：删除 `ai_customer / ai_billing_rule / ai_account_log`，新增 `ai_team / ai_member`；`ai_usage_log` 去金额字段。

### 7.2 实体字段（TypeORM 8.x 写法）

#### 7.2.1 厂商 `ai_provider`（`entity/provider.ts` → `AiProviderEntity`）
| 字段 | 类型 | 说明 |
|---|---|---|
| name | varchar(50) | 厂商名称 |
| code | varchar(50) 唯一 | 厂商标识，如 `openai`、`azure` |
| protocol | varchar(30) | 协议：`openai` / `azure` / `anthropic` / `gemini` / `ollama` / `custom` |
| baseUrl | varchar(255) nullable | 默认 BaseURL（渠道可覆盖） |
| docsUrl | varchar(255) nullable | 文档地址 |
| icon | varchar nullable | 图标 |
| status | tinyint dict ['禁用','启用'] default 1 | 状态 |
| orderNum | int default 0 | 排序 |
| remark | varchar nullable | 备注 |

```ts
import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/** AI-厂商 */
@Entity('ai_provider')
export class AiProviderEntity extends BaseEntity {
  @Column({ comment: '厂商名称', length: 50 })
  name: string;

  @Index({ unique: true })
  @Column({ comment: '厂商标识', length: 50 })
  code: string;

  @Column({ comment: '协议', length: 30, default: 'openai' })
  protocol: string;

  @Column({ comment: '默认BaseURL', length: 255, nullable: true })
  baseUrl: string;

  @Column({ comment: '文档地址', length: 255, nullable: true })
  docsUrl: string;

  @Column({ comment: '图标', nullable: true })
  icon: string;

  @Column({ comment: '状态', dict: ['禁用', '启用'], default: 1, type: 'tinyint' })
  status: number;

  @Column({ comment: '排序', default: 0 })
  orderNum: number;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
```

#### 7.2.2 渠道（上游 Key） `ai_channel`（`entity/channel.ts` → `AiChannelEntity`）—— 核心
> **一个渠道 = 一把（或一组）厂商 API Key 的一次接入**。同一厂商可建多个渠道（多 Key / 多区域 / 多账号），既满足「接入不同的 apikey」，也用于轮换与限流分摊。相对 v1.0：`models` 改为**模型名数组**（去掉成本价），`quotaUnit` 去掉「金额」。

| 字段 | 类型 | 说明 |
|---|---|---|
| providerId | int（索引） | 所属厂商 |
| name | varchar(50) | 渠道名称，如「OpenAI-主Key」「DeepSeek-备用」 |
| apiKey | text | **厂商 Key 密文**（AES-256-GCM 加密存储，展示脱敏） |
| baseUrl | varchar(255) nullable | 覆盖厂商默认 BaseURL（Azure 部署等） |
| models | json | 该渠道支持的**模型名列表**：`["gpt-4o","gpt-4o-mini"]` |
| weight | int default 1 | 路由权重（加权轮询用） |
| priority | int default 0 | 优先级（越大越先，优先级策略用） |
| quotaLimit | bigint nullable | 渠道总额度（token 或 次数）；空=不限 |
| usedQuota | bigint default 0 | 已用额度 |
| quotaUnit | tinyint dict ['token','次数'] default 0 | 额度单位 |
| expireAt | datetime nullable | 渠道（Key）到期时间 |
| rpm | int default 0 | 每分钟请求上限，0=不限 |
| tpm | int default 0 | 每分钟 token 上限，0=不限 |
| concurrency | int default 0 | 并发上限，0=不限 |
| timeout | int default 60000 | 请求超时（ms） |
| extraConfig | json nullable | 协议额外参数，如 Azure `{apiVersion, deployment}` |
| status | tinyint dict ['禁用','启用','异常'] default 1 | 状态（异常可由熔断自动置位） |
| lastCheckAt | datetime nullable | 最近健康检查时间 |
| lastCheckStatus | tinyint dict ['未知','正常','失败'] default 0 | 最近检查结果 |
| remark | varchar nullable | 备注 |

```ts
/** AI-渠道 */
@Entity('ai_channel')
export class AiChannelEntity extends BaseEntity {
  @Index()
  @Column({ comment: '厂商ID' })
  providerId: number;

  @Column({ comment: '渠道名称', length: 50 })
  name: string;

  @Column({ comment: '厂商Key(密文)', type: 'text' })
  apiKey: string;

  @Column({ comment: '覆盖BaseURL', length: 255, nullable: true })
  baseUrl: string;

  @Column({ comment: '支持的模型名列表', type: 'json', nullable: true })
  models: string[];

  @Column({ comment: '路由权重', default: 1 })
  weight: number;

  @Column({ comment: '优先级', default: 0 })
  priority: number;

  @Column({ comment: '额度上限', type: 'bigint', nullable: true })
  quotaLimit: number;

  @Column({ comment: '已用额度', type: 'bigint', default: 0 })
  usedQuota: number;

  @Column({ comment: '额度单位', dict: ['token', '次数'], default: 0, type: 'tinyint' })
  quotaUnit: number;

  @Column({ comment: '到期时间', type: 'datetime', nullable: true })
  expireAt: Date;

  @Column({ comment: '每分钟请求上限', default: 0 })
  rpm: number;

  @Column({ comment: '每分钟token上限', default: 0 })
  tpm: number;

  @Column({ comment: '并发上限', default: 0 })
  concurrency: number;

  @Column({ comment: '请求超时(ms)', default: 60000 })
  timeout: number;

  @Column({ comment: '协议额外参数', type: 'json', nullable: true })
  extraConfig: Record<string, any>;

  @Index()
  @Column({ comment: '状态', dict: ['禁用', '启用', '异常'], default: 1, type: 'tinyint' })
  status: number;

  @Column({ comment: '最近检查时间', type: 'datetime', nullable: true })
  lastCheckAt: Date;

  @Column({ comment: '最近检查结果', dict: ['未知', '正常', '失败'], default: 0, type: 'tinyint' })
  lastCheckStatus: number;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
```

#### 7.2.3 逻辑模型 `ai_model`（`entity/model.ts` → `AiModelEntity`）
> 对外契约。成员请求里的 `model` 就是这里的 `name`（唯一）。相对 v1.0：**删除 inputPrice/outputPrice**；`isPublic` 语义改为「是否对成员开放」。

| 字段 | 类型 | 说明 |
|---|---|---|
| name | varchar(100) 唯一 | 对外模型名，如 `gpt-4o`、`deepseek-chat` |
| alias | varchar(100) nullable | 友好显示名 |
| type | tinyint dict ['对话','向量','图像','重排','语音合成','语音识别'] default 0 | 能力类型 |
| capabilities | json nullable | 能力标签，如 `['vision','function_call','stream']` |
| contextWindow | int nullable | 上下文窗口（token） |
| isPublic | tinyint dict ['否','是'] default 1 | 是否对成员开放（上架） |
| status | tinyint dict ['禁用','启用'] default 1 | 状态 |
| orderNum | int default 0 | 排序 |
| remark | varchar nullable | 备注 |

```ts
/** AI-逻辑模型 */
@Entity('ai_model')
export class AiModelEntity extends BaseEntity {
  @Index({ unique: true })
  @Column({ comment: '对外模型名', length: 100 })
  name: string;

  @Column({ comment: '显示名', length: 100, nullable: true })
  alias: string;

  @Column({ comment: '能力类型', dict: ['对话', '向量', '图像', '重排', '语音合成', '语音识别'], default: 0, type: 'tinyint' })
  type: number;

  @Column({ comment: '能力标签', type: 'json', nullable: true })
  capabilities: string[];

  @Column({ comment: '上下文窗口', nullable: true })
  contextWindow: number;

  @Column({ comment: '是否对成员开放', dict: ['否', '是'], default: 1, type: 'tinyint' })
  isPublic: number;

  @Column({ comment: '状态', dict: ['禁用', '启用'], default: 1, type: 'tinyint' })
  status: number;

  @Column({ comment: '排序', default: 0 })
  orderNum: number;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
```

#### 7.2.4 路由策略 `ai_route`（`entity/route.ts` → `AiRouteEntity`）
> 决定一个逻辑模型请求「走哪个渠道、按什么顺序、怎么重试」。相对 v1.0：**删除「最低成本」策略（无成本数据）与 customerId 客户专属路由**，新增「随机」。

| 字段 | 类型 | 说明 |
|---|---|---|
| modelName | varchar(100)（索引） | 逻辑模型名（对应 `ai_model.name`） |
| strategy | tinyint dict ['优先级','加权轮询','最快响应','随机'] default 0 | 选渠道策略 |
| channelIds | json | 候选渠道 ID 数组（有序；加权轮询时用渠道 weight） |
| failover | tinyint dict ['关','开'] default 1 | 失败是否换渠道重试 |
| maxRetry | int default 1 | 换渠道最大次数 |
| retryIntervalMs | int default 200 | 重试间隔 |
| timeoutMs | int default 60000 | 本次调用总超时 |
| status | tinyint dict ['禁用','启用'] default 1 | 状态 |
| remark | varchar nullable | 备注 |

```ts
/** AI-路由策略 */
@Entity('ai_route')
export class AiRouteEntity extends BaseEntity {
  @Index()
  @Column({ comment: '逻辑模型名', length: 100 })
  modelName: string;

  @Column({ comment: '选渠道策略', dict: ['优先级', '加权轮询', '最快响应', '随机'], default: 0, type: 'tinyint' })
  strategy: number;

  @Column({ comment: '候选渠道ID', type: 'json' })
  channelIds: number[];

  @Column({ comment: '失败换渠道', dict: ['关', '开'], default: 1, type: 'tinyint' })
  failover: number;

  @Column({ comment: '换渠道最大次数', default: 1 })
  maxRetry: number;

  @Column({ comment: '重试间隔(ms)', default: 200 })
  retryIntervalMs: number;

  @Column({ comment: '总超时(ms)', default: 60000 })
  timeoutMs: number;

  @Column({ comment: '状态', dict: ['禁用', '启用'], default: 1, type: 'tinyint' })
  status: number;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
```

#### 7.2.5 团队 `ai_team`（`entity/team.ts` → `AiTeamEntity`）—— 新增
> 内部团队，用量归属主体。相对 v1.0 的 `ai_customer`：去余额/授信/价格等级，改为内部团队组织信息。

| 字段 | 类型 | 说明 |
|---|---|---|
| name | varchar(100) | 团队名称 |
| code | varchar(50) 唯一 | 团队标识 |
| leaderId | int nullable | 团队负责人（`ai_member.id`，逻辑关联） |
| description | varchar nullable | 团队描述 |
| status | tinyint dict ['禁用','启用'] default 1 | 状态 |
| orderNum | int default 0 | 排序 |
| remark | varchar nullable | 备注 |

```ts
/** AI-团队 */
@Entity('ai_team')
export class AiTeamEntity extends BaseEntity {
  @Column({ comment: '团队名称', length: 100 })
  name: string;

  @Index({ unique: true })
  @Column({ comment: '团队标识', length: 50 })
  code: string;

  @Column({ comment: '负责人成员ID', nullable: true })
  leaderId: number;

  @Column({ comment: '团队描述', nullable: true })
  description: string;

  @Column({ comment: '状态', dict: ['禁用', '启用'], default: 1, type: 'tinyint' })
  status: number;

  @Column({ comment: '排序', default: 0 })
  orderNum: number;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
```

#### 7.2.6 成员 `ai_member`（`entity/member.ts` → `AiMemberEntity`）—— 新增
> 团队成员，可挂框架已有 `base_sys_user`（`userId`）。用量最细归属粒度。

| 字段 | 类型 | 说明 |
|---|---|---|
| teamId | int（索引） | 所属团队 |
| userId | int（索引）nullable | 关联框架用户 `base_sys_user.id`（可空，如外部协作人员） |
| name | varchar(50) | 成员姓名 |
| email | varchar(100) nullable | 邮箱 |
| role | tinyint dict ['普通成员','团队负责人'] default 0 | 团队内角色 |
| status | tinyint dict ['禁用','启用'] default 1 | 状态 |
| remark | varchar nullable | 备注 |

```ts
/** AI-成员 */
@Entity('ai_member')
export class AiMemberEntity extends BaseEntity {
  @Index()
  @Column({ comment: '团队ID' })
  teamId: number;

  @Index()
  @Column({ comment: '关联框架用户ID', nullable: true })
  userId: number;

  @Column({ comment: '成员姓名', length: 50 })
  name: string;

  @Column({ comment: '邮箱', length: 100, nullable: true })
  email: string;

  @Column({ comment: '团队内角色', dict: ['普通成员', '团队负责人'], default: 0, type: 'tinyint' })
  role: number;

  @Column({ comment: '状态', dict: ['禁用', '启用'], default: 1, type: 'tinyint' })
  status: number;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
```

#### 7.2.7 平台 Key `ai_apikey`（`entity/apikey.ts` → `AiApiKeyEntity`）
> **绝不存明文**。`keyPrefix` 明文用于展示定位，`keyHash`（sha256）用于校验。密钥只在「生成时」返回一次。相对 v1.0：`customerId` 改为 `teamId` + `memberId`（归属统计），状态去掉「欠费」。

| 字段 | 类型 | 说明 |
|---|---|---|
| teamId | int（索引） | 所属团队 |
| memberId | int（索引）nullable | 归属成员；**空=团队级 Key**（团队共享），有值=成员级 Key |
| name | varchar(50) | Key 名称/用途 |
| keyPrefix | varchar(16) | 明文前缀，如 `sk-abc123`，列表展示 |
| keyHash | varchar(64)（唯一） | sha256(明文)，鉴权比对 |
| allowedModels | json nullable | 允许的模型名数组；空=全部开放模型 |
| quotaLimit | bigint nullable | 该 Key 的 token 上限；空=不限 |
| usedQuota | bigint default 0 | 该 Key 已用 token |
| rpm | int default 0 | 每分钟请求上限，0=不限 |
| rpd | int default 0 | 每天请求上限，0=不限 |
| ipWhitelist | json nullable | 允许的 IP/CIDR；空=不限制 |
| expiresAt | datetime nullable | 到期时间；空=永不过期 |
| status | tinyint dict ['禁用','启用','过期'] default 1 | 状态 |
| lastUsedAt | datetime nullable | 最近使用时间 |
| remark | varchar nullable | 备注 |

```ts
/** AI-平台Key */
@Entity('ai_apikey')
export class AiApiKeyEntity extends BaseEntity {
  @Index()
  @Column({ comment: '所属团队ID' })
  teamId: number;

  @Index()
  @Column({ comment: '归属成员ID(空=团队级Key)', nullable: true })
  memberId: number;

  @Column({ comment: '名称', length: 50 })
  name: string;

  @Column({ comment: '明文前缀', length: 16 })
  keyPrefix: string;

  @Index({ unique: true })
  @Column({ comment: 'sha256哈希', length: 64 })
  keyHash: string;

  @Column({ comment: '允许模型', type: 'json', nullable: true })
  allowedModels: string[];

  @Column({ comment: 'token额度上限', type: 'bigint', nullable: true })
  quotaLimit: number;

  @Column({ comment: '已用token', type: 'bigint', default: 0 })
  usedQuota: number;

  @Column({ comment: '每分钟请求上限', default: 0 })
  rpm: number;

  @Column({ comment: '每天请求上限', default: 0 })
  rpd: number;

  @Column({ comment: 'IP白名单', type: 'json', nullable: true })
  ipWhitelist: string[];

  @Column({ comment: '到期时间', type: 'datetime', nullable: true })
  expiresAt: Date;

  @Index()
  @Column({ comment: '状态', dict: ['禁用', '启用', '过期'], default: 1, type: 'tinyint' })
  status: number;

  @Column({ comment: '最近使用时间', type: 'datetime', nullable: true })
  lastUsedAt: Date;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
```

#### 7.2.8 用量明细 `ai_usage_log`（`entity/usage.ts` → `AiUsageLogEntity`）—— 高频写入
> 一次调用一行。写入量最大，必须做好索引与归档（见 7.4 / 12）。相对 v1.0：**删除 cost/amount/毛利**；`customerId` 改为 `teamId/memberId`；新增 `extraUsage` 记录多模态非 token 口径。

| 字段 | 类型 | 说明 |
|---|---|---|
| requestId | varchar(64)（唯一索引） | 幂等键（uuid），防重复记账 |
| teamId | int（索引）nullable | 团队 |
| memberId | int（索引）nullable | 成员 |
| apiKeyId | int（索引）nullable | 平台 Key |
| channelId | int（索引）nullable | 实际渠道 |
| providerCode | varchar(50) nullable | 厂商标识（冗余便于统计） |
| modelName | varchar(100)（索引） | 逻辑模型名 |
| type | tinyint default 0 | 能力类型（同 model.type） |
| promptTokens | int default 0 | 输入 token |
| completionTokens | int default 0 | 输出 token |
| totalTokens | int default 0 | 合计 token |
| extraUsage | json nullable | 非 token 用量，如 `{images:2}`、`{audioSeconds:12}`（多模态） |
| latency | int default 0 | 总耗时（ms） |
| firstTokenMs | int default 0 | 首 token 耗时（流式） |
| isStream | tinyint dict ['否','是'] default 0 | 是否流式 |
| status | tinyint dict ['成功','失败','超时','限流','上游错误'] default 0（索引） | 结果 |
| httpStatus | int default 0 | 上游 HTTP 状态码 |
| errorCode | varchar(50) nullable | 错误码 |
| errorMsg | varchar(500) nullable | 错误摘要（脱敏） |
| clientIp | varchar(50) nullable | 调用方 IP |

```ts
/** AI-用量明细 */
@Entity('ai_usage_log')
export class AiUsageLogEntity extends BaseEntity {
  @Index({ unique: true })
  @Column({ comment: '请求ID(幂等)', length: 64 })
  requestId: string;

  @Index()
  @Column({ comment: '团队ID', nullable: true })
  teamId: number;

  @Index()
  @Column({ comment: '成员ID', nullable: true })
  memberId: number;

  @Index()
  @Column({ comment: '平台Key ID', nullable: true })
  apiKeyId: number;

  @Index()
  @Column({ comment: '渠道ID', nullable: true })
  channelId: number;

  @Column({ comment: '厂商标识', length: 50, nullable: true })
  providerCode: string;

  @Index()
  @Column({ comment: '模型名', length: 100 })
  modelName: string;

  @Column({ comment: '能力类型', default: 0, type: 'tinyint' })
  type: number;

  @Column({ comment: '输入token', default: 0 })
  promptTokens: number;

  @Column({ comment: '输出token', default: 0 })
  completionTokens: number;

  @Column({ comment: '合计token', default: 0 })
  totalTokens: number;

  @Column({ comment: '非token用量(图片数/音频秒等)', type: 'json', nullable: true })
  extraUsage: Record<string, any>;

  @Column({ comment: '总耗时(ms)', default: 0 })
  latency: number;

  @Column({ comment: '首token耗时(ms)', default: 0 })
  firstTokenMs: number;

  @Column({ comment: '是否流式', dict: ['否', '是'], default: 0, type: 'tinyint' })
  isStream: number;

  @Index()
  @Column({ comment: '结果', dict: ['成功', '失败', '超时', '限流', '上游错误'], default: 0, type: 'tinyint' })
  status: number;

  @Column({ comment: '上游HTTP状态', default: 0 })
  httpStatus: number;

  @Column({ comment: '错误码', length: 50, nullable: true })
  errorCode: string;

  @Column({ comment: '错误摘要(脱敏)', length: 500, nullable: true })
  errorMsg: string;

  @Column({ comment: '调用方IP', length: 50, nullable: true })
  clientIp: string;
}
```

#### 7.2.9 用量日汇总 `ai_usage_daily`（`entity/usageDaily.ts` → `AiUsageDailyEntity`）—— 可选
> 报表加速用。明细表按天聚合写入，报表优先查日报表，减少明细扫描。P0 可直接查明细，量大时再启用。

```ts
/** AI-用量日汇总 */
@Entity('ai_usage_daily')
export class AiUsageDailyEntity extends BaseEntity {
  @Index()
  @Column({ comment: '统计日期(YYYY-MM-DD)', length: 10 })
  statDate: string;

  @Index()
  @Column({ comment: '团队ID', nullable: true })
  teamId: number;

  @Index()
  @Column({ comment: '成员ID', nullable: true })
  memberId: number;

  @Column({ comment: '平台Key ID', nullable: true })
  apiKeyId: number;

  @Index()
  @Column({ comment: '模型名', length: 100 })
  modelName: string;

  @Column({ comment: '请求数', default: 0 })
  requestCount: number;

  @Column({ comment: '成功数', default: 0 })
  successCount: number;

  @Column({ comment: '输入token合计', type: 'bigint', default: 0 })
  promptTokens: number;

  @Column({ comment: '输出token合计', type: 'bigint', default: 0 })
  completionTokens: number;

  @Column({ comment: '总token合计', type: 'bigint', default: 0 })
  totalTokens: number;

  @Column({ comment: '非token用量汇总', type: 'json', nullable: true })
  extraUsage: Record<string, any>;
}
```

### 7.3 安全存储与环境变量

```bash
# 追加到 cool-admin-midway/.env（或 .env.example）
AI_SECRET=<32字节随机串，用于AES-256-GCM加密厂商Key>
```

- **厂商 Key**：`aes-256-gcm` 加密后存 `ai_channel.apiKey`，用时解密；IV 与 tag 与密文一起存（`iv:tag:cipher` 格式）。
- **平台 Key**：生成时 `sk-` + 32 位随机；存 `keyHash=sha256(明文)` 与 `keyPrefix`；明文**仅生成响应里返回一次**。生成时同时落 `teamId/memberId` 归属。
- 全链路日志对 Key、邮箱等做脱敏。

### 7.4 索引策略

- `ai_channel`：`(providerId)`、`(status)`。
- `ai_route`：`(modelName)`。
- `ai_member`：`(teamId)`、`(userId)`。
- `ai_apikey`：`(teamId)`、`(memberId)`、`keyHash` 唯一、`(status)`。
- `ai_usage_log`：`requestId` 唯一；`(teamId, createTime)`、`(memberId, createTime)`、`(modelName, createTime)`、`(channelId, createTime)`、`(status)`。数据量大时按 `createTime` **月分区/归档**（见 13）。
- `ai_usage_daily`：`(statDate)`、`(teamId, statDate)`、`(memberId, statDate)`、`(modelName, statDate)`。

---

## 8. 接口设计

> 路由按框架自动生成：`controller/admin/<file>.ts` → `/admin/ai/<file>/<method>`；`controller/open/<file>.ts` → `/open/ai/<file>/<method>`。**但对外原生 `/v1` 路径需要「裸前缀」，见 8.1 的挂载说明**，靠平台 Key 鉴权，不用后台 JWT，方法/控制器上打 `@CoolTag(TagTypes.IGNORE_TOKEN)`。

### 8.1 对外原生 OpenAI 兼容网关（`controller/open/openai.ts`，成员消费）—— 核心

**路径即 OpenAI 原生 `/v1`**，团队成员用现有 OpenAI SDK 改 `base_url` 即可：

| 方法 | 路径 | 入参/头 | 说明 |
|---|---|---|---|
| POST | `/v1/chat/completions` | Header `Authorization: Bearer sk-xxx`；Body `{model, messages[], stream?, temperature?, max_tokens?, top_p?, tools?}` | 对话补全；`stream=true` 走 SSE |
| POST | `/v1/embeddings` | `{model, input}` | 向量化 |
| GET | `/v1/models` | Header 同上 | 列出该 Key 可用的开放模型（OpenAI 格式 `{object:'list', data:[{id,...}]}`） |

**响应（非流式）**：对齐 OpenAI：
```json
{ "id": "chatcmpl-xxx", "object": "chat.completion", "created": 1700000000,
  "model": "deepseek-chat",
  "choices": [{ "index": 0, "message": { "role": "assistant", "content": "…" }, "finish_reason": "stop" }],
  "usage": { "prompt_tokens": 12, "completion_tokens": 34, "total_tokens": 46 } }
```
**流式**：`Content-Type: text/event-stream`，逐块 `data: {…}\n\n`，结束 `data: [DONE]`。

**挂载说明（关键）**：`controller/open/` 下的控制器默认会被框架加 `/open` 前缀。要拿到**裸 `/v1`**，二选一：
1. 该控制器用 Midway 原生 `@Controller('/v1')`（不经 `@CoolController` 的目录前缀拼接），并在方法上打 `@CoolTag(TagTypes.IGNORE_TOKEN)` 绕过登录校验；
2. 或在反向代理（nginx）把 `https://ai.内网/v1/*` 直接转发到该控制器实际路径，Outer 使用者只感知 `/v1`。

```ts
// controller/open/openai.ts 片段
import { Controller, Post, Get, Body, Headers, Inject, Context } from '@midwayjs/core';
import { CoolTag, TagTypes } from '@cool-midway/core';
import { AiGatewayService } from '../../service/gateway';

@CoolTag(TagTypes.IGNORE_TOKEN)
@Controller('/v1')
export class OpenAiCompatController {
  @Inject()
  aiGatewayService: AiGatewayService;

  @Post('/chat/completions')
  async chat(@Body() body: any, @Headers('authorization') auth: string, @Context() ctx: any) {
    return this.aiGatewayService.chat(body, auth, ctx);
  }

  @Post('/embeddings')
  async embeddings(@Body() body: any, @Headers('authorization') auth: string) {
    return this.aiGatewayService.embeddings(body, auth);
  }

  @Get('/models')
  async models(@Headers('authorization') auth: string) {
    return this.aiGatewayService.listModels(auth);
  }
}
```

**统一错误码**（HTTP + body `{code,message,requestId}`）：
| HTTP | code | 场景 |
|---|---|---|
| 401 | `AI_INVALID_KEY` | Key 无效/不存在/禁用/过期 |
| 403 | `AI_NO_PERMISSION` | 无该模型权限 / IP 不允许 / 超 token 配额 |
| 429 | `AI_RATE_LIMITED` | 触发 RPM/RPD/并发 |
| 404 | `AI_MODEL_NOT_FOUND` | 模型不存在或未开放 |
| 502 | `AI_UPSTREAM_ERROR` | 上游错误且无可用渠道 |
| 504 | `AI_TIMEOUT` | 上游超时 |

> 保留兼容路径：可同时保留 v1.0 的 `/open/ai/gateway/chat` 作为内部备用别名，但**对外主推 `/v1` 原生路径**。

### 8.2 多模态接口（P1/P2 规划，详见第 14 节）
| 方法 | 路径 | 优先级 |
|---|---|---|
| POST | `/v1/images/generations` | P1 |
| POST | `/v1/audio/transcriptions`（multipart） | P1 |
| POST | `/v1/audio/speech` | P2 |
| 视觉理解复用 | `/v1/chat/completions`（messages 带 image_url） | P1 |

### 8.3 后台 CRUD（通用接口 × 8 个实体）

对 `provider / channel / model / route / team / member / apikey / usage` 分别：
```
POST /admin/ai/provider/{add|delete|update|list|page}   GET /admin/ai/provider/info?id=
POST /admin/ai/channel/{add|delete|update|list|page}    GET /admin/ai/channel/info?id=
POST /admin/ai/model/{add|delete|update|list|page}      GET /admin/ai/model/info?id=
POST /admin/ai/route/{add|delete|update|list|page}      GET /admin/ai/route/info?id=
POST /admin/ai/team/{add|delete|update|list|page}       GET /admin/ai/team/info?id=
POST /admin/ai/member/{add|delete|update|list|page}     GET /admin/ai/member/info?id=
POST /admin/ai/apikey/{add|delete|update|list|page}     GET /admin/ai/apikey/info?id=
```
`ai_usage_log` 只读：`POST /admin/ai/usage/page`、`GET /admin/ai/usage/info?id=`（日志禁止改删，走归档）。

### 8.4 后台自定义动作

| 方法 | 路径 | 入参 | 说明 |
|---|---|---|---|
| POST | `/admin/ai/channel/test` | `{id}` | 测试渠道连通（发一次最小请求） |
| POST | `/admin/ai/channel/syncQuota` | `{id}` | 同步渠道余额/额度（厂商支持时） |
| POST | `/admin/ai/channel/resetQuota` | `{id}` | 重置渠道已用额度 |
| POST | `/admin/ai/channel/setStatus` | `{id,status}` | 启用/禁用/异常 |
| POST | `/admin/ai/apikey/regenerate` | `{id}` | 重新生成平台 Key（旧 Key 立即失效） |
| POST | `/admin/ai/apikey/setStatus` | `{id,status}` | 启用/禁用 |
| POST | `/admin/ai/route/preview` | `{modelName}` | 预览该模型会命中哪个渠道 |
| GET | `/admin/ai/report/usage` | `?teamId&memberId&modelName&start&end` | 用量报表（按团队/成员/模型/渠道聚合） |
| GET | `/admin/ai/dashboard/overview` | `?start&end` | 概览：调用量/token/活跃团队/活跃成员/渠道健康/模型分布 |

### 8.5 pageQueryOp 示例（多表关联必须写 select）

```ts
// controller/admin/usage.ts 片段
@CoolController({
  api: ['page', 'info'],
  entity: AiUsageLogEntity,
  service: AiUsageLogService,
  pageQueryOp: {
    fieldEq: ['teamId', 'memberId', 'modelName', 'channelId', 'status'],
    keyWordLikeFields: ['requestId'],
    select: ['a.*', 'b.name AS teamName', 'c.name AS memberName', 'd.name AS channelName'],
    join: [
      { entity: AiTeamEntity, alias: 'b', condition: 'a.teamId = b.id', type: 'leftJoin' },
      { entity: AiMemberEntity, alias: 'c', condition: 'a.memberId = c.id', type: 'leftJoin' },
      { entity: AiChannelEntity, alias: 'd', condition: 'a.channelId = d.id', type: 'leftJoin' },
    ],
    addOrderBy: { createTime: 'DESC' },
  },
})
export class AdminAiUsageController extends BaseController {}
```

---

## 9. 前端页面与模块结构

### 9.1 前后端目录（一个业务域 = 后端一个 module + 前端一个 module）

```
cool-admin-midway/src/modules/ai/
  controller/admin/{provider,channel,model,route,team,member,apikey,usage,report,dashboard}.ts
  controller/open/openai.ts           # 对外原生 /v1 网关（IGNORE_TOKEN + 平台Key鉴权中间件）
  entity/{provider,channel,model,route,team,member,apikey,usage,usageDaily}.ts
  service/
    provider.ts channel.ts model.ts route.ts team.ts member.ts apikey.ts usage.ts
    gateway.ts       # 对外 /v1 入口：鉴权→路由→调上游→计量（含 SSE）
    router.ts        # 选渠道 + 重试/故障转移 + 熔断
    upstream.ts      # 按协议适配厂商调用（openai/azure/anthropic/…），axios 封装
    meter.ts         # 计量：token 统计、写 usage、累加 usedQuota（不含金额）
    quota.ts         # 限流（Redis 令牌桶）+ 配额校验
  middleware/apikey.ts # 解析 Bearer → 校验平台Key → 挂 ctx.aiTeam/ctx.aiMember/ctx.aiApiKey
  schedule/{health.ts,archive.ts,aggregate.ts}  # 渠道健康检查、用量归档、日汇总
  config.ts                            # name:'AI中台', description, order
  db.json / menu.json                  # 字典与菜单种子（menu.json 由后台菜单管理导出）

cool-admin-vue/src/modules/ai/
  config.ts        index.ts
  views/
    dashboard/index.vue   # 概览大盘
    provider/index.vue    # 厂商管理
    channel/index.vue     # 渠道管理（Key 脱敏、测试连通、余额、权重）
    model/index.vue       # 模型登记
    route/index.vue       # 路由策略（渠道池 + 策略 + 重试）
    team/index.vue        # 团队管理
    member/index.vue      # 成员管理
    apikey/index.vue      # 平台 Key 管理（生成/禁用/额度/IP/归属）
    usage/index.vue       # 调用日志（检索排障）
    report/index.vue      # 用量统计报表（团队/成员/模型/时间）
  components/
    channel-test.vue      # 渠道测试连通弹层
    key-reveal.vue        # 生成后一次性展示 Key
    usage-chart.vue       # 用量趋势图
```

### 9.2 页面清单与要点

| 页面 | 路由/菜单 | 关键交互 | 主要组件 |
|---|---|---|---|
| 概览大盘 | `/ai/dashboard` | 调用量/token/活跃团队/活跃成员趋势、渠道健康度、Top 团队/模型 | 自定义卡片 + `echarts` |
| 厂商管理 | `/ai/provider` | 增删改查、协议选择、启停 | `cl-crud` + `cl-upsert` |
| 渠道管理 | `/ai/channel` | Key 脱敏展示、测试连通、余额/权重/限流、启停 | `cl-crud` + `channel-test.vue` |
| 模型登记 | `/ai/model` | 逻辑名、类型、上下文、是否对成员开放 | `cl-crud` |
| 路由策略 | `/ai/route` | 选模型 → 勾选渠道池 → 选策略 → 重试配置 | `cl-crud` + 渠道多选（带权重） |
| 团队管理 | `/ai/team` | 增删改查、负责人、启停 | `cl-crud` |
| 成员管理 | `/ai/member` | 增删改查、挂框架用户、角色、启停 | `cl-crud` |
| 平台 Key | `/ai/apikey` | 生成（一次性展示）、禁用、额度、RPM/RPD、IP 白名单、归属团队/成员 | `cl-crud` + `key-reveal.vue` |
| 调用日志 | `/ai/usage` | 按团队/成员/模型/渠道/状态/时间检索，看 requestId 排障 | `cl-crud`（只读） |
| 用量报表 | `/ai/report` | 按团队/成员/模型出 token/次数报表、导出 | `cl-crud` + 导出 + `usage-chart.vue` |

### 9.3 复用已有能力

- **表格/表单/搜索/新增编辑**：统一 `@cool-vue/crud`（`useCrud/useTable/useUpsert`），风格对齐 `modules/dict/views/list.vue`；不引新组件库。
- **图表**：复用内置 `plugins/echarts`（概览大盘、报表）。
- **文件导出**：复用内置 `plugins/excel` 做用量导出。
- **徽标/状态**：用 `dict` 让状态列自动渲染成标签。
- **菜单/路由**：页面写好后在「系统管理 → 菜单管理」注册 `viewPath`（如 `modules/ai/views/channel/index.vue`），并导出 `menu.json`。

---

## 10. 权限与角色矩阵

### 10.1 菜单/按钮权限（框架 `perms`，写入 menu.json）
命名 `ai:<实体>:<动作>`：
```
ai:provider:add/update/delete/page/list/info
ai:channel:add/update/delete/page/list/info/test/syncQuota/resetQuota/setStatus
ai:model:add/update/delete/page/list/info
ai:route:add/update/delete/page/list/info/preview
ai:team:add/update/delete/page/list/info
ai:member:add/update/delete/page/list/info
ai:apikey:add/update/delete/page/list/info/regenerate/setStatus
ai:usage:page/info
ai:report:usage
ai:dashboard:overview
```

### 10.2 角色 × 能力

| 能力 | 超管 | 接入管理员 | 团队负责人 | 普通成员 |
|---|:--:|:--:|:--:|:--:|
| 厂商/渠道/模型/路由维护 | ✅ | ✅ | ❌ | ❌ |
| 查看渠道 Key（脱敏） | ✅ | ✅ | ❌ | ❌ |
| 测试渠道/同步余额 | ✅ | ✅ | ❌ | ❌ |
| 团队/成员维护 | ✅ | ✅ | 仅本团队（成员） | ❌ |
| 平台 Key 生成/禁用 | ✅ | ✅ | 仅本团队 | ❌ |
| 用量报表查看 | ✅ | ✅ | 仅本团队/成员 | 仅自己 |
| 概览大盘 | ✅ | ✅ | 本团队视角 | ❌ |

> **数据权限**：团队负责人只能看 `teamId` 属于自己团队的 `member/apikey/usage`；普通成员只看挂自己 `memberId` 的 Key 与用量。超管与接入管理员按功能权限全量。（数据范围过滤在 `pageQueryOp` 里按当前登录人 `teamId/memberId` 追加 `where`。）

---

## 11. 用量统计设计（不含金额）

### 11.1 统计口径（只有用量，没有钱）
```
每条 ai_usage_log 记：请求数(=1)、promptTokens、completionTokens、totalTokens、latency、firstTokenMs、isStream、status
多模态非 token 口径：extraUsage = { images: n } / { audioSeconds: s } / { characters: c }
```
**明确不做**：成本 cost、售价 price、毛利 profit、账单 bill、余额、充值。（如将来要做内部成本分摊，另立项目，加 channel 单位成本即可推算，不混入本期。）

### 11.2 统计维度
- 时间：按天/按小时（趋势）。
- 组织：团队 → 成员（下钻）。
- 资源：平台 Key、模型、厂商/渠道。
- 状态：成功/失败/超时/限流/上游错误占比。

### 11.3 报表类型
| 报表 | 维度 | 指标 |
|---|---|---|
| 团队用量日报/月报 | 团队 × 日期 | 请求数、成功数、输入/输出/总 token |
| 成员用量排行 | 成员 × 时段 | 请求数、总 token（Top N） |
| 模型用量分布 | 模型 × 时段 | 请求数、token 占比 |
| Key 用量明细 | Key × 时段 | 请求数、token、最近使用 |
| 渠道用量/健康 | 渠道 × 时段 | 请求数、失败率、平均延迟 |

### 11.4 实现与性能
- P0：报表直接对 `ai_usage_log` 做聚合 SQL（`GROUP BY` + 时间/团队索引）。
- 量大后：`schedule/aggregate.ts` 每日把明细汇总进 `ai_usage_daily`，报表优先查日汇总。
- 明细保留在线 90 天，超期归档（见 13 / `archive.ts`）。
- 统计准确率校验：日报表求和 == 明细求和（误差 ≤ 0.1%）。

---

## 12. 路由、熔断与高可用

### 12.1 选渠道算法（`service/router.ts`）
```
候选 = route.channelIds 中满足：渠道 status=启用、支持该 model、
       未过期、quota 未耗尽、未被熔断打开、通过 TPM/并发 限制
按 strategy 选择：
  优先级   → priority 最大者；同优先级按 weight 加权随机
  加权轮询 → 按 weight 平滑轮询（smooth weighted round robin）
  最快响应 → 最近 5 分钟 p95 延迟最低者（Redis 维护滑动统计）
  随机     → 候选内随机
无候选 → 502（并告警「渠道池耗尽」）
```
> v1.1 去掉了「最低成本」策略（无成本数据）。

### 12.2 失败转移与熔断
- 上游 5xx/超时/429 → 若 `route.failover=开`，在 `maxRetry` 内换下一渠道重试；**同一请求只记一次用量**（仅成功那次记为成功）。
- 熔断：渠道连续失败达阈值（如 5 次/1 分钟）→ Redis 标记 `ai:circuit:{channelId}` 打开 60s，期间跳过；恢复后探测放行；同时把 `ai_channel.status=异常` 并告警，可在后台一键恢复。
- **流式注意**：已开始向调用方写 SSE 后不可「换渠道重来」；此阶段失败只能向流内发错误事件并结束，记录失败用量。

### 12.3 健康检查（`schedule/health.ts`，复用 `modules/task`）
- 每 5 分钟对启用渠道发最小探测（如 `chat` 一句「ping」，或 `/models` 列表），更新 `lastCheckAt/lastCheckStatus`；连失 3 次转「异常」并告警。
- 每日同步渠道额度（厂商支持时），余额低于阈值告警。

---

## 13. 容量与性能（每月千人级估算）

> 目标量级：**每月约 1000 名内部使用者**。以下按常见内部使用强度做量级估算，供容量与扩容决策参考（实际以埋点校准）。

### 13.1 用量假设与估算
| 参数 | 假设 | 推导 |
|---|---|---|
| 月活跃使用者 | 1000 人 | 给定 |
| 人均日调用次数 | 50 次（含轻量问答到批处理，取中值） | — |
| 日调用总量 | 1000 × 50 = **5 万次/日** | — |
| 平均 QPS | 5 万 / 86400 ≈ **0.58 QPS** | 全天均值 |
| 峰值系数 | 8~10 倍（工作时段集中） | 峰值 **约 5~6 QPS** |
| 平均 token/次 | 输入 1000 + 输出 500 = 1500 | — |
| 日 token 总量 | 5 万 × 1500 ≈ **7500 万 token/日** | ≈ 22.5 亿 token/月 |
| 平均响应时长 | 非流式 2~4s；流式持续更久 | — |
| 峰值并发连接 | 峰值 QPS × 平均时长 × 余量 ≈ 6×3×3 ≈ **~50~100** | 按 100 并发设计 |
| 用量明细写入 | 5 万行/日 | **150 万行/月**，1800 万行/年 |

### 13.2 各层承载与建议
| 层 | 量级 | 建议 |
|---|---|---|
| 网关（Node/Koa + SSE） | 峰值 5~6 QPS、100 并发长连接 | 单实例支撑 ≥ 500 SSE 并发；**2 实例起步 + 无状态水平扩展**；`keep-alive` 复用上游连接 |
| Redis（限流/计数/熔断） | 千人 × 每人数把 Key，计数键量级 ~万 | 单实例足够；限流键 `ai:rl:*` 按 Key/渠道分桶；必要时加 TTL 控制键膨胀 |
| MySQL 连接池 | 峰值 QPS 低但流式占连接 | 连接池 20~50；用量写入可异步/批量；报表查询走索引或日汇总表 |
| 用量明细存储 | 150 万行/月 | 按 `createTime` 月分区 + 在线保留 90 天 + 归档；日汇总 `ai_usage_daily` 承接报表 |
| 带宽 | 峰值流式输出 token/秒 × 平均字节 | 峰值约 6 QPS × 数十 token/s，属轻量；关注单大请求（长上下文）即可 |
| 多模态存储 | 图片/音频（P1 起） | 走 `@midwayjs/upload` + 对象存储/本地盘，注意单文件大小与配额（见 14） |

### 13.3 扩容建议（按需触发）
- **QPS/并发超单实例 60% 持续 5 分钟** → 增加网关实例（无状态，加实例即可）。
- **用量明细写入延迟升高 / 报表变慢** → 启用 `ai_usage_daily` 日汇总 + 月分区归档。
- **Redis 单点压力** → 限流计数按 Key 分片到多 Redis 库/实例。
- **上游厂商配额瓶颈** → 增加同厂商多渠道，路由加权分摊。

> 结论：**千人级、日均 5 万次调用对单机 + Redis + MySQL 是可承载的轻量场景**，重点是「无状态网关可水平扩展 + 用量明细分区归档 + 报表走日汇总」，不需要 MQ/独立日志库/读写分离；出现持续高负载时再按上表触发扩容。

---

## 14. 多模态支持

> 决策⑤：多模态纳入规划。中文场景常见：文生图、语音转写、语音合成、图片理解。**P0 聚焦 Chat + Embedding，多模态按 P1/P2 分阶段。**

### 14.1 支持范围与优先级
| 能力 | 接口 | 优先级 | 说明 |
|---|---|---|---|
| 图片理解（视觉） | `/v1/chat/completions`（`messages[].content` 带 `image_url`） | P1 | 复用对话通道，仅需透传多模态消息 |
| 文生图 | `/v1/images/generations` | P1 | 返回图片 URL（或 b64_json） |
| 语音转写 ASR | `/v1/audio/transcriptions`（multipart 上传） | P1 | 上传音频 → 返回文本 |
| 语音合成 TTS | `/v1/audio/speech` | P2 | 文本 → 音频流 |
| 向量化 | `/v1/embeddings` | P0 | 已在 8.1 |

### 14.2 协议与适配
- 统一走 **OpenAI 兼容协议**；`/v1/images/generations` JSON、`/v1/audio/transcriptions` 为 `multipart/form-data`（字段 `file/model`）。
- `ai_model.type` 区分「图像 / 语音合成 / 语音识别」；`ai_channel.models` 标注该渠道支持的多模态模型。
- `upstream.ts` 按 `protocol` 适配；不支持某能力的渠道在选路时排除（能力匹配校验）。

### 14.3 存储（复用 `@midwayjs/upload`）
- 生成图片 / 上传音频：走 `@midwayjs/upload` 接收，落对象存储或本地 `upload` 目录，返回内部可访问 URL。
- 大文件注意：限制单文件大小、超时；返回给调用方用短期可访问地址。
- 不做长期归档（内部按需，可加保留策略）。

### 14.4 用量统计口径（非 token）
> 多模态很多场景**不按 token 计量**，必须单独口径：

| 能力 | 统计口径 | `extraUsage` 示例 |
|---|---|---|
| 文生图 | 图片张数（+尺寸可记） | `{ "images": 2 }` |
| ASR 语音转写 | 音频时长（秒）/ 或用字数 | `{ "audioSeconds": 12.5 }` |
| TTS 语音合成 | 合成长度（字数/音频时长） | `{ "characters": 120 }` |
| 视觉理解 | 仍按对话 token | 用 promptTokens/completionTokens |

- 报表在 `ai_usage_daily.extraUsage` 汇总；「请求数」对所有能力都记。
- 配额限流对多模态按**调用次数**为主（token 口径不适用时），可在 `ai_apikey.rpm/rpd` 与渠道 `quotaUnit=次数` 生效。

---

## 15. 非功能需求

| 维度 | 要求 |
|---|---|
| 性能（平台自身开销） | 非流式：网关自身处理开销 P95 < 50ms（不含上游）；流式：首字节额外开销 < 30ms；上游连接复用（keep-alive） |
| 并发 | 单实例支撑 ≥ 500 并发长连接（SSE）；限流/计数走 Redis，可水平扩展 |
| 可靠性 | 上游故障自动转移；熔断保护；用量记账「不重不漏」（requestId 幂等 + 补偿）； |
| 计量准确 | 日报表 = 明细汇总，误差 < 0.1% |
| 安全 | 厂商 Key AES-256-GCM 加密、平台 Key 仅存 hash；日志脱敏；IP 白名单；防重放（requestId）；对外仅暴露平台模型名 |
| 归属清晰 | 每次调用落 `teamId/memberId/apiKeyId/modelName`，可按组织维度出账（用量） |
| 容量/归档 | `ai_usage_log` 月归档 + 日汇总（见 13 / `archive.ts`）；在线保留近 90 天 |
| 软删除/审计 | 配置类走框架 `cool.crud.softDelete`（`recycle` 回收站）；调用日志不删只归档；后台操作记框架操作日志 |
| 兼容 | MySQL 5.7+/8.0；`json`/`bigint` 按库适配（PostgreSQL/SQLite 同义） |
| 可观测 | 每请求 `requestId` 贯穿；关键指标（QPS/延迟/错误率/token）可出大盘；异常告警（渠道耗尽、错误率飙升） |
| 可维护 | 一个业务域一个 module；协议适配集中在 `upstream.ts`，新增厂商尽量「加配置不改代码」 |

---

## 16. 迭代计划与里程碑（建议）

| 里程碑 | 范围 | 产出 |
|---|---|---|
| **M1 内部网关地基（约 2 周）** | 8 张表实体（provider/channel/model/route/team/member/apikey/usage）+ `config.ts` + 通用 CRUD + Key 加密/hash + `open/openai.ts` 原生 `/v1/chat/completions`（含流式 SSE）+ `/v1/models` + `/v1/embeddings` + `gateway`/`upstream` + 计量写 usage + `apikey` 鉴权中间件 + 团队/成员/Key 管理页 + 调用日志页 | 用平台 Key 以 OpenAI SDK 调通原生 `/v1`，流式/非流式都记账；后台可维护厂商/渠道/模型/团队/成员/Key；`npm run lint` 通过 |
| **M2 路由/兜底/统计/多模态（约 2 周）** | `router` 多策略选渠道 + 重试/故障转移 + 熔断 + Redis 限流/并发 + `meter`/`aggregate` 用量统计 + 用量报表页 + 概览大盘 + 多模态（P1：图像生成/ASR/视觉）+ 健康检查/归档定时任务 + 前端精修 | 多渠道自动切换可验证；限流准确；可按团队/成员/模型出用量报表与大盘；多模态 P1 可用；`pnpm type-check` 通过 |

> 原则：一次只推进一个模块；M1 先跑通主线 `接入 → 原生 /v1 网关 → 记账`，M2 再补路由兜底、统计报表与多模态。

---

## 17. 验收标准（可勾选）

### 17.1 数据模型 & 后端
- [ ] `ai_provider/channel/model/route/team/member/apikey/usage` 首次启动自动建表，无建表报错。
- [ ] 全部实体继承 `BaseEntity`、字段驼峰带 `comment`、可选项用 `dict`、**无任何外键**。
- [ ] 无 `ai_customer / ai_billing / ai_account` 等计费相关表；`ai_usage_log` 无 cost/amount 字段。
- [ ] `ai_channel.apiKey` 落库为密文；`ai_apikey` 无明文、仅 `keyHash` + `keyPrefix`，且带 `teamId/memberId`。
- [ ] 每个实体通用接口在 Swagger/前端可用；多表 `page` 已配 `select`，无重复字段报错。
- [ ] `npm run lint` 通过。

### 17.2 网关
- [ ] 用平台 Key 以 **OpenAI SDK** 调 `/v1/chat/completions` 成功，流式/非流式都通（D2/D3 验证）。
- [ ] `/v1/models`、`/v1/embeddings` 可用。
- [ ] 无效/禁用/过期 Key 返回 401；越权模型 403；超限 429；超 token 配额 403；上游故障 502/504。
- [ ] 同一 `requestId` 重复不重复计用量（幂等）。
- [ ] 换上游渠道（改路由）后，**调用方代码不变**仍可用（D3 验证）。

### 17.3 路由与兜底
- [ ] 某渠道 down 时，按 `failover` 自动切到候选渠道并成功返回。
- [ ] 熔断打开期间跳过故障渠道；恢复后自动放行。
- [ ] `route/preview` 能预告命中渠道；四种策略行为符合 12.1。

### 17.4 统计与归属
- [ ] RPM/RPD/并发超限被准确拦截且可解释。
- [ ] 每次调用落 `teamId/memberId/apiKeyId/modelName`；按团队/成员/模型出报表与明细一致（误差 < 0.1%）。
- [ ] 概览大盘数据与日志一致；导出可用。

### 17.5 多模态（P1）
- [ ] `/v1/images/generations`、`/v1/audio/transcriptions` 可返回结果；`extraUsage` 正确记图片数/音频时长。
- [ ] 多模态请求按调用次数计入配额与报表。

### 17.6 后台与权限
- [ ] 9 个页面在 9000 端口正常打开，增删改查通过。
- [ ] 角色-菜单权限生效（团队负责人只看本团队、成员只看自己）。
- [ ] 前端 `pnpm type-check` / `pnpm lint` 通过。

---

## 18. 风险与开放问题

### 18.1 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| 流式请求中途失败无法「换渠道重来」 | 调用方看到截断 | 首字节前可重试；首字节后向流内发错误事件并结束，记失败用量；提示重试 |
| 用量记账在极端并发下漏记/重记 | 中（统计不平） | requestId 幂等 + 异步/批量落库 + 补偿任务 + 日终对账 |
| 上游厂商计量口径不一（如缓存命中 token 计费不同） | 低（内部统计偏差） | 按厂商返回 usage 为准；差异口径在渠道 `extraConfig` 标注；定期抽检 |
| `ai_usage_log` 写入量大拖慢主库 | 中 | 异步/批量写、月分区、日汇总、必要时独立表 |
| 厂商 Key 泄露 | 高 | AES 加密存储、最小可见（脱敏）、可一键停用渠道、审计日志 |
| 成员超量突发把上游打爆 | 中 | 强制 per-key RPM/RPD + 渠道 TPM/并发 + 高用量告警 |
| 模型名/能力漂移（厂商下线旧模型） | 中 | `ai_model` 与 `ai_channel.models` 分离；下线模型仅需改路由，调用方不改代码 |

### 18.2 开放问题（需产品/业务确认 —— 只保留真正未定项）

1. **厂商优先级**：内部优先接哪几家（如 OpenAI/DeepSeek/通义/智谱/月之暗面）？先接 P0 的 1~2 家，其余按需。
2. **多模态优先级**：图像生成 / ASR / TTS / 视觉理解 的先后顺序与首批厂商？决定 P1 排期。
3. **是否要团队自助领 Key**：由运营统一发，还是团队负责人在后台自助生成本团队 Key？（影响是否加团队级后台权限与配额自助管理。）
4. **是否对接公司 LDAP / 统一身份（SSO）**：成员 `ai_member` 是否要与企业通讯录/SSO 同步？影响成员管理与登录。
5. **是否保留 prompt/response 原文**：是否需留存调用内容用于审计/排障？涉及隐私与存储，默认只存脱敏摘要（`errorMsg`），不存全文。

---

## 19. 附录

### 19.1 与现有 Cool Admin 能力的贴合（不臆造、只用已有）

| 本 PRD 需要 | 复用的现有能力 | 位置 |
|---|---|---|
| 调上游厂商 API | `axios` | `cool-admin-midway/package.json` |
| 限流/额度计数/熔断状态 | Redis（`cache-manager-ioredis-yet`） | `config.local/prod.ts` |
| 定时任务（健康检查/归档/聚合） | `modules/task` + `cron` | `cool-admin-midway/src/modules/task` |
| 文件/多模态素材上传 | `@midwayjs/upload` + `plugins/upload` | 上传插件 |
| 成员挂框架用户 | `BaseSysUserEntity` | `modules/base/entity/sys/user.ts` |
| 软删除/回收站 | `cool.crud.softDelete` + `modules/recycle` | 框架配置 / recycle |
| 免登录外部路由 | `@CoolTag(TagTypes.IGNORE_TOKEN)` | 参考 `dict/controller/admin/info.ts` |
| 接口文档 | `modules/swagger` | `cool-admin-midway/src/modules/swagger` |
| 图表/导出 | `plugins/echarts`、`plugins/excel` | 前端 plugins |

### 19.2 建议字典（可内联 `@Column({dict:[...]})`，推荐内联简化）
| 字典 | 值 |
|---|---|
| `aiProviderStatus` | 禁用 / 启用 |
| `aiProtocol` | openai / azure / anthropic / gemini / ollama / custom |
| `aiChannelStatus` | 禁用 / 启用 / 异常 |
| `aiQuotaUnit` | token / 次数 |
| `aiModelType` | 对话 / 向量 / 图像 / 重排 / 语音合成 / 语音识别 |
| `aiRouteStrategy` | 优先级 / 加权轮询 / 最快响应 / 随机 |
| `aiTeamStatus` | 禁用 / 启用 |
| `aiMemberRole` | 普通成员 / 团队负责人 |
| `aiApikeyStatus` | 禁用 / 启用 / 过期 |
| `aiUsageStatus` | 成功 / 失败 / 超时 / 限流 / 上游错误 |

### 19.3 菜单结构（后台「菜单管理」配置后导出 menu.json）
```
AI中台 (type 0, icon-robot)
├─ 概览大盘   /ai/dashboard   modules/ai/views/dashboard/index.vue   perms ai:dashboard:overview
├─ 厂商管理   /ai/provider    modules/ai/views/provider/index.vue    perms ai:provider:*
├─ 渠道管理   /ai/channel     modules/ai/views/channel/index.vue     perms ai:channel:*
├─ 模型登记   /ai/model       modules/ai/views/model/index.vue       perms ai:model:*
├─ 路由策略   /ai/route       modules/ai/views/route/index.vue       perms ai:route:*
├─ 团队管理   /ai/team        modules/ai/views/team/index.vue        perms ai:team:*
├─ 成员管理   /ai/member      modules/ai/views/member/index.vue      perms ai:member:*
├─ 平台密钥   /ai/apikey      modules/ai/views/apikey/index.vue      perms ai:apikey:*
├─ 调用日志   /ai/usage       modules/ai/views/usage/index.vue       perms ai:usage:*
└─ 用量报表   /ai/report      modules/ai/views/report/index.vue      perms ai:report:*
```
每个菜单下挂「新增/删除/修改/查询」等按钮权限（`type=2`），`perms` 按 10.1 命名。

### 19.4 状态机
```
渠道 ai_channel.status： 禁用 ⇄ 启用 ──(连续失败/探测失败)──▶ 异常 ──(恢复/手动)──▶ 启用
团队 ai_team.status：   启用 ⇄ 禁用（运营手动）
成员 ai_member.status： 启用 ⇄ 禁用（运营/团队负责人手动）
平台Key ai_apikey.status：启用 ──(到期)──▶ 过期 ；任意 ──(运营)──▶ 禁用
```

---

**文档结束。** 落地顺序建议：先按第 7 节建 8 张实体（M1）→ 第 8.1 节打通原生 `/v1` 网关与计量（M1）→ 第 12 节补路由与兜底（M2）→ 第 11 节补用量统计报表（M2）→ 第 14 节补多模态 P1（M2）→ 按第 9 节精修前端页面与实践。
