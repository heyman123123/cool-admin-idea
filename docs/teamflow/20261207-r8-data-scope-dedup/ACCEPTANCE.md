# 验收报告 · ARCH-1 数据权限逻辑去重（r8）

- 任务夹：`docs/teamflow/20261207-r8-data-scope-dedup/`
- 分支：`feat/ai-middle-platform` ｜ 类型：技术驱动返工（不新增用户可见 AC）
- 基线依赖：`docs/teamflow/20261207-r1-ai-middle-platform/`
- 验收依据：TECH-CHANGE.md §1/§5（本需求 AC = ARCH-1 唯一返工件：`getScope` 去重、行为零变化、四条回归下限全绿）
- 复审人：产品经理（验收 lead）

## 1. 验收结论（摘要）

**通过。** ARCH-1 唯一返工件（`getScope()` 在 `usage.ts` 与 `report.ts` 双份重复）已收敛为公共模块 `service/data-scope.ts` 单份实现，`usage`/`report` 改为薄委托、外部调用方零改动、行为逐字一致；架构与注入蓝图完全一致，无越界、无残留同范围重复。四条回归门禁全绿。仅存三条 P3 观察项，均为本次范围外遗留，不阻断验收。

## 2. 逐条判据核对

| # | 验收判据（来自 TECH-CHANGE 的 DoD） | 证据（路径:行） | 结果 |
|---|---|---|---|
| 1 | 新增 `data-scope.ts`：导出 `DataScope` + `getScope` + `applyScope` | `cool-admin-midway/src/modules/ai/service/data-scope.ts:9-13/19-51/56-67` | ✅ |
| 2 | `usage.ts` 删除本地实现，改引用公共模块；`getScope`/`applyScopeToQueryBuilder` 保留 public 薄委托 | `usage.ts:10-13`（import）、`usage.ts:131-132`、`usage.ts:138-139` | ✅ |
| 3 | `report.ts` 删除本地实现，`private getScope` 改薄委托公共模块 | `report.ts:8`（import）、`report.ts:317-318` | ✅ |
| 4 | `report.ts` 原生 SQL `scopeSql`（`IN (?)` + `1 = 0`）保留局部，未被强并 | `report.ts:300-309` 保留，仅内部调用共享 `getScope` | ✅ |
| 5 | 外部调用方零改动（apikey/team/member 共 6 处） | `apikey.ts:76/77/111/112`、`team.ts:39/72`、`member.ts:61/104` 仍调 `usageService.getScope()` / `applyScopeToQueryBuilder()` | ✅ |
| 6 | 行为零变化：`getScope` 六分支 + `applyScope` 片段与原实现逐字一致 | 独立复跑 `node logs/teamflow/tf-mxdcrgcv-jmhbvo/scripts/check-data-scope.cjs` → 11/11 断言 PASS | ✅ |
| 7 | 后端类型检查 | `cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json` → exit 0，0 error | ✅ |
| 8 | 后端 lint | `cd cool-admin-midway && npm run lint` → exit 0（仅 mwts 本地 update-check 权限告警，非代码） | ✅ |
| 9 | AI 模块单测 | `NODE_ENV=unittest npx jest src/modules/ai --silent` → 5 suites / 46 passed / 46 total | ✅ |
| 10 | 前端类型检查 | `cd cool-admin-vue && pnpm type-check` → exit 0，0 error | ✅ |
| 11 | AC-11 数据权限行为保持（超管全量 / 团队负责人本团队 / 成员本人 / 无 userId 无数据） | 由 #6 六分支断言覆盖（与原 `usage` 实现逐字等同）；端到端隔离列人工补测（环境限制） | ✅（静态+单测）／人工补测 §4 |
| 12 | 架构一致性（注入蓝图对照） | 公共模块纯函数、无 DI/装配顺序；依赖单向 `data-scope ← usage/report`；`usage`/`report` 互不依赖 → 与蓝图逐条一致 | ✅ |
| 13 | 提交面洁净度 | `git status`：仅 `usage.ts`/`report.ts` 修改 + `data-scope.ts` 新增 + docs 夹产物，无构建/依赖/密钥噪声 | ✅ |

## 3. 架构一致性核对（mandatory）

- **按蓝图落地**：新增纯函数模块 `data-scope.ts`（`Repository`/实体导入，无 `@Provide`/DI 装饰器），作为数据权限唯一来源；`usage.ts`、`report.ts` 双双改引用，依赖方向单一，无装配顺序耦合 —— 与注入蓝图「data-scope ← usage/report 单向」完全吻合。
- **应抽已抽**：原 `usage.ts` 与 `report.ts` 各一份约 25 行 `getScope` 已消除，收敛为单份实现；`git diff` 显示两处删除体与 `data-scope.ts` 新增体逐字等同（仅 `private`/注释差异）。
- **无越界 / 无残留同范围重复**：本次范围外的 `team/member/apikey` 按不同过滤列（`a.id`/`a.teamId`/`a.memberId`）各写的 scope 应用逻辑、`toNum/notEmpty/normFrom/normTo` 次要重复，均在蓝图 §重复风险 中明确标注「列语义不同 / 本次不动、仅记录」，属既定延后项，不构成本次偏离。
- **判定**：符合蓝图，无「偏离/漏抽/该抽未抽」项 → 不影响 ✅ 通过。

## 4. 意见与遗留

- **P3 OBS-01**（范围外）：`team.ts`/`member.ts`/`apikey.ts` 仍各写一份按不同列过滤的 scope 应用逻辑；列语义不同不能共用 `applyScope`，蓝图已定为遗留、本次不动。
- **P3 OBS-02**（范围外）：`toNum/notEmpty/normFrom/normTo` 在 `usage`/`report` 各一份的次要重复，留待后续。
- **P3 OBS-03**：文件名 `data-scope.ts` 用连字符，与后端 AGENTS.md「小写下划线」规范略异；但该文件名由需求原文/注入蓝图明确指定，TECH-CHANGE §7 已记录，仅改文件名即可对齐，不阻断。
- **人工补测（环境限制，非交付缺陷）**：① 起 MySQL+Redis 后端，四类身份（超管/接入管理员/团队负责人/普通成员）对比 `/ai/usage`、`/ai/report` 的数据范围与重构前一致；② 报表聚合与明细分页误差 ≤0.1%。本次为纯函数/静态校验，DB/Redis/浏览器沙箱受限，未端到端复跑。
- **范围外无待办新增**：本次为纯重构，未引入新约定或技术栈决策，`memory.md` 无需更新。

验收结论：✅ 通过
