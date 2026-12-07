# 产品记忆 · AI 中台模块

> 跨需求共享的约定与待办。同主题替换改这一行，勿追加流水。

## 约定
- 数据权限单一来源：`getScope()` 与 `applyScope()` 统一在 `cool-admin-midway/src/modules/ai/service/data-scope.ts`（导出 `DataScope` 类型 + `getScope(ctx, teamEntity, memberEntity)` + `applyScope(qb, scope)`）；usage/report 及 apikey/team/member 均引用此处，禁止各自再写一份。
- usage 的 `getScope()` / `applyScopeToQueryBuilder()` 保留为 public 薄委托（外部 apikey/team/member 依赖）；report 走原生 SQL 的 `scopeSql` 保留局部映射。

## 待办
- 无
