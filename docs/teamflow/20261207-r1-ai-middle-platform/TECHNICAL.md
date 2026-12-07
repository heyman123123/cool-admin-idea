基线依赖：无

# TECHNICAL · AI 中台模块（内部统一 AI 网关）

> 本文是 PRD / DESIGN 的落地技术设计：数据模型、API、前后端拆分、关键实现点、任务拆分。
> 定位：内部统一 AI 网关 + Key 分发与用量统计中台；对外原生 `/v1`（OpenAI 兼容，含 SSE）；**不计费、单租户**。
> 目标系统：`cool-admin-midway`（后端 8001）+ `cool-admin-vue`（前端 9000），沿用 cool-admin 8.x 写法（TypeORM 0.3.20 / Midway.js / Element Plus / `@cool-vue/crud`）。

## 0. 架构判断（一句话）

**新增一个后端模块 `modules/ai` + 一个前端模块 `src/modules/ai`**：后台 10 个页面走 cool-admin 标准 `@CoolController` CRUD；对外 `/v1` 网关控制器放在 `/admin` 之外（自动免 JWT），由 `AiGatewayService` 串起「鉴权→权限→限流→选路→上游→计量」一条流水线；密钥两类分治（厂商 Key AES-256-GCM 可解密 / 平台 Key 只存 sha256+前缀），用量以 `requestId` 唯一索引做幂等。**不改框架、不引第二套 UI 库、不新增重型依赖**（axios / Redis / upload / cron / uuid 均已内置）。

---

## 1. 与现有栈的贴合（必须照此落地）

| 约束 | 落地方式 |
|---|---|
| 模块化 | 后端 `src/modules/ai/`，前端 `src/modules/ai/`，一个业务域一个模块；不跨模块 import（加密/工具也放 `modules/ai/` 内） |
| 实体 | 全部继承 `import { BaseEntity } from '../../base/entity/base'`；表名 `ai_xxx`；字段驼峰 + `comment`；可选项用 8.x `dict`；**无 `@ManyToOne/@OneToMany` 外键**，关联靠 `xxxId` 逻辑关联；`tenantId` 继承自基类但恒为 `null` |
| 控制器 | 后台接口统一 `@Provide() @CoolController({ api:[...], entity, service })`，**不重写** `add/delete/update/info/list/page`；自定义动作写 `@Post/@Get` 方法 |
| 分页关联 | `pageQueryOp` / `listQueryOp` 里 `join`+`select`（多表必须 select），统计走 `nativeQuery` 并参数化 |
| 前端 | 页面放 `src/modules/ai/views/`，路由由后端菜单驱动（`menu.json` 的 `viewPath`）；CRUD 用 `cl-crud/cl-table/cl-upsert`；图表 `plugins/echarts`、导出 `plugins/excel`；service 由 eps 生成（`service.ai.provider.*`），自定义动作走 `service.request({url, method, data})` |
| 端口/代理 | 后端 8001，前端 9000，`/dev/` 代理到 `http://127.0.0.1:8001`（`src/config/proxy.ts` 已配） |
| 免登录网关 | `BaseAuthorityMiddleware`（`src/modules/base/middleware/authority.ts`）**只对 `/admin/` 前缀做 JWT 校验**；`/v1` 天然免 JWT，平台 Key 由网关自行鉴权 |
| 菜单 | 后端 `modules/ai/menu.json` 交给框架 initMenu 导入（不手写前端路由），结构参照 `modules/base/menu.json`（`type` 0 目录 / 1 菜单 / 2 权限，`viewPath` 指 `modules/ai/views/xxx.vue`） |

**新增环境依赖**：后端 `.env` 增加 `AI_SECRET=<32 字节随机串>`（厂商 Key 加密主密钥），并写入 `.env.example` 说明。缺失时服务启动/加密调用**快速失败并报错**，不得静默降级。

---

## 2. 数据模型与存储

9 张表（M1 建 8 张，`ai_usage_daily` 为 P2 可选）。全部 `@Entity('ai_xxx')` 继承 `BaseEntity`。**无外键**，用 `xxxId` 逻辑关联。索引只对高频查询列建。

### 2.1 实体清单

**`ai_provider` 厂商**（表 `ai_provider`）
| 字段 | 类型 | 说明 |
|---|---|---|
| name | varchar(100) | 厂商名称 |
| code | varchar(50) | 唯一标识（index） |
| protocol | varchar(20) | 协议 `dict:['openai','azure','custom']` default 0 |
| status | tinyint | `dict:['停用','启用']` default 1 |
| remark | varchar(255) nullable | 备注 |

