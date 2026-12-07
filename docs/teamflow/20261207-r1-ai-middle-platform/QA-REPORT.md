# QA-REPORT · AI 中台模块（20261207-r1） · 第 2 轮复验

- 需求：内部统一 AI 网关中台（cool-admin 8.x，后端 8001 / 前端 9000），集中托管多厂商 Key、按团队/成员分发平台 Key 并归属统计，对外原生 `/v1`（OpenAI 兼容，含 SSE）；不计费、单租户。
- 分支 / 基线：main（HEAD `9670558`，`feat/ai-middle-platform` 已存在、同基点）。
- 依据：PRD.md（15 条 AC + 5 条 anti-goal）、TECHNICAL.md、DESIGN.md、AGENTS.md。
- 轮次：**第 2 轮（对第 1 轮 P1 缺陷 BUG-001 的修复复验）**。测试日期 2026-12-07。

## 一、结论

**本轮可验收（acceptance-ready）**。第 1 轮唯一 P1 阻断 BUG-001（交付带入被错误重生成的 `cool-admin-vue/build/cool/eps.d.ts`，致前端 `pnpm type-check` 失败）**已修复并复验通过**：该文件已回到 HEAD 版本，`pnpm type-check` 由 exit 1 → **exit 0 / 0 error**；错版已用 `git stash` 留存（stash@{0}: restore-wrongly-regenerated-eps）可回溯。第 1 轮全部回归脚本本轮重跑全绿（crypto 14/14、gateway 路由 16/16、后台 CRUD 88/88、用量报表 31/31、jest AI 46/46、tsc 0 error、后端 lint 0 problem、前端 eslint 0）。剩余仅 P3 架构观察（BUG-002 数据范围双份实现）与 P3 craft 观察（OBS-003），均不阻断。

## 二、检查范围与环境

- 可执行环境：Node 24 / macOS；后端 jest + ts-jest、`tsc --noEmit`、`npm run lint`(mwts)、`npx eslint` 均在沙箱内可跑；前端 `vue-tsc`、`eslint` 可跑。
- 环境限制（非交付缺陷）：本机 MySQL 3306 / Redis 未启动、8001 端口被无关进程占用，无法真启服务跑 `/v1` curl 端到端与建表；沙箱内受限 token 无法启动 Chromium（crashpad 失败）。相关项见第六节「人工补测清单」。

## 三、用例与结果（本轮实测）

