<!-- meta: summary="把 AI 中台、CMS 多站点、支付中台三条特性分支合并进集成分支 feat/integration-verify，解决合并冲突并无损整合，再对三模块做全量功能验证与缺陷修复，产出可复核的验证报告。" -->
基线依赖：docs/teamflow/20261207-r1-ai-middle-platform（AI 中台）、docs/teamflow/20261207-r7-cms-multisite（CMS 多站点）、docs/teamflow/20261207-r5-pay-middle-platform（支付中台）——三者已完成的既有行为不得回退；其权威功能规格分别见仓库根 docs/PRD-AI中台模块.md、docs/PRD-CMS-多站点内容管理.md、docs/技术方案-支付中台模块.md

# PRD · 三特性分支集成合并与全量功能验证

| 项 | 内容 |
|---|---|
| 目标仓库 | 单一 Git 仓库（`cool-admin-midway` 后端 8001 + `cool-admin-vue` 前端 9000 并排于仓库根目录） |
| 涉及分支 | 源：`feat/ai-middle-platform`（tip 7961426）、`cms-multisite`（tip 22b37a6）、`pay-middle-platform`（tip f83221f）；目标：`feat/integration-verify` |
| 共同基线 | main = 9670558（三条分支均从其拉出） |
| 技术基线 | Midway.js(Koa) / TypeORM 0.3.20 / MySQL / Redis；Vue3 + Element Plus + `@cool-vue/crud` |
| 一句话目标 | 把三条"完成但未验证"的特性分支安全合成一条可运行、全绿、证据齐全的集成分支，并修掉验证中暴露的一切阻断问题 |
| 需求原话 | 「我现在有三个需求完成了，但是还没验证。帮我把三条分支合并成一条分支。然后帮我把所有的功能验证和修复了。」 |

> 本需求是**集成 + 验证 + 修复**，不是新增功能。它不改变任何模块的产品行为；任何对既有验收标准的改动都视为违规（见「反面目标」）。

---

## 1. 背景与目标

三个业务模块各自在独立分支上完成，但都**尚未做集成验证**：

- `feat/ai-middle-platform`：AI 中台（内部统一 AI 网关，OpenAI 兼容 `/v1` + 多厂商 Key 托管 + 平台 Key + 用量统计），含 r8 的数据范围去重（`data-scope.ts` 单一来源）。
- `cms-multisite`：CMS 多站点内容管理（站点/栏目/文章、多语言、一级审核、定时发布/下线、Redis 缓存对外只读 API）。
- `pay-middle-platform`：支付中台（复式记账内核、出入金、对账、风控合规、PSP 渠道适配），含 BUG-001~006 修复与 27 个单测。

三条分支在**共享文件**上各自做了小改动，直接合并会产生冲突——这是本需求的核心工程风险（已在「依赖与风险」给出实测冲突清单）。

**目标**：在 `feat/integration-verify` 上完成三路合并并正确解决冲突，使三条分支的成果一份不少地共存；跑通后端 lint/编译、前端 type-check/lint、各模块单测等质量门禁；对三模块逐条做可执行的功能验证；把发现的缺陷修复并复测；产出可复核的验证报告。

**成功即**：一条"能编译、门禁全绿、三模块都在、核心链路实跑或有据可查"的集成分支，附一份逐条给结论、受限项如实标注、缺陷有闭环的验证报告。

---

## 2. 用户故事与验收标准

> AC 在本需求内从 AC-1 起编号；均可测/可量化。

### US-1 作为项目负责人，我希望三条分支合成一条，且一条成果都不丢

- **AC-1（合并完整性）**：`feat/integration-verify` 以 `feat/ai-middle-platform`（7961426）为基点建出，依次合入 `cms-multisite`（22b37a6）与 `pay-middle-platform`（f83221f）。合并后对三条分支的 tip 逐一执行 `git merge-base --is-ancestor <sha> feat/integration-verify` **全部返回 0（是祖先）**；三模块目录完整存在：后端 `cool-admin-midway/src/modules/{ai,cms,pay}/`、前端 `cool-admin-vue/src/modules/{ai,cms,pay}/` 均不缺文件，每条分支新增的实体/控制器/服务/页面数量与源分支一致（不少于源分支 diff 的对应文件数）。
- **AC-2（冲突解决无损）**：合并中出现的全部冲突被逐处**语义解决**，不得用 `-X ours` / `-X theirs` / `--strategy` 强行覆盖，不得残留 `<<<<<<<`、`=======`、`>>>>>>>` 标记。实测冲突点为——① `.gitignore`（三条分支各自重写，需取"并集"：node_modules、pnpm-store、logs/、*.log、.env*、coverage/、*.tsbuildinfo、构建产物、.DS_Store 等全都在，不丢任一分支要求的忽略项）；② `cool-admin-midway/src/modules/base/service/sys/param.ts`（三条分支改的是同一行 catch 内的自赋值 `info.data = info.data;`，须保留"解析失败保留原始数据、不再自赋值"的共同意图）；③ `docs/teamflow/memory.md`（AI 侧的数据权限单一来源约定与 CMS 侧的产品约定须都在，不互相覆盖丢失）。合并后 `git status` 无冲突、工作树可编译。
- **AC-3（历史可回溯）**：合并提交保留来源可追溯（建议每分支一个 `--no-ff` merge commit，三条分支的来源清晰），使任一模块的问题可回溯到其原分支。