**`ai_channel` 渠道 = 一把厂商 Key 的一次接入**（表 `ai_channel`）
| 字段 | 类型 | 说明 |
|---|---|---|
| providerId | int index | 所属厂商 |
| name | varchar(100) | 渠道名 |
| baseUrl | varchar(255) | 上游 BaseURL |
| apiKeyCipher | text | **加密后的厂商 Key**（AES-256-GCM，`iv:tag:ct` base64） |
| apiKeyPrefix | varchar(16) | Key 脱敏前缀（展示用，如 `sk-abcd`） |
| models | text | 上游真实模型名，JSON 数组字符串，如 `["deepseek-chat"]` |
| weight | int default 1 | 权重 |
| priority | int default 0 | 优先级（越大越先） |
| timeout | int default 60000 | 超时 ms |
| tpm | int nullable | 每分钟 token 上限 |
| concurrency | int nullable | 并发上限 |
| status | tinyint | `dict:['停用','正常','异常','熔断中']` default 1 |
| failCount | int default 0 | 连续失败次数 |
| lastCheckTime | varchar(20) nullable | 最近检测时间 |
| lastCheckResult | varchar(255) nullable | 最近检测结果 |
| extraConfig | text nullable | 额外配置 JSON（计量口径备注等） |

**`ai_model` 对外逻辑模型契约**（表 `ai_model`）
| 字段 | 类型 | 说明 |
|---|---|---|
| name | varchar(100) unique index | 对外模型名（契约） |
| capability | varchar(20) | `dict:['chat','embedding','vision','image','asr','tts']` |
| isPublic | tinyint default 0 | 是否对成员开放 `dict:['否','是']` |
| status | tinyint | `dict:['停用','启用']` default 1 |
| remark | varchar(255) nullable | 备注 |

**`ai_route` 路由策略**（表 `ai_route`，按 `modelName` 一条）
| 字段 | 类型 | 说明 |
|---|---|---|
| modelName | varchar(100) index | 关联 `ai_model.name` |
| strategy | varchar(20) | `dict:['priority','weighted','fastest','random']` default 0 |
| maxRetry | int default 1 | 失败最多换渠道次数 |
| failover | tinyint default 1 | 故障转移开关 `dict:['关','开']` |
| timeout | int default 60000 | 总超时 ms |
| channels | text | 渠道池 JSON：`[{channelId, weight, priority, enabled}]` |
| status | tinyint | `dict:['停用','启用']` default 1 |

**`ai_team` 团队**（表 `ai_team`）
| 字段 | 类型 | 说明 |
|---|---|---|
| name | varchar(100) | 团队名 |
| leaderUserId | int nullable | 负责人（枚举 `base_sys_user.id`） |
| status | tinyint | `dict:['停用','启用']` default 1 |
| remark | varchar(255) nullable | 备注 |

**`ai_member` 成员**（表 `ai_member`）
| 字段 | 类型 | 说明 |
|---|---|---|
| teamId | int index | 所属团队 |
| name | varchar(60) | 姓名 |
| userId | int nullable index | 可挂框架用户 `base_sys_user.id` |
| email | varchar(120) nullable | 邮箱（列表脱敏） |
| status | tinyint | `dict:['停用','启用']` default 1 |
| remark | varchar(255) nullable | 备注 |

**`ai_apikey` 平台对外 Key**（表 `ai_apikey`）
| 字段 | 类型 | 说明 |
|---|---|---|
| teamId | int index | 归属团队 |
| memberId | int nullable index | 归属成员（可空=团队级 Key） |
| name | varchar(100) | Key 名称/用途 |
| keyHash | char(64) unique index | sha256 摘要（**只存 hash**） |
| keyPrefix | varchar(16) | 明文前缀（前 8 位，展示用） |
| allowedModels | text nullable | 允许模型 JSON 数组，null=全部 |
| rpm | int default 60 | 每分钟请求上限 |
| rpd | int default 0 | 每天请求上限（0=不限） |
| tokenQuota | bigint nullable | token 总配额（null=不限） |
| usedTokens | bigint default 0 | 已用 token（累加） |
| ipWhitelist | varchar(255) nullable | IP 白名单逗号分隔（空=不限） |
| expiresAt | varchar(20) nullable | 到期时间 |
| status | tinyint | `dict:['停用','正常','已过期']` default 1 |
| lastUsedTime | varchar(20) nullable | 最近使用时间 |

