# QA 报告 · ARCH-1 数据权限逻辑去重（r8）

- 任务夹：`docs/teamflow/20261207-r8-data-scope-dedup/`
- 分支：`feat/ai-middle-platform` ｜ 缺陷级别：无用户可见 AC，纯重构回归
- 测试对象：`cool-admin-midway/src/modules/ai/service/` 下 `data-scope.ts`（新增）、`usage.ts`（改）、`report.ts`（改）
- 测试时间：2026-12-07

## 1. 范围与环境

| 项 | 内容 |
|---|---|
| 变更形态 | 后端纯重构：抽取 `getScope` / `applyScope` 到公共模块，`usage`/`report` 改薄委托 |
| 环境 | macOS，Node 24，TypeORM 0.3.x；DB/Redis 未启动（本次为纯函数/静态校验，无需运行时） |
| 浏览器 | 沙箱不启动真实 Chromium（宿主 token 限制），本次交付无 UI，不影响验收 |
| 基线 | `docs/teamflow/20261207-r1-ai-middle-platform/`；行为零变化，无新增用户可见 AC |

## 2. 用例与结果

| # | 检查项 | 命令 | 结果 |
|---|---|---|---|
| T1 | 后端类型检查 | `cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json` | **PASS** exit 0，0 error |
| T2 | 后端 lint | `cd cool-admin-midway && npm run lint` | **PASS** exit 0（仅 mwts update-check 本地权限告警，非代码） |
| T3 | AI 模块单测 | `cd cool-admin-midway && NODE_ENV=unittest npx jest src/modules/ai --silent` | **PASS** 46/46，5 suites |
| T4 | 前端类型检查 | `cd cool-admin-vue && pnpm type-check` | **PASS** exit 0，0 error |
| T5 | 抽取函数主路径执行断言 | `node logs/teamflow/tf-mxdcrgcv-jmhbvo/scripts/check-data-scope.cjs` | **PASS** 11/11 断言 |
| T6 | 接口一致性（静态） | 见 §3 | **PASS** 全命中 |
| T7 | 提交面洁净度 | `git status --porcelain=v1` | **PASS** 无构建/依赖/密钥噪声 |

T5 说明（0a2 执行证据）：编译后的 `data-scope.js` 无外部 require，独立加载后断言 `getScope` 六种身份分支（无 admin→all、admin→all、无 userId→none、团队负责人→team、成员→member、其余→all）与 `applyScope` 的 QueryBuilder 片段（`a.teamId IN (:...teamIds)` 空数组兜底 `[-1]`、`a.memberId IN (:...memberIds)`、`none→1 = 0`、`all→不追加`）——逐字等同于原 `usage.ts` 实现，行为零变化。

## 3. 接口一致性核对（0a · 静态）

- `usage.ts:9-13` `import { DataScope, getScope as resolveDataScope, applyScope } from './data-scope'` —— `data-scope.ts:9/19/56` 均已 `export`，符号存在。
- `report.ts:8` `import { DataScope, getScope as resolveDataScope }` —— 同上，命中。
- 薄委托落地：`usage.ts:131-132 getScope()`、`138-139 applyScopeToQueryBuilder()`；`report.ts:317-318 private getScope()` 签名不变。
- 外部调用方零改动：`apikey.ts:76/77/111/112`、`team.ts:39/72`、`member.ts:61/104` 仍调用 `usageService.getScope()` / `applyScopeToQueryBuilder()`，两 public 方法保留 → 编译通过即验证。
- `report.ts` 原生 SQL `scopeSql()`（`:300-309`，`IN (?)` 数组参数 + `1 = 0`）保留局部未动，与 QueryBuilder 路径互不干扰。

## 4. 架构核对（0 · 蓝图对照）

- 蓝图要求：新增纯函数 `data-scope.ts` 作为数据权限唯一来源；`usage`/`report` 改引用；`report` 的 `scopeSql` 保留局部 → **完全按蓝图落地**，依赖方向 `data-scope ← usage/report` 单向，无装配顺序约束。
- 抽象落地：原 `usage.ts:136-164` 与 `report.ts:325-352` 约 25 行重复 `getScope` 已消除，收敛为 `data-scope.ts` 单份实现。
- 残留（本次范围外，仅记录、不阻断）：team/member/apikey 各自按不同过滤列（`a.id`/`a.teamId`/`a.memberId`）写的 scope 应用逻辑（列语义不同，不能共用 `applyScope`）；`toNum/notEmpty/normFrom/normTo` 在 usage/report 各一份。均属遗留，PRD 未纳入本次去重范围。

## 5. 人工补测清单

| 项 | 验收判据 | 方法/工具 | 说明 |
|---|---|---|---|
| 端到端数据权限隔离 | 四类身份（超管/接入管理员/团队负责人/普通成员）列表/报表数据范围与重构前一致 | 起 MySQL+Redis 后端，登录不同账号对比 `/ai/usage`、`/ai/report` 返回 | 环境限制（DB/Redis 未启），非交付缺陷 |
| 报表合计=明细 | 报表聚合与明细分页误差≤0.1% | 同上，造数对比 | 环境限制，非交付缺陷 |

## 6. 缺陷表

未发现阻断缺陷。以下为 P3 观察项（不阻断验收）：

| 编号 | 严重级 | 功能模块 | 复现步骤 | 期望行为 | 实际行为 | 关联验收项 | 检测命令 | 通过判据 |
|---|---|---|---|---|---|---|---|---|
| OBS-01 | P3 | 架构 | 查看 `team.ts`/`member.ts`/`apikey.ts` 的 scope 拼接 | 数据范围应用逻辑单一实现 | 仍按不同列各写一份（列语义不同，本次不动） | 无（范围外） | `grep -rn "IN (:" cool-admin-midway/src/modules/ai/service` | - |
| OBS-02 | P3 | 架构 | 查看 usage/report 工具方法 | 公用工具单一实现 | `toNum/notEmpty/normFrom/normTo` 各一份 | 无（范围外） | `grep -rn "function toNum\|function notEmpty" cool-admin-midway/src/modules/ai/service` | - |
| OBS-03 | P3 | 代码规范 | 文件名 `data-scope.ts` | 后端 AGENTS.md 要求小写下划线（`data_scope.ts`） | 用连字符命名（按需求原文，TECH-CHANGE §7 已记录） | 无 | `ls cool-admin-midway/src/modules/ai/service/data-scope.ts` | - |

> 本交付为后端纯重构、无可见 UI，`0d Craft 评分` 不适用（N/A）。

## 7. 结论

**可验收。** 四项回归下限（tsc 0 error / lint 通过 / jest 46/46 / 前端 type-check 0 error）全绿；抽取函数主路径 11 项断言通过，证明 `getScope`/`applyScope` 行为与原实现逐字一致；接口一致性静态核对全命中，外部调用方零改动；提交面无构建产物/依赖/密钥污染。仅存 §6 三条 P3 观察项，均属本次范围外的遗留重复/命名，不阻断验收。端到端数据权限隔离与报表合计待人工补测（环境限制）。