### US-2 作为开发者，我希望合并后项目能编译、门禁能过

- **AC-4（后端门禁）**：在 `cool-admin-midway` 下 `npm run lint` 通过、`npx tsc --noEmit`（或等价构建）**0 error**；实体仍全部继承 `BaseEntity`、字段驼峰带 `comment`、可选项用 8.x `dict`、**无任何外键**（现有约定不回退）。
- **AC-5（前端门禁）**：在 `cool-admin-vue` 下 `pnpm type-check` **0 error**、`pnpm lint` 通过；三模块页面均能在 9000 端口打开（或在环境受限时给出构建通过 + 页面清单）。
- **AC-6（整体不割裂）**：不仅逐模块单测绿，**整体构建同样绿**——避免"各模块单测各自通过、合并后整体 tsc 编不过（跨模块类型/导入冲突）"。

### US-3 作为验证者，我希望三个模块的功能真的被验证过，报告能被人复核

- **AC-7（单测/回归全绿）**：AI 中台 jest 全过（≥46 例）；支付中台单测全过（≥27 例，含 `test/pay/pay-fixes.spec.ts`）；CMS 既有测试与构建通过；合并未使 `base`/`plugin` 等原有公共模块出现回归。
- **AC-8（逐模块功能验证矩阵）**：对三模块逐一按各自验收清单做"可自动化/可本地执行"的验证，并在 QA-REPORT 输出**逐条结论（通过 / 环境受限·待人工 / 失败）**：AI 中台覆盖 AC-1~15 关键路径；CMS 覆盖 14.1~14.8；支付覆盖 14.1~14.5。凡依赖 MySQL/Redis/浏览器/外部 PSP 而本机无法执行的项，**必须标注"环境受限·待人工"并附复现命令**，不得写"通过"。
- **AC-9（数据权限关键回归）**：合并后 AI 中台的数据范围去重行为不变——`cool-admin-midway/src/modules/ai/service/data-scope.ts` 仍是 `getScope()`/`applyScope()` 的唯一来源，`usage.ts` 的 `getScope()`/`applyScopeToQueryBuilder()` 薄委托保留、`apikey/team/member` 外部调用方零改动，`report.ts` 原生 SQL `scopeSql` 局部映射保留。

### US-4 作为负责人，我希望验证中发现的缺陷被真正修掉，且不修出新的问题

- **AC-10（缺陷修复闭环）**：验证中发现的每一个功能缺陷、编译错误、冲突残留都被修复并**复测通过**；缺陷清单（问题 → 根因 → 修复 → 复测结果）记录在 QA-REPORT。修复**不得降低**任一模块既有验收标准，也不得把未坏的模块改坏（修复后相关模块回归须重新跑绿）。

### US-5 作为负责人，我希望交付物清楚、工作区干净

- **AC-11（交付物与洁净）**：产出 QA-REPORT 记录合并结果（提交链/树）、门禁数据、逐模块验证矩阵、缺陷与修复、环境受限项；集成分支工作区干净（该提交的均已提交，无遗留未跟踪的构建/日志/依赖噪声），`.gitignore` 已覆盖本项目真实工具链产物（见「工程约束」）。

---

## 3. 范围与非目标

**在范围内**
- 在 `feat/integration-verify` 上完成三路合并与冲突语义解决。
- 后端 lint/tsc、前端 type-check/lint、各模块单测、整体构建等质量门禁。
- 三模块可执行/可本地验证的功能项逐条验证并给结论。
- 修复合并/验证中暴露的阻断性缺陷并复测。
- 输出 QA-REPORT 验证报告。
- `.gitignore` 合并为覆盖本项目栈的并集（防止依赖/日志/密钥噪声入库）。

**非目标（non-goals）**
- 不新增、不增强三个模块的任何功能；不改动任何模块的验收标准。
- 不做架构级重构（除非某缺陷必须重构才能通过验收，且须在报告中说明并控制爆炸半径）。
- 不为验证去新搭一套完整的 MySQL/Redis/PSP 沙箱环境（受限项标注待人工）。
- 不自动把集成分支合回 `main`、不自动 `push` 远端（除非用户另行指示）。

---

## 4. 反面目标（anti-goals）