**`ai_usage_log` 调用明细（无金额）**（表 `ai_usage_log`，高频写入/月归档）
| 字段 | 类型 | 说明 |
|---|---|---|
| requestId | varchar(64) unique index | 贯穿全链路，**幂等键** |
| teamId | int index nullable | 团队 |
| memberId | int nullable | 成员 |
| apiKeyId | int index nullable | 平台 Key |
| channelId | int nullable | 渠道 |
| modelName | varchar(100) index nullable | 平台模型名 |
| promptTokens | int default 0 | 输入 token |
| completionTokens | int default 0 | 输出 token |
| totalTokens | int default 0 | 合计 |
| extraUsage | text nullable | 多模态口径 JSON（`{images:1}` / `{audioSeconds:12}`） |
| duration | int default 0 | 总耗时 ms |
| firstTokenMs | int nullable | 首字节耗时 ms（流式） |
| isStream | tinyint default 0 | 是否流式 |
| httpStatus | int nullable | 返回 HTTP 状态 |
| status | tinyint | `dict:['失败','成功']` default 1 |
| errorCode | varchar(40) nullable | 错误码（AC-6） |
| errorMsg | varchar(500) nullable | 错误摘要（脱敏，不存原文） |
| clientIp | varchar(64) nullable | 客户端 IP |
| （createTime 来自基类） | | 时间维度 |

> 索引：`(createTime)`、`(teamId, createTime)`、`(apiKeyId, createTime)`、`(modelName, createTime)`；`requestId` 唯一。**不建** `(requestId)` 普通索引（唯一索引已覆盖）。写入量大时按 `createTime` 月归档冷存（PRD 默认在线 90 天）。

**`ai_usage_daily` 用量日汇总（P2 可选）**：`date(varchar10)`、`teamId`、`memberId`、`modelName`、`channelId`、`requests`、`promptTokens`、`completionTokens`、`totalTokens`；唯一键 `(date, teamId, memberId, modelName, channelId)`。报表量大时由明细聚合生成，加速查询。

### 2.2 存储与写策略
- 数据库：MySQL（`@midwayjs/typeorm` 0.3.20），实体放 `modules/ai/entity/`，首次启动 initDB 自动建表。
- `ai_usage_log` 写入：**直接 `repository.insert()` + `requestId` 唯一索引保证幂等**（重复插入捕获 `ER_DUP_ENTRY` 视为已记，不报错）；高并发下可后续加批量/异步，本期先直写 + 索引优化，满足 AC-12。
- `ai_apikey.usedTokens` 累加用 `UPDATE ... SET usedTokens = usedTokens + ?`（原子），避免读改写竞态。
- `ai_channel.apiKeyCipher` 加密串格式：`base64(iv) + ':' + base64(authTag) + ':' + base64(ciphertext)`；`ai_channel.apiKeyPrefix` 单独存脱敏前缀（不影响解密）。

---

## 3. 后端模块与文件清单

```
cool-admin-midway/src/modules/ai/
  config.ts                     # name/description/middlewares:[]（网关鉴权走 service，不挂全局中间件）
  menu.json                     # 10 个页面 + 权限点（type 0/1/2，viewPath 指 modules/ai/views/*.vue）
  db.json                       # 可选初始数据（空表即可）
  entity/
    provider.ts channel.ts model.ts route.ts
    team.ts member.ts apikey.ts usage_log.ts usage_daily.ts
  controller/admin/
    provider.ts channel.ts model.ts route.ts team.ts member.ts apikey.ts
    log.ts                      # 只读：api:['page','list','info']
    report.ts                   # GET/POST /admin/ai/report/usage
    dashboard.ts                # GET /admin/ai/dashboard/overview
  controller/gateway/
    chat.ts                     # POST /v1/chat/completions（@CoolController({prefix:'/v1'})）
    embeddings.ts               # POST /v1/embeddings
    models.ts                   # GET  /v1/models
    image.ts                    # POST /v1/images/generations（P1）
    audio.ts                    # POST /v1/audio/transcriptions、/v1/audio/speech（P1/P2）
  service/
    crypto.ts                   # AES-256-GCM 加解密 + sha256 + 生成平台 Key
    key.ts                      # 平台 Key 校验/权限/生成/重置
    ratelimit.ts                # Redis 令牌桶 RPM/RPD/并发/token 配额
    router.ts                   # 四策略选渠道 + 熔断（Redis）
    upstream.ts                 # axios 调上游（含 SSE 流式转发）
    usage.ts                    # 幂等写用量 + 明细查询 + 报表聚合
    report.ts                   # 报表/大盘聚合（原生 SQL 参数化）
    gateway.ts                  # 编排：鉴权→权限→限流→选路→上游→计量→兜底
    provider.ts channel.ts model.ts route.ts team.ts member.ts apikey.ts  # CRUD service（extends BaseService）
  utils/
    openai-error.ts             # AiGatewayError + 统一 OpenAI 错误体
    sse.ts                      # SSE 帧写、心跳、[DONE]
    tokens.ts                   # 无 usage 时的 token 估算兜底
```