| # | 检查项 | 关联 AC | 命令 | 结果 |
|---|---|---|---|---|
| 1 | 前端类型检查（BUG-001 通过判据） | AC-15 | `cd cool-admin-vue && pnpm type-check` | ✅ exit 0 / 0 error（修复前 exit 1 的 4 条 TS2339 全部消失） |
| 2 | 后端类型检查 | AC-15 | `cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json` | ✅ exit 0 / 0 error |
| 3 | 后端 AI 单元测试 | AC-3/4/5/6/7/9/10 | `cd cool-admin-midway && NODE_ENV=unittest npx jest src/modules/ai --silent` | ✅ 5 suite / 46 tests 全过 |
| 4 | 后端 lint | AC-15 | `cd cool-admin-midway && npm run lint` | ✅ exit 0（仅 mwts 更新检查环境噪音，非代码问题） |
| 5 | 前端 AI 模块 lint | AC-15 | `cd cool-admin-vue && npx eslint src/modules/ai` | ✅ exit 0 |
| 6 | 回归脚本 · crypto | AC-9/6 | `cd cool-admin-midway && NODE_ENV=unittest npx jest --roots "<rootDir>/src" "<rootDir>/../logs/teamflow/tf-mxd95b6t-e1g20a/scripts" --testPathPattern ai-crypto` | ✅ 14 passed / 0 failed（加解密往返、GCM 篡改拒绝、缺 AI_SECRET 快速失败、sha256 向量、平台 Key 格式/前缀、tokens 口径、错误体映射） |
| 7 | 回归脚本 · /v1 网关路由静态核对 | AC-3/4 | `node logs/teamflow/tf-mxd95b6t-e1g20a/scripts/check-gateway-routes.mjs`（仓库根执行） | ✅ 断言 16 项通过 / 0 失败（5 路由 + prefix `/v1` + ctx 齐全） |
| 8 | 回归脚本 · 后台 10 页 CRUD/动作/service | AC-11 | `node logs/teamflow/tf-mxd95b6t-e1g20a/scripts/check-t9-admin.mjs` | ✅ 88 passed / 0 failed |
| 9 | 回归脚本 · 用量/报表核心逻辑 | AC-5/AG-1 | `cd cool-admin-midway && npx tsc -p tsconfig.json --outDir /tmp/ai-t7-check --noEmit false && NODE_PATH="$(pwd)/node_modules" node ../logs/teamflow/tf-mxd95b6t-e1g20a/scripts/check-usage-report.cjs` | ✅ RESULT pass=31 fail=0（record 幂等、getScope 四分支、rows/total 同 WHERE、维度白名单、配额过滤、时间范围） |
| 10 | 接口一致性（跨模块调用成员真实存在/签名匹配/遵守蓝图 api） | 0a | 见附录 grep（gateway.ts 调用点 vs 目标 service 方法） | ✅ 全部命中且签名匹配 |
| 11 | SSE 覆盖核对 | AC-4 | grep `writeSSE\|endSSE\|[DONE]\|data:` in `service/__tests__` 与 `utils/sse.ts` | ✅ upstream/gateway/key 三套测试覆盖 SSE 分帧与 `[DONE]`；`utils/sse.ts` 导出 init/write/comment/end/error/heartbeat |
| 12 | 提交面卫生 | 0c | `git status --porcelain` + `git check-ignore` + `git diff --stat HEAD` | ✅ 无 node_modules/dist/.env/.idea/pnpm-store 入库；`logs/` 已忽略；tracked 变更仅 4 个预期文件（.gitignore/.env.example/param.ts/plugin-info.ts），无构建产物偏离 |
| 13 | 已跟踪构建产物偏离 HEAD（BUG-001 类别复扫） | AC-15 | `git diff --stat HEAD -- cool-admin-vue/build/cool/` + `git status --porcelain cool-admin-vue/build/cool/` | ✅ 均空（修复前 2 处 eps.d.ts/eps.json → 修复后 0 处） |
| 14 | 菜单/数据库 JSON 合法性 | AC-11 | `node -e "JSON.parse(menu.json);JSON.parse(db.json)"` | ✅ 两文件均合法 |
| 15 | 交付形态契约（0b） | — | 本轮未注入「交付形态契约」切片 | N/A |

### 架构核对（requirement 0）

- 符合架构蓝图：`modules/ai` 按蓝图落地；上游调用唯一出口 `AiUpstreamService`（chat/chatStream/embedding/image/transcribe/listModels/testConnect 均在此）；错误体统一 `utils/openai-error.ts`；厂商 Key 加解密唯一实现 `service/crypto.ts`；平台 Key 生成/校验集中在 `key.ts` + `apikey` service；数据权限集中在 service 层 page/聚合。未发现「多处安全包装/存储/适配漂移」。
- 偏离（非阻断）：`service/report.ts:325 private getScope()` 与 `service/usage.ts:136 getScope()` 各实现一份团队 `leaderUserId` 过滤，存在双份数据范围实现漂移风险 → BUG-002（P3 架构观察）。
- 说明：`src/entities.ts` 为 `cool entity` 构建产物（基线即空），本地用 `**/modules/*/entity` 通配加载、prod 由 `npm run build` 重建，属仓内既有约定，非缺陷。

## 四、第 1→2 轮缺陷复验对比表（非开放缺陷，仅供审计）

| 编号 | 第 1 轮级 | 复验（round-2 级） | 第 1 轮复现 | 本轮结果 | 判据命令 |
|---|---|---|---|---|---|
| BUG-001 | P1 | **已关闭（P0 清除）** | `cd cool-admin-vue && pnpm type-check` exit 1，4 条 TS2339（BaseComm 缺 personUpdate/upload/uploadMode、service.base 缺 param） | ✅ exit 0 / 0 error；`build/cool/` diff 为空（错版存 stash@{0}） | `cd cool-admin-vue && pnpm type-check` |

- 类别命中数复算：第 1 轮「已跟踪构建产物偏离 HEAD」= 2 文件（eps.d.ts/eps.json）→ 本轮 = **0 文件**（`git diff --stat HEAD` 无 `build/cool/` 条目），与修复记录一致，无分歧。

## 五、缺陷表（仅列复验后仍开放项）

