# ACCEPTANCE · AI 中台模块（20261207-r1）

> 终验（第 2 轮，对第 1 轮 P1 缺陷 BUG-001 修复后的交付做验收）
> 验收人：产品/验收负责人　日期：2026-12-07
> 分支 / 基线：`main`，HEAD `9670558`（`feat/ai-middle-platform` 同基点；按 ADR-2026-08-27 由 host 在验收后统一切分支提交）
> 依据：`PRD.md`（15 条 AC + 5 条 anti-goal）、`TECHNICAL.md`、`DESIGN.md`、`QA-REPORT.md`、AGENTS.md

## 一、结论

**功能与质量门基本达标，但有 1 项架构层面重复实现需返工（M3 质量门），本轮判 ⚠️ 有条件通过。**

- 第 1 轮唯一 P1 阻断 BUG-001（`cool-admin-vue/build/cool/eps.d.ts`/`eps.json` 被错误重生成致前端 `type-check` exit 1）**已修复复验通过**：`build/cool/` 与 HEAD 无 diff，`pnpm type-check` exit 0 / 0 error。
- 15 条 AC 均已落地实现且有静态/单测证据；质量门（后端 lint、后端 tsc、前端 type-check、前端 eslint）本轮验收端复跑全绿。
- **阻断项（须返工）**：数据范围（团队/成员）过滤逻辑在 `service/usage.ts` 与 `service/report.ts` 各实现一份 `getScope()`（约 25 行，除 `private` 与一行注释外完全一致），属 QA 已记录的 BUG-002。按 M3 质量门「obvious duplicated implementation / should-have-extracted → ⚠️」，判为返工项而非通过的观察项——因该逻辑为 AC-11 数据权限的安全相关代码，双份实现存在漂移导致越权/漏权的真实风险。
- 环境限制项（`/v1` 端到端、建表、报表=明细比对、数据权限实登录、多模态真实调用、视觉走查、容量压测）本机未起 MySQL/Redis、沙箱无法启浏览器，列「人工补测清单」，非交付缺陷。

## 二、验收依据与验证环境

- 运行环境：Node 24 / macOS；后端 jest+ts-jest、`tsc --noEmit`、`npm run lint`(mwts)、前端 `vue-tsc`、`eslint` 均沙箱内可跑。
- 环境限制（非缺陷）：MySQL 3306 / Redis 未启、8001 被占用 → 无法真起服务跑 `/v1` curl 与建表；沙箱内受限 token 无法启 Chromium → 端到端与视觉列为人工补测。

## 三、逐条 AC 验收表