> `models` 命名冲突：`entity/model.ts` 与 `service/model.ts` 同模块内不同目录，import 用相对路径 `../../entity/model`、`../../service/model`；controller 的 `entity:` 传实体类。

---

## 4. API 设计

### 4.1 后台接口（`/admin/ai/*`，JWT 鉴权 + 数据权限）

标准 CRUD（由 `@CoolController` 自动生成）：`/{entity}/{add|delete|update|info|page|list}`（`info` 为 GET，其余 POST）。`ai_usage_log` 只读（`api:['page','list','info']`，无 add/update/delete）。

| 方法 | 路径 | 参数 | 返回 | 说明 |
|---|---|---|---|---|
| POST | `/admin/ai/channel/test` | `{id}` | `{ok:boolean, latencyMs:number, error?:string}` | 测试连通（解密 Key 调上游 `/models`） |
| POST | `/admin/ai/channel/setStatus` | `{id, status}` | `{code:200}` | 停用/恢复（危险，二次确认） |
| POST | `/admin/ai/apikey/regenerate` | `{id}` | `{plainKey:string}` | 重新生成（旧 Key 立即失效；**仅响应出现一次**） |
| POST | `/admin/ai/apikey/setStatus` | `{id, status}` | `{code:200}` | 停用/启用 |
| POST | `/admin/ai/apikey/create` | Key 表单 | `{plainKey:string}` | **生成新 Key**（普通 add 无法回传明文，故单独动作） |
| POST | `/admin/ai/route/preview` | `{modelName}` | `{channel:{id,name}, strategy}` | 预告命中渠道（AC-10） |
| GET | `/admin/ai/report/usage` | `from,to,dimension(team/member/model/channel/apikey)` | `{trend:[], rows:[], total:{}}` | 报表（分组+合计，误差 ≤0.1%） |
| GET | `/admin/ai/dashboard/overview` | `range(today/7d/month)` | `{kpi, trend, channelHealth, topTeams, topModels, quotaAlerts}` | 概览大盘 |

**数据权限**：`team`/`member`/`apikey`/`log`/`report`/`dashboard` 的 `page`/聚合查询重写，依据 `ctx.admin`（框架用户）在 service 内过滤：超管/接入管理员→全量；团队负责人（`ai_team.leaderUserId == ctx.admin.userId`）→ `teamId in 本团队`；普通成员→`memberId == 本人`（经 `ai_member.userId == ctx.admin.userId` 映射）。**行级过滤以后端为准**，前端只做菜单显隐。

### 4.2 网关接口（`/v1/*`，平台 Key 鉴权，免 JWT）

`@CoolController({ prefix: '/v1' })` 放在 `controller/gateway/*.ts`，方法用 `@Post/@Get`。鉴权链由 `AiGatewayService` 在 controller 内调用执行（不是全局中间件，避免污染其他模块）。

| 方法 | 路径 | 鉴权/说明 |
|---|---|---|
| POST | `/v1/chat/completions` | `Authorization: Bearer sk-平台key`；`stream=true` 走 SSE |
| POST | `/v1/embeddings` | 同上 |
| GET | `/v1/models` | 返回该 Key 可用且 `isPublic` 的模型（OpenAI `{object:'list',data:[{id,object:'model',...}]}`） |
| POST | `/v1/images/generations` | P1 文生图 |
| POST | `/v1/audio/transcriptions` | P1 multipart（`@midwayjs/upload`） |
| POST | `/v1/audio/speech` | P2 TTS |

**请求**：与 OpenAI 一致透传 body（`model` = 平台模型名）。网关把 `model` 换成渠道真实模型名后再发上游。

**非流式响应**：原样透传上游 JSON（含 `usage`），字段与 OpenAI 一致（AC-3）。
```json
{"id":"chatcmpl-xxx","object":"chat.completion","created":1700000000,
 "model":"deepseek-chat","choices":[{"index":0,"message":{"role":"assistant","content":"..."},"finish_reason":"stop"}],
 "usage":{"prompt_tokens":12,"completion_tokens":30,"total_tokens":42}}
```