> 即使测试全绿，出现以下任一情况也应被人判为失败。

- **AG-1 悄悄丢改动**：集成分支里某个模块的页面/接口/实体不见了，或某条分支的提交没进去，而验证只跑了"恰好还在"的子集就宣布全通过。→ 可用"分支祖先 + 文件清单比对"当场核查。
- **AG-2 暴力解冲突**：用 `-X ours/theirs` 或随手选一边，导致 `param.ts` 里 `info.data = info.data;` 自赋值回来、或 `.gitignore` 少了 `node_modules`/`.env*`，这次提交顺手把依赖、日志甚至密钥卷进永久历史。→ 可检视三处冲突解决后的真实内容核查。
- **AG-3 以静态门禁冒充功能验证**：只跑 `lint`/`type-check` 就写"全部功能验证通过"，QA-REPORT 的功能矩阵全是"推断"而非执行证据，一个页面/接口都没真正点开或调过。→ 可要求每条"通过"都附命令或请求/截图证据核查。
- **AG-4 谎报环境受限项为通过**：本机没有可用 MySQL/Redis/浏览器/PSP，却把依赖它们的验证（如对账、余额一致性、缓存失效、页面 CRUD）标成"通过"。→ 可核对报告是否如实标注"环境受限·待人工"核查。
- **AG-5 修 A 坏 B**：为修一个模块的缺陷去改 `base`/`plugin` 等共享代码或另一模块，结果把没坏的模块改回归；或逐模块单测各自绿、合并后整体 `tsc` 编不过。→ 可用修复后对三模块 + 整体构建重跑回归核查。

---

## 5. 交互/流程摘要

```
确认工作区干净（仅未跟踪 r9 任务夹，保留）
        │
① 建/确认 feat/integration-verify 基点 = feat/ai-middle-platform(7961426)
        │
② merge cms-multisite(22b37a6) → 解决冲突(.gitignore / param.ts / memory.md)
        │
③ merge pay-middle-platform(f83221f) → 解决冲突(.gitignore / param.ts)
        │
④ 后端 npm run lint + tsc --noEmit；前端 pnpm type-check + pnpm lint；整体构建
        │
⑤ 单测：AI jest(≥46) / pay(≥27) / CMS 构建 → 全绿
        │
⑥ 逐模块功能验证（AI AC-1~15 / CMS 14.1~14.8 / pay 14.1~14.5），逐条给结论，受限项如实标注
        │
⑦ 发现缺陷 → 修复 → 复测（受影响模块回归重跑） → 记录
        │
⑧ 输出 QA-REPORT；清理工作区；集成分支定稿（不自动合 main、不 push）
```

---

## 6. 优先级

| 优先级 | 内容 |
|---|---|
| **P0（阻断交付）** | AC-1 合并完整、AC-2 冲突无损、AC-4/AC-5/AC-6 门禁与整体构建全绿、AC-10 缺陷修复闭环 |
| **P1（核心价值）** | AC-7 单测全绿、AC-8 逐模块功能验证矩阵（可自动化部分）、AC-9 数据权限回归 |
| **P2（完善）** | AC-3 合并历史可回溯、AC-11 交付物与 `.gitignore` 完善、环境受限项的人工验证清单 |

---

## 7. 依赖与风险

**依赖**
- 三条源分支 tip 固定：`feat/ai-middle-platform`=7961426、`cms-multisite`=22b37a6、`pay-middle-platform`=f83221f，共同基线 main=9670558。
- 三模块的权威功能规格：仓库根 `docs/PRD-AI中台模块.md`、`docs/PRD-CMS-多站点内容管理.md`、`docs/技术方案-支付中台模块.md`。
- 运行环境：MySQL/Redis/浏览器/外部 PSP 沙箱是否可用，决定功能验证能下沉多深。

**风险（已实测冲突，非猜测）**
- **合并冲突（高，已定位）**：`git merge-tree` 预演结果——
  - 合入 `cms-multisite`：`.gitignore`（content）、`cool-admin-midway/src/modules/base/service/sys/param.ts`（content）、`docs/teamflow/memory.md`（add/add）三处冲突。
  - 合入 `pay-middle-platform`：`.gitignore`（content）、`param.ts`（content）两处冲突。
  - `plugin/controller/admin/info.ts` 三支改动内容相同，可自动合并。
  - 应对：逐处语义合并，`param.ts` 统一保留"自赋值改注释"意图，`.gitignore` 取并集，`memory.md` 两段约定并存；严禁 `-X ours/theirs`。
- **跨模块类型冲突（中）**：单模块自身绿不代表合并后整体编译绿；须以整体 `tsc`/构建为准。
- **环境受限导致功能验证不完整（中）**：无 DB/Redis/浏览器时，数据权限隔离、报表合计、缓存失效、页面 CRUD、对账/余额一致性等无法本地执行，须如实标注而非默认通过。
- **共享文件回归（中）**：`base`/`plugin` 被多支触碰，修复时若改动共享代码易波及他模块，须回归。