| 编号 | 严重级(P0/P1/P2/P3) | 功能模块 | 复现步骤 | 期望行为 | 实际行为 | 关联验收项 | 检测命令 | 通过判据 |
|---|---|---|---|---|---|---|---|---|
| BUG-002 | P3 | 架构/数据权限 | 读 `service/usage.ts:136 getScope()` 与 `service/report.ts:325 private getScope()` | 数据范围实现单一来源，避免双份漂移 | 两处各实现一份团队/成员范围过滤（均查 `leaderUserId`），建议抽到公共处共用 | AC-11（观察，不阻断） | - | - |
| OBS-003 | P3 | 前端视觉/craft | 交付含 10 个后台页（dashboard 等） | 空/加载/错误三态与交互反馈齐备、视觉符合 DESIGN | 受浏览器环境限制未实测渲染；静态见 `use-usage.ts` 含 loading/error、KPI `tabular-nums`、quota 阈值色，未见明显静态 craft 缺失 | AC-11（观察，不阻断） | - | - |

> 除上述 P3 观察外，**未发现新的 P0/P1/P2 缺陷**。

## 六、人工补测清单（环境限制，非交付缺陷）

| 项 | 验收标准 | 方法 / 工具 |
|---|---|---|
| `/v1` 端到端（chat / models / embeddings 真调） | OpenAI SDK 仅改 base_url 可调通，返回 200 且 SSE 规范 | 起 MySQL+Redis，`npm run dev`（8001），`curl -s http://127.0.0.1:8001/v1/models -H 'Authorization: Bearer sk-<平台key>'`，及 OpenAI SDK 冒烟 |
| 建表 / 迁移 / 菜单导入 | 首次启动自动建 9 张 `ai_*` 表、导入 10 页菜单无报错 | `npm run dev` 观察 initDB/initMenu 日志 |
| 报表=明细误差 ≤0.1% | 落若干 `ai_usage_log` 后，报表合计与明细求和一致 | 连库后调用 `/admin/ai/report/usage` 比对 |
| 数据权限隔离 | 团队负责人仅见本团队、成员仅见自己 | 用不同角色登录后台验证列表 |
| 多模态 P1（image/ASR/vision） | `/v1/images/generations`、`/v1/audio/transcriptions` 正常 | 配置对应渠道后 curl |
| 视觉/craft 走查 | 10 页布局、空/加载/错误态、交互反馈符合 DESIGN | 真实浏览器人工走查（沙箱内无法启动 Chromium） |
| 容量/性能 P95<50ms、500 并发 SSE | 压测达标 | k6/ab 压测网关自身开销 |

## 七、附录 · 关键接口一致性证据（0a）

- `gateway.handleChat` → `routerService.getRoute`（`service/router.ts:160` 存在）、`routerService.pick`（`router.ts:183`）、`routerService.reportSuccess`（`router.ts:225`）/`reportFail`（`router.ts:245`）均存在。
- `keyService.verify`（`key.ts:44`）/`checkPermission`（`key.ts:80`）/`addUsedTokens`（`key.ts:180`）存在；`checkPermission` 空 modelName 跳过模型白名单（`/v1/models` 正确）。
- `rateLimitService.check`（`ratelimit.ts:152`）/`acquire`（`ratelimit.ts:206`）/`release`（`ratelimit.ts:223`）存在。
- `upstreamService.chat`（`upstream.ts:207`）/`chatStream`（`upstream.ts:236`）/`embedding`（`upstream.ts:421`）/`image`（`upstream.ts:452`）/`transcribe`（`upstream.ts:467`）/`listModels`（`upstream.ts:437`）/`testConnect`（`upstream.ts:521`）全部存在，签名 `(channel, body)` / `(ctx, channel, body, onUsage)` 与调用点匹配。
- `usageService.record`（`usage.ts:44`）存在。
- gateway 5 个控制器均 `import { Context } from '@midwayjs/koa'`（tsc exit 0 佐证），`/v1` prefix 已静态核对。

## 八、复验门槛（本轮已全部达成）

1. `cd cool-admin-vue && pnpm type-check` → exit 0 / 0 error（BUG-001 关闭判据）✅
2. `cd cool-admin-midway && NODE_ENV=unittest npx jest src/modules/ai` → 46/46 ✅
3. `cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json && npm run lint` → exit 0 ✅
4. `node logs/.../scripts/check-gateway-routes.mjs`、`check-t9-admin.mjs`、`check-usage-report.cjs`、`ai-crypto.spec.ts` → 全绿 ✅