**流式（SSE，AC-4）**：响应头 `Content-Type: text/event-stream`、`Cache-Control: no-cache`、`Connection: keep-alive`；逐块 `data: {chunk}\n\n`；结束 `data: [DONE]\n\n`。实现用 `ctx.res` 直写并 `ctx.respond = false`（见 §6.1）。

### 4.3 统一错误码（AC-6）

`utils/openai-error.ts` 定义 `AiGatewayError(code, message, httpStatus)`，并输出 OpenAI 错误体：
```json
{"error":{"message":"...","type":"ai_error","code":"AI_INVALID_KEY"}}
```
| 场景 | HTTP | code |
|---|---|---|
| 无效/禁用/过期 Key | 401 | `AI_INVALID_KEY` |
| 无模型权限 / IP 不允许 / 超 token 配额 | 403 | `AI_NO_PERMISSION` |
| RPM/RPD/并发超限 | 429 | `AI_RATE_LIMITED` |
| 模型不存在或未开放 | 404 | `AI_MODEL_NOT_FOUND` |
| 上游错误且无可用渠道 | 502 | `AI_UPSTREAM_ERROR` |
| 上游超时 | 504 | `AI_TIMEOUT` |

---

## 5. 前端页面、组件拆分与状态管理

### 5.1 模块结构
```
cool-admin-vue/src/modules/ai/
  config.ts                    # ModuleConfig（views 注册可选；主路由由 menu.json 驱动）
  index.ts                     # useAi() 导出（如需共享 store）
  views/
    dashboard.vue              # 概览大盘（KPI 卡 + 趋势折线 + 渠道健康 + Top 榜 + 配额告警）
    provider.vue               # 厂商管理（cl-crud）
    channel.vue                # 渠道管理（cl-crud + 测试连通 + 脱敏 Key 列 + 抽屉 720px）
    model.vue                  # 模型管理（cl-crud，模型名唯一校验）
    route.vue                  # 路由策略（左模型列表 + 右渠道池 + 策略单选 + 路由预览）
    team.vue                   # 团队管理（cl-crud）
    member.vue                 # 成员管理（cl-crud，邮箱脱敏）
    apikey.vue                 # 平台密钥（cl-crud + 生成 Key 一次性弹窗 + 重置/停用）
    log.vue                    # 调用日志（只读，筛选 + 详情抽屉）
    report.vue                 # 用量报表（维度切换 + 趋势 + 汇总表 + 导出 Excel）
  components/
    secret-key-dialog.vue      # 生成成功：完整 Key 一次性展示 + 复制 + 「我已保存」阻断关闭（AG-3）
    status-tag.vue             # 状态 Tag（色点+文字+颜色三重编码）
    quota-bar.vue              # 配额进度条（<80 primary / ≥80 warning / >100 danger）
    kpi-card.vue               # KPI 数字块（28px tabular-nums 不换行 min-height 96）
  hooks/
    use-usage.ts               # 报表/大盘数据拉取（service.request 封装 + 防抖 + loading）
```

### 5.2 页面与组件复用
- CRUD 页统一 `cl-crud > [cl-refresh-btn, cl-add-btn, cl-multi-delete-btn, cl-flex1, 筛选, cl-search-key] > cl-table > pagination > cl-upsert`（照 `dict/views/list.vue` 即可）。
- `channel.vue`、`apikey.vue` 的敏感字段用 `el-input type=password show-password`；表格 Key 列固定渲染 `keyPrefix + '••••'`（**任何列/导出/tooltip 不出现完整 sk-**）。
- 自定义动作（测试连通/重置/预览/报表/大盘）走 `service.request({ url:'/admin/ai/...', method, data })`（`useCool().service`）。
- 按钮一致性：主操作实心 primary、次操作 plain、危险操作 danger + `el-message-box` 二次确认（文案写清后果）。

### 5.3 状态管理
- **CRUD 页**：`useCrud/useTable/useUpsert` 内部状态（表格/表单/分页/搜索），无自定义 store。
- **报表/大盘**：页面内 `ref` 维护筛选（时间范围、维度、模型、团队），`hooks/use-usage.ts` 统一拉数与 200ms 防抖；图表与表格共用同一筛选状态；空数据 → 「暂无数据」占位，错误 → 区块 `el-result` + 重试（不整页红屏）。
- **枚举**：状态/能力/策略等固定集合直接用 `dict` 常量或 `useDict`，不在前端硬编码中文重复维护。
- **权限**：菜单显隐由后端返回；按钮级用 `service.xxx._permission`（eps 提供）；**行级数据过滤后端兜底**。