| AC | 期望（摘要） | 验收证据（本轮端实测/静态核对） | 结论 |
|---|---|---|---|
| AC-1 | 后台配置接入新厂商 ≤4h、无需改代码 | 厂商/渠道/模型/路由 CRUD + `channel/test` 连通测试齐备（controller/admin 10 页 + service） | ✅ 通过（耗时需运营实操记录，属人工） |
| AC-2 | 平台 Key 生成 + allowedModels/rpm/rpd/ipWhitelist/expiresAt/tokenQuota 限制 | `entity/apikey.ts` 字段齐全（keyHash/keyPrefix/allowedModels/rpm/rpd/tokenQuota/ipWhitelist/expiresAt） | ✅ 通过 |
| AC-3 | OpenAI SDK 仅改 base_url 可调 chat/models/embeddings、含 usage | `/v1/chat/completions`、`/v1/models`、`/v1/embeddings` 5 路由 prefix `/v1` 静态核对 16/16 断言通过；gateway 单测通过 | ✅ 通过（真调端到端列人工补测） |
| AC-4 | SSE `data:` 分帧 + `[DONE]` + 流式计量 | `utils/sse.ts`（init/write/comment/end/error/heartbeat）；upstream/gateway/key 单测覆盖 SSE 与 `[DONE]` | ✅ 通过 |
| AC-5 | 每次调用落用量、requestId 幂等、报表=明细误差 ≤0.1% | `usage.ts` requestId 唯一索引幂等（ER_DUP_ENTRY 视为已记）；`check-usage-report.cjs` 31/31 通过（record 幂等、getScope 四分支、rows/total 同 WHERE） | ✅ 通过（误差比对需连库，列人工补测） |
| AC-6 | 401/403/429/404/502/504 统一错误码 | `utils/openai-error.ts` 六码映射（AI_INVALID_KEY=401…AI_TIMEOUT=504）；crypto.spec 错误体映射用例通过 | ✅ 通过 |
| AC-7 | 故障兜底：maxRetry 内换渠道、同请求只记一次用量、成功率 ≥95% | gateway.ts failover 循环（maxRetryOf/failoverOf）+ 单次 `usageService.record`（第 766 行终态一次）；gateway 单测通过 | ✅ 通过（成功率 ≥95% 需压测，列人工补测） |
| AC-8 | 换渠道/路由调用方零改造、仅暴露平台模型名 | 路由/渠道与上游解耦，`base_url` 与请求契约不变；渠道真实模型名/厂商 Key 不外泄 | ✅ 通过（换渠道实战可人工复验） |
| AC-9 | 厂商 Key AES-256-GCM 加密、平台 Key 仅存 hash、可禁用/重置 | `crypto.ts` 唯一加解密实现（加解密往返、GCM 篡改拒绝、缺 AI_SECRET 快速失败 14/14）；apikey 仅 keyHash+keyPrefix | ✅ 通过 |
| AC-10 | 四策略路由 + 60s 熔断 + route/preview | `router.ts` 四策略（priority/weighted/fastest/random）、CB_OPEN_MS=60000、reportSuccess/Fail；router 单测通过 | ✅ 通过 |
| AC-11 | 10 后台页 + 数据权限（团队仅本团队/成员仅自己） | menu.json type1=10 页对齐 10 个 views；服务层 getScope/applyScope 四分支（all/team/member/none）——**但存在双份实现，见第四节返工项** | ⚠️ 有条件通过（数据范围须抽公共实现） |
| AC-12 | 千人级、单实例 ≥500 SSE、网关开销 P95<50ms | 无状态网关设计满足水平扩展；具体压测数据未产出 | ✅ 设计通过（P95/并发须 k6/ab 压测，列人工补测） |
| AC-13 | 多模态 P1：images/audio/vision、extraUsage 非 token 口径 | `controller/gateway/image.ts`(POST /v1/images/generations)、`audio.ts`(transcriptions/speech) 就绪；上游 `image/transcribe` 存在 | ✅ 通过（真实调用列人工补测） |
| AC-14 | requestId 贯穿、日志只读/归档、配置软删除 | `usage.ts` requestId 精确检索；`controller/admin/log.ts` 仅 `api:['page']`（只读） | ✅ 通过 |
| AC-15 | 无外键、字段驼峰带 comment、dict 写法；lint/type-check 通过 | 9 实体全 `extends BaseEntity`、无 `@ManyToOne/@OneToMany`、channel 等用 8.x `dict`；后端 lint exit0、后端 tsc exit0、前端 type-check exit0、前端 eslint exit0 | ✅ 通过 |

## 四、架构一致性核对（M3 质量门）

**与架构蓝图一致的部分（通过）**
- 模块落点与蓝图一致：后端 `modules/ai`（config/9 entity/10 admin controller/5 gateway controller/service/utils），前端 `src/modules/ai`（config/index/hooks/4 组件/10 views）。
- 上游调用唯一出口 `AiUpstreamService`：gateway 仅 `this.upstreamService.chat/chatStream/embedding/image/transcribe`，**无控制器/service 各自拼 axios**（`axios` 仅出现在 upstream.ts 及其测试）。
- 厂商 Key 加解密唯一实现 `service/crypto.ts`（`createCipheriv/createDecipheriv` 仅此一处，AG-3 达成）。
- 错误体统一 `utils/openai-error.ts`；平台 Key 生成/校验集中 `key.ts` + `apikey` service；实体无外键、继承 BaseEntity。

