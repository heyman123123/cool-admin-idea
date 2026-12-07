# 技术变更单 · ARCH-1 数据权限逻辑去重

- 任务夹：docs/teamflow/20261207-r8-data-scope-dedup/
- 分支：feat/ai-middle-platform ｜ 类型：技术驱动返工（不新增用户可见 AC）
- 基线依赖：docs/teamflow/20261207-r1-ai-middle-platform/

## 1. 背景与目标
AI 中台验收唯一返工件 ARCH-1：`getScope()` 数据权限逻辑在 `service/usage.ts` 与 `service/report.ts` 各写一份（约 25 行重复），抽取为公共模块 `service/data-scope.ts`，行为完全不变。

## 2. 影响范围（文件 / 模块）
仅后端 `cool-admin-midway/src/modules/ai/`：
- 新增：`cool-admin-midway/src/modules/ai/service/data-scope.ts`（DataScope 类型 + getScope + applyScope）
- 修改：`cool-admin-midway/src/modules/ai/service/usage.ts`（删除本地 DataScope/getScope 实现，改引用公共模块；保留公共包装方法）
- 修改：`cool-admin-midway/src/modules/ai/service/report.ts`（删除本地 DataScope/getScope 实现，改引用公共 getScope；`scopeSql` 保留）
- 不改：`apikey.ts` / `team.ts` / `member.ts`（依赖 usage 的公共方法，见 §7）、前端、pay/cms 及其他模块

## 3. 技术方案（关键点）
1. `data-scope.ts` 导出：
   - `export type DataScope = {type:'all'} | {type:'team';ids:number[]} | {type:'member';ids:number[]} | {type:'none'}`（与现状完全一致）
   - `export async function getScope(ctx:any, teamEntity:Repository<AiTeamEntity>, memberEntity:Repository<AiMemberEntity>):Promise<DataScope>`：函数体逐字迁移现有 usage 实现（admin→all；username==='admin'→all；无 userId→none；team.leaderUserId=userId→team；member.userId=userId→member；其余→all）。
   - `export function applyScope(qb:any, scope:DataScope):void`：逐字迁移 `applyScopeToQueryBuilder`（team→`a.teamId IN (:...teamIds)` 空数组兜底 `[-1]`；member 同理；none→`1 = 0`）。
2. `usage.ts`：`page()` 内部逻辑不变；将方法体改为委托——`getScope(){ return getScope(this.ctx,this.teamEntity,this.memberEntity) }`、`applyScopeToQueryBuilder(qb,scope){ return applyScope(qb,scope) }`。**保留这两个 public 方法名与签名**，因为 apikey/team/member 外部调用它们（最小爆炸半径）。
3. `report.ts`：`private getScope()` 方法体改为委托公共 `getScope`（import 别名如 `import { getScope as resolveDataScope }` 避免同名冲突）；`scopeSql()` 的原生 SQL 片段映射（`?` 占位 + 数组参数）保留不动。
4. 命名/类型零变更：不改任何过滤条件、返回结构、字段名。

## 4. 行为兼容性影响
无用户可见变化。数据范围判定顺序与返回结构逐字保留；对超管、接入管理员、团队负责人、普通成员、未登录/无 userId 四种身份的可视范围与现状一致。报表合计与明细同源关系不变。

## 5. 回归与验证计划
验证命令（回归下限）：
- `cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json` → 0 报错
- `cd cool-admin-midway && npm run lint` → 通过
- `cd cool-admin-midway && NODE_ENV=unittest npx jest src/modules/ai --silent` → 46/46 通过
- `cd cool-admin-vue && pnpm type-check` → 0 报错
回归下限：以上四条全绿；jest 用例数不得少于 46；无新增 lint 告警。改动为纯抽取，`git diff` 应仅含上述 4 个文件。

## 6. 风险与回滚
- 风险：抽取时误改过滤条件或包装方法签名，导致 apikey/team/member 调用报错或越权/漏数据。
- 缓解：公共函数逐字迁移不改逻辑；usage 保留 public 包装方法；跑全量 ai 模块 jest + tsc + lint；人工核对 diff 仅 4 文件。
- 回滚：本变更为纯移动，`git revert` 单次提交即可；或直接还原 usage.ts/report.ts 原两处实现并删除 data-scope.ts。

## 7. 假设与待澄清
- 需求只定义 `applyScope(qb, scope)`（QueryBuilder 路径）；`report.ts` 走原生 SQL（`scopeSql` → `{sql,params}`），`applyScope` 不适用。决策：report 只复用共享 `getScope`，`scopeSql` 留局部。若要求连 SQL 片段也统一，需在 data-scope.ts 增 `scopeToSql(scope)`（多一个导出，行为不变）。
- 外部 `apikey.ts`/`team.ts`/`member.ts` 依赖 `usageService.getScope()` 与 `applyScopeToQueryBuilder()`。决策：保留这两个 public 方法作薄委托，不改调用方。若团队倾向彻底去重（连调用方一起改），则改为直接在调用方 import 共享函数并删除 usage 上的包装。
- 共享文件位置/名 `service/data-scope.ts` 由需求给定；后端 AGENTS.md 要求文件名小写下划线，此处用连字符。若严格对齐规范可改 `data_scope.ts`（仅改文件名与 import 路径，逻辑不变）。以上默认按需求原文（data-scope.ts）执行。