---

## 6. 关键实现点与边界

### 6.1 流式 SSE（AC-4，最高风险点）
- 控制器拿到 `ctx`，`AiUpstreamService.chatStream` 用 `axios({ responseType:'stream' })` 调上游；`ctx.status=200`，`ctx.set({...})`，**`ctx.respond = false` 后直接操作 `ctx.res`**，逐块 `ctx.res.write(data)`，结束 `ctx.res.end()`。
- 上游若返回标准 SSE，按行解析 `data: ` 帧，原样转发（保 OpenAI 分帧）；末尾补 `data: [DONE]\n\n`。
- **计量**：优先请求上游 `stream_options:{include_usage:true}`，用最后一块 `usage`；上游不返回时用 `utils/tokens.ts` 估算（`字符数/4` 口径）并标记 `extraUsage.estimated=true`。累计 `completionTokens` 以边写边累加为准。
- **失败边界**：首字节前失败可换渠道重试；**首字节后失败**在流内发一条 `data: {"error":{...}}\n\n` 再 `[DONE]` 结束，记失败用量，提示重试（PRD 风险表已定）。
- 心跳：长连接可每 15s 写 `: ping\n\n` 注释帧保活（可选）。
- `firstTokenMs` 记首块到达时间。

### 6.2 用量计量与幂等（AC-5，AG-1）
- 每个请求生成 `requestId = uuid.v4()`（贯穿：上游 header `X-Request-Id`、日志、用量；对外响应可回 `X-Request-Id`）。
- `usage.record()` 写 `ai_usage_log`，**依赖 `requestId` 唯一索引**做幂等：重复插入捕获 `ER_DUP_ENTRY` 静默忽略（同一请求只记一次）。
- 失败/超时/限流/上游错误**也落一条**（status=失败 + errorCode），保证「失败也记账」。
- 报表/明细一致性：报表聚合直接 `SUM(ai_usage_log)`，与明细同源；前端合计行 = 分组求和（误差 ≤0.1%，无二次口径换算）。

### 6.3 平台 Key 安全（AC-9，AG-3）
- 生成：`sk-` + 32 位随机（`crypto.randomBytes`），明文**仅生成接口响应返回一次**；库中只存 `sha256(plain)` + `keyPrefix`（前 8 位）+ `keyHash`。
- 校验：对传入 Key `sha256` 后按 `keyHash` 查 `ai_apikey`（unique index，O(1)）；校验 `status/expiresAt`。
- 重置：删旧 hash 换新 hash（旧 Key 立即失效）；停用：`status=0`。**日志/导出/列表永不出现完整 sk-**（列表渲染 `keyPrefix+'••••'`）。
- 厂商 Key：`crypto.ts` 用 `AI_SECRET` 派生的 32 字节密钥做 AES-256-GCM；解密仅在上游调用时进行，内存中用完即弃，不写日志。

### 6.4 选路与兜底（AC-7/AC-10）
- `router.pick(modelName, exclude)`：读 `ai_route` 渠道池 → 过滤停用/熔断中 → 按 `strategy` 排序：
  - `priority`：按 priority 降序；
  - `weighted`：按 weight 加权随机；
  - `fastest`：按 Redis 中 EWMA 延迟升序；
  - `random`：随机。
- 熔断：Redis `ai:cb:{channelId}` 连续失败计数达阈值 → 置 `ai_channel.status=熔断中` + 记 `openedAt`，60s 内跳过；恢复探测放行成功后清零。
- `gateway` 兜底循环：`for attempt in 0..maxRetry`：pick → upstream → 成功则 break；5xx/超时/429 且 `failover=1` 则 `exclude.push(channelId)` 换下一个；**全程只记一次用量**（requestId 幂等）。全部失败 → 502/504。

### 6.5 限流与配额（AC-2/AC-6）
- Redis 计数（`midwayCache` 或 ioredis）：
  - RPM：`ai:rl:m:{keyId}:{yyyyMMddHHmm}` `INCR` + `EXPIRE 120`；
  - RPD：`ai:rl:d:{keyId}:{yyyyMMdd}`（**按 Asia/Shanghai 日界**）+ `EXPIRE 90000`；
  - 并发：`INCR ai:cc:{keyId}`，`finally` 中 `DECR`，并设过期防止泄漏；
  - token 配额：`apiKey.usedTokens + 本次 >= tokenQuota` → 403 `AI_NO_PERMISSION`。