---

## 8. 假设与待澄清

**（a）待确认事实（fact）**
- 本机是否具备可运行的 MySQL/Redis 与前端预览环境，以支撑"功能级"验证——未确认。**默认假设：不具备完整运行环境**，验证以门禁 + 单测 + 可在本地执行的接口/构建为主，依赖环境的项标注"环境受限·待人工"。若你确认可提供运行环境，验证可下沉到真实接口/页面。

**（b）用户取舍（taste）**
- **功能验证的验收口径/深度**：是"门禁+单测+可本地执行的接口/页面冒烟并逐条给证据"即可，还是要"逐条人工点完三模块所有页面"？**默认：前者**——要求每条"通过"附命令/请求/截图证据，不把纯静态检查当功能验证；逐页人工点验仅在浏览器环境可用时补做。
- **环境受限项的处理方式**：是否要求在本需求内搭建完整 MySQL/Redis/PSP 沙箱跑通全部验收？**默认：不搭建**——受限项标注"环境受限·待人工"并附复现命令，不谎报通过。
- **缺陷修复的边界**：若验证中发现的是设计级/需改架构/超出原验收范围的问题，是深修还是记录待办？**默认：只修阻断验收的缺陷**，超范围记录为待办，不擅自重构、不扩爆炸半径。
- **合并与收尾方式**：合并提交粒度与终点。**默认**：每个源分支一个 `--no-ff` merge commit 保留来源；完成后只交付 `feat/integration-verify`，**不自动合并 `main`、不 `push` 远端**，等你确认。

---

## 9. 工程约束

> 以下来自需求原话与澄清，逐条保留，不得静默改写。

- **合并方向**：以 `feat/ai-middle-platform`（tip 7961426，仅比 main 多 2 个 AI 中台提交）为基点新建并切入 `feat/integration-verify`（该分支已存在且当前已 checkout），再依次合入 `cms-multisite`、`pay-middle-platform`；最终内容等同三条都从 main 合入。仓库为**单一 Git 仓库**（`cool-admin-midway` 后端 + `cool-admin-vue` 前端并排于仓库根）。
- **合并动作**：`git merge cms-multisite` → `git merge pay-middle-platform`；建议 `--no-ff` 保留来源。
- **冲突处理约束**：允许产生并解决冲突，但**禁止** `-X ours` / `-X theirs` / `--strategy` 强行覆盖；逐处语义合并（详见 AC-2）。
- **未提交改动处理**：合并前工作区仅有未跟踪的 `docs/teamflow/20261207-r9/`（本需求任务夹），应**保留**、不参与冲突；任务夹文档随集成分支提交。
- **验证与修复**：在集成分支上做全量功能验证并修复；修复提交落在同一分支；修复后受影响模块回归须重跑通过。
- **`.gitignore` 完善（dev 阶段动作）**：审计并合并三处 `.gitignore` 为**覆盖本项目真实工具链的并集**——`node_modules/`（含 `**/node_modules`）、`pnpm-store/`/`.pnpm-store/`、`logs/`、`*.log`、`.env`/`.env.local`/`.env.*.local`、`coverage/`、`*.tsbuildinfo*`、`.DS_Store`、`.idea/`/`.vscode/`、`cool-admin-vue/build/` 等前端构建产物。目的：收尾提交会 stage 整棵树，噪声一旦入库即成永久历史，须在其前拦下。
- **不自动收尾到 main**：不自动 merge `main`、不 `push` 远端（默认，待用户确认可改）。

---

## 10. 里程碑建议

| 里程碑 | 内容 | 通过判据 |
|---|---|---|
| M1 合并落地 | 建/确认集成分支基点，依次合入 cms、pay，解决全部冲突 | AC-1、AC-2、AC-3 |
| M2 门禁全绿 | 后端 lint+tsc、前端 type-check+lint、整体构建 | AC-4、AC-5、AC-6 |
| M3 回归与单测 | AI/pay/CMS 单测与既有模块回归全绿 | AC-7、AC-9 |
| M4 功能验证 | 三模块逐条验证矩阵，逐条结论，受限项标注 | AC-8 |
| M5 修复复测 | 缺陷闭环修复 + 受影响模块回归重跑 | AC-10 |
| M6 交付 | QA-REPORT 定稿、工作区干净、`.gitignore` 完善 | AC-11 |

**文档结束。** 落地顺序建议：先合并与解冲突（M1）→ 门禁（M2）→ 单测回归（M3）→ 功能验证（M4）→ 修复复测（M5）→ 报告与收尾（M6）。全流程严守"不丢改动、不暴力解冲突、不拿静态检查充功能验证、不谎报受限项、不修 A 坏 B"。