**返工项（须修后才可判通过）**
- **[ARCH-1 · 重复实现] 数据范围逻辑双份**：`service/usage.ts:136 getScope()` 与 `service/report.ts:325 private getScope()` 为同一段团队/成员范围过滤（除 `private` 与一行注释外完全一致），`applyScopeToQueryBuilder` 亦同源分流。数据权限是 AC-11 的安全相关代码，双份实现存在漂移 → 一家报表/明细的可见范围可能不一致（越权或漏权）。
  建议：抽出共享 `service/data-scope.ts`（或 AI 模块基类），导出 `DataScope` 类型 + `getScope(ctx, teamEntity, memberEntity)` + `applyScope(qb, scope)`，`usage.ts` 与 `report.ts` 改为消费该实现；随后重验。
  期望：数据范围实现单一来源；重跑 `check-usage-report.cjs`（≥31 pass）与相关后台 CRUD 回归全绿。

> 除此项外，未发现适配漂移 / 破坏既有结构的问题。

## 五、意见与遗留

**返工项（阻断「通过」）**
- ARCH-1：抽公共数据范围实现（见第四节）。修复后重跑：`check-usage-report.cjs`、`check-t9-admin.mjs`、`npx tsc --noEmit`、`pnpm type-check`。

**P3 观察（不阻断，建议排期）**
- OBS-003 前端 10 页空/加载/错误三态与视觉 craft 未浏览器实测（静态见 `use-usage.ts` 有 loading/error、KPI `tabular-nums`、quota 阈值色，无明显缺失）——建议真实浏览器人工走查。
- T11 未切分支/未提交（按 ADR-2026-08-27 由 host 验收后统一提交），验收通过后由 host 执行 `feat/ai-middle-platform` 提交（含 `docs/teamflow/`，`logs/` 已忽略）。

**人工补测清单（环境限制，非缺陷）**
| 项 | 判据 | 方法 |
|---|---|---|
| `/v1` 端到端（chat/models/embeddings 真调 + SSE） | OpenAI SDK 仅改 base_url 200/流式规范 | 起 MySQL+Redis，`npm run dev`(8001)，`curl /v1/models` + SDK 冒烟 |
| 建表 / 菜单导入 | 首启自动建 9 张 `ai_*` 表、导入 10 页菜单 | `npm run dev` 观察日志 |
| 报表=明细误差 ≤0.1% | 合计=明细求和 | 落 `ai_usage_log` 后调 `/admin/ai/report/usage` 比对 |
| 数据权限隔离 | 团队仅本团队、成员仅自己 | 不同角色登录后台验证（**返工 ARCH-1 后重点复验**） |
| 多模态 P1 | images/ASR/vision 正常 | 配渠道后 curl |
| 视觉/craft | 10 页布局三态符合 DESIGN | 真实浏览器走查 |
| 容量/性能 | P95<50ms、≥500 SSE | k6/ab 压测 |

## 六、本轮复验门槛证据（验收端已复跑）

- `cd cool-admin-vue && pnpm type-check` → exit 0 / 0 error（BUG-001 关闭判据满足）
- `cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json` → exit 0 / 0 error
- `cd cool-admin-midway && NODE_ENV=unittest npx jest src/modules/ai --silent` → 5 suite / 46 tests 全过
- `cd cool-admin-midway && npm run lint` → exit 0（仅 mwts 更新检查环境噪音）
- `cd cool-admin-vue && npx eslint src/modules/ai` → exit 0
- `node logs/.../scripts/check-gateway-routes.mjs` → 16/16；`check-t9-admin.mjs` → 88/88；`ai-crypto.spec.ts` → 14/14；`check-usage-report.cjs` → 31/31
- `git diff --stat HEAD -- cool-admin-vue/build/cool/` + `git status --porcelain cool-admin-vue/build/cool/` → 均空（BUG-001 类别复扫 2→0）

验收结论：⚠️ 有条件通过