- 超限统一 429 `AI_RATE_LIMITED`；限流判断在调上游前，避免浪费上游额度。

### 6.6 数据权限（AC-11）
- service 的 `page`/聚合方法重写：解析 `ctx.admin`（userId/username），查 `ai_team`（leaderUserId）与 `ai_member`（userId）得可见范围，拼接参数化 WHERE。超管 `admin` 用户名直通全量。
- 前端只做菜单显隐与按钮权限，**不承担行级安全**。

### 6.7 性能（AC-12）
- 网关无状态（不持有会话），可水平扩展；单实例 ≥500 SSE 并发靠 Koa 异步 + 流式直写，不缓冲整包。
- 非流式网关自身开销 P95 < 50ms：鉴权（一次 indexed 查询 + 内存 sha256）、限流（一次 Redis 往返）、选路（内存/一次 Redis），上游调用不计入。**避免在请求路径上做大 SQL 聚合**。
- 用量写入用最简 insert；重查询（报表）走索引 + 只读页；必要时启用 `ai_usage_daily`。

### 6.8 多模态（AC-13，M2）
- 视觉理解：`messages[].content` 含 `image_url` 时透传给支持 vision 的渠道；`extraUsage` 记图片数。
- 文生图 / ASR：`/v1/images/generations`、`/v1/audio/transcriptions`（multipart，`@midwayjs/upload` 取文件流透传上游）；`extraUsage` 记 `{images:n}` / `{audioSeconds:s}`；按调用次数计入配额与报表。TTS 列 P2。

### 6.9 审计与保留（AC-14）
- `requestId` 全链路贯穿；调用日志页可按 `requestId` 精确检索；日志**只读不删只归档**（月归档冷存）；配置类走框架软删除/回收站。
- 不存 prompt/response 原文（PRD 默认隐私优先）。

### 6.10 网关路由与鉴权边界（易错）
- 网关控制器 `@CoolController({ prefix:'/v1' })` + `@Provide()`，**不要加 `@CoolTag(IGNORE_TOKEN)` 到 `/admin` 控制器**以外的逻辑；`/v1` 不在 `/admin/` 前缀下，`BaseAuthorityMiddleware` 不会拦，平台 Key 由 `gateway` 自校验。
- **不要**把网关鉴权写成 `globalMiddlewares`（会影响全站）；如需中间件化，只允许模块级 `middlewares` 且内部判断 `url.startsWith('/v1')`。

### 6.11 工程收尾（PRD §10，必须落任务）
- **切分支**：从当前 HEAD `9670558` 切/切到 `feat/ai-middle-platform`（仓库已存在同名分支，与 main 同提交），**不在 main 开发**。
- **保留未提交目录**：`docs/teamflow/` 属本需求产物，收尾随代码一起提交到 `feat/ai-middle-platform`。
- **根 `.gitignore` 补齐**（当前仅 `docker-data`）：补 `.DS_Store`、`.idea/`、`.vscode/`、`.env`、`.env.*`、`*.log`、`logs/`、`coverage/`、`*.tsbuildinfo`、`pnpm-store/`、`*.local` 等（子项目已覆盖各自规则，根级只补通用项）。
- **提交**：实现完成后提交到 `feat/ai-middle-platform`。

---

## 7. 测试策略

| 层级 | 内容 | 位置/方式 |
|---|---|---|
| 单元 | `crypto` 加解密往返、`sha256`、平台 Key 生成/前缀；`tokens` 估算；`router` 四策略排序（构造渠道池）；`utils/openai-error` 错误体 | `modules/ai/**/*.spec.ts`（jest 已在 devDependencies），或用独立 node 脚本跑通 |
| 集成 | 用 axios mock 上游：非流式 chat 透传 + 计量；SSE 分帧顺序 + `[DONE]`；失败换渠道只记一次；`requestId` 幂等（重复插入不翻倍）；限流 429；错误码映射 | `gateway` service 级测试 |
| 接口冒烟 | 起后端 8001：`curl /v1/models`（带平台 Key）、`curl /v1/chat/completions` 非流式/流式；后台 CRUD 增删改查 200 | curl 脚本 |
| 端到端 | 官方 OpenAI SDK 仅改 `base_url` + 平台 Key 调 chat/embeddings/models（AC-3） | 一段 Python/Node 脚本 |
| 质量门禁 | 后端 `npm run lint`；前端 `pnpm type-check` + `pnpm lint`；无外键、字段驼峰带 comment、dict 写法 | 命令 |

> 自检边界：本阶段只做**交付自检**（跑 lint/type-check、修自己发现的问题、记录结论），**不产出 QA-REPORT/ACCEPTANCE、不跑跨浏览器/活环境全矩阵**——那是 QA 与验收阶段的活。

---

## 8. 任务拆分（按文件边界并行；含 git 动作）

> 无 pipeline 预派任务，以下为可并行任务清单。`files`=要改的文件（ownership），`reads`=只读依赖（决定执行顺序）。同批 files 互不相交即可并行；下游把上游 files 放进 reads 来排序。

| # | 任务 | files（改） | reads（读） | 说明 |
|---|---|---|---|---|
| T1 | 后端骨架：config + 9 实体 + menu/db | `modules/ai/config.ts`、`modules/ai/entity/*.ts`、`modules/ai/menu.json`、`modules/ai/db.json` | 现有 `modules/base/entity/base.ts`、`modules/base/menu.json` | 建表、菜单、模块声明；先落地供其它任务 import |
| T2 | 加密与 Key 基础：crypto + openai-error + tokens | `service/crypto.ts`、`utils/openai-error.ts`、`utils/tokens.ts` | T1 实体 | AES-256-GCM / sha256 / 错误体 / token 估算 |
| T3 | 平台 Key 服务：key | `service/key.ts` | T1 实体、T2 crypto、`base_sys_user`（成员映射） | 校验/权限/生成/重置/停用 |
| T4 | 限流并发：ratelimit | `service/ratelimit.ts` | T1 实体、T2 openai-error | Redis RPM/RPD/并发/配额 |
| T5 | 路由熔断：router | `service/router.ts` | T1 实体 | 四策略 + 熔断 Redis |
| T6 | 上游适配：upstream + sse | `service/upstream.ts`、`utils/sse.ts` | T1 实体、T2 crypto/tokens | axios 非流式/流式、multipart |
| T7 | 用量与报表：usage + report | `service/usage.ts`、`service/report.ts` | T1 实体 | 幂等写、明细查询、报表/大盘聚合 |
| T8 | 网关编排 + 网关控制器 | `service/gateway.ts`、`controller/gateway/chat.ts`、`embeddings.ts`、`models.ts`、`image.ts`、`audio.ts` | T2 T3 T4 T5 T6 T7 | 串联流水线 + `/v1` 路由；依赖前序，串行 |
| T9 | 后台 CRUD service + 控制器 | `service/provider.ts`、`channel.ts`、`model.ts`、`route.ts`、`team.ts`、`member.ts`、`apikey.ts`、`service/dashboard.ts`、`controller/admin/*.ts`（10 个） | T1 T2 T3(preview 可选) T5(route/preview) T7(report 复用) | 10 页 CRUD + 自定义动作 + 数据权限 |
| T10 | 前端 AI 模块 + 10 页面 + 组件 | `src/modules/ai/config.ts`、`index.ts`、`views/*.vue`(10)、`components/*.vue`、`hooks/use-usage.ts` | 后端 eps（T1/T9 完成后生成 `service.ai.*`） | 页面/一次性 Key 弹窗/图表/导出 |
| T11 | 工程收尾：根 .gitignore + 分支提交 | `.gitignore`（根）、`cool-admin-midway/.env.example` | — | 切 `feat/ai-middle-platform`、补 gitignore、把 `docs/teamflow/` 一并提交 |
| T12 | 交付自检（非 QA） | 无（修复则就地改对应文件） | 全部 | 跑 `npm run lint`、`pnpm type-check`/`pnpm lint`，冒烟 `/v1/models`，记录结论；不写 QA/验收报告 |

**并行波次建议**：T1 →（T2/T4/T5 并行）→（T3/T6/T7 并行）→（T8、T9 可按 files 拆批并行，T8 依赖 T6/T7、T9 依赖 T7）→ T10 → T11 → T12。T11 的 git 动作（切分支/gitignore/提交）必须执行，不得丢失。

**依赖纪律**：T8 的 reads 含 T2~T7 全部产出文件（保证排序在计量/上游之后）；T9 的 reads 含 T7（报表复用）；T10 的 reads 含后端 eps（T1/T9 完成后才能拿到 `service.ai.*` 类型）。其余独立文件的任务无 reads，可同波并行。

---

**文档结束。** 落地顺序：先 T1 建表建菜单 → T2/T3 密钥地基 → T4~T7 能力服务 → T8 打通 `/v1` 主线（非流式先通、再流式）→ T9 后台 10 页 → T10 前端 → T11 收尾提交 → T12 自检。
