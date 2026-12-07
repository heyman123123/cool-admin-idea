# QA-REPORT · 20261207-r11-cms-content-config（复验轮 round-2）

CMS 内容模块三项配置化改造：①语言去字典（`cms_lang`）②字段定义数组输入 ③正文改 `cl-editor-tinymce`。
本轮为 **DEF-01（P2，AC-4 站点 langs 兜底）修复后的复验**，非全新测试。测试方式：全量重跑回归契约 + 新增运行时探针 + 编译/构建门禁；DB/浏览器相关项见「人工补测清单」。

## 一、范围与环境

- **本轮修复面**：`views/article.vue`（新增 `siteLangs`，`displayLangs` 改「字典→站点 langs→zh-cn」三级兜底，`resetLangs`/`activeLang` 复用 `displayLangs`）；`views/site.vue`（`fallbackOf(payload.defaultLang ? [payload.defaultLang] : undefined)` 传参）。
- **完整交付面**（未变）：后端种子 `dict/db.json`；前端新增 `hooks/use-cms-lang.ts`、`constants.ts`、`components/field-editor.vue`；修改 `views/article.vue`、`channel.vue`、`site.vue`、`model.vue`。
- **分支**：`feat/integration-verify`（未合并 main、未 push）。
- **环境限制（非交付缺陷）**：本机无 MySQL(3300/3306)/Redis(6379)、登录态浏览器（图形验证码）不可用，DB 实跑型与可视项列入人工补测清单，未伪造通过。

## 二、回归契约全量重跑（上一轮遗留 checker，逐条 verbatim 结果）

| # | checker | 退出码 | 通过数（verbatim） | 覆盖 |
|---|---|---|---|---|
| 1 | `check-ac4-fallback.cjs` | 0（上轮 **1**） | `PASS: AC-4 站点 langs 兜底链完整` | AC-4 静态接线（DEF-01 复现命令） |
| 2 | `check-dict-seed.cjs` | 0 | `PASS` | AC-1 种子结构/typeId/orderNum |
| 3 | `check-t2t3-lang-tinymce.sh` | 0 | `pass=14 fail=0`（14/14） | AC-2/AC-8/AC-9 契约 |
| 4 | `check-field-editor.mjs` | 0 | `14/14 passed` | AC-5/6/7 真实 SFC 渲染 |
| 5 | `check-ac4-fallback-runtime.mjs`（**本轮新增面**） | 0 | `7/7 passed` | AC-4 运行时 `fallbackOf` 三级兜底（见第四节） |

> 4 个既有 checker 全部由失败/通过维持并通过；DEF-01 的复现命令 `check-ac4-fallback.cjs` 由 exit 1 转 exit 0。

## 三、DEF-01 复验对照（上一轮 P2 → 本轮结论）

> 说明：本表为 defect 复验对照，severity 列名用 `round-2 级`（非宿主 tracker 的 `严重级`），故不会被导入为「新的开放缺陷」。

| 编号 | round-2 级 | 功能模块 | 关联验收项 | 复验命令 | 复验结果（通过判据） |
|---|---|---|---|---|---|
| DEF-01 | 已修复/关闭 | 语言字典化（AC-4） | AC-4 | `node logs/teamflow/tf-mxdfwhix-q2zb00/scripts/check-ac4-fallback.cjs` | **exit 0**，输出 `PASS: AC-4 站点 langs 兜底链完整（article displayLangs + site fallbackOf）`（上轮 exit 1） |

**类级 sweep 复核（与修复摘要比对，一致）**：`grep -rnE "fallbackOf\(\s*\)|\[\{ label: 'zh-cn', value: 'zh-cn' \}\]|langOptions\.value\[0\]\?\.value" cool-admin-vue/src/modules/cms/views/` → 修复前 **5 命中**、修复后 **0 命中**；与修复摘要宣称 5→0 **一致**，无分歧。

## 四、本轮新增面探针：AC-4 运行时兜底链真实执行

上一轮对 AC-4 只有 grep 静态检查（存在性），未执行后备逻辑。本轮新增 `check-ac4-fallback-runtime.mjs`：用 `vite ssrLoadModule` 载入**真实** `hooks/use-cms-lang.ts`（仅将上游 `/$/dict` 字典源替换为可控桩，不替换被测逻辑），注入字典数据后真实调用 `fallbackOf()` 断言三级兜底。结果 **7/7 passed**：

- 空字典 + 站点 `langs=['en']` → 返回 `['en']`（AC-4 核心修复点）
- 空字典 + 无站点 langs / 站点 langs 全空值 → 回退内置 `['zh-cn']`（末层）
- 字典非空（zh-cn/en/ja）→ `langOptions` 3 项、`langCodes` 顺序正确、`isEmpty=false`
- 字典非空无站点 langs → `fallbackOf` 取字典首项 `['zh-cn']`
- 字典非空 + 站点 langs 含值 → 站点优先于字典首项
- 空字典 → `isEmpty=true`

## 五、门禁与交付卫生（本轮重跑）

| 命令 | 退出码 | 断言/结论 |
|---|---|---|
| `cd cool-admin-vue && pnpm type-check` | 0 | `vue-tsc --build --force` 全通过，0 error |
| `cd cool-admin-vue && npx eslint src/modules/cms` | 0 | 0 problem |
| `cd cool-admin-vue && pnpm build` | 0 | 构建成功，tinymce chunk 正常产出 |
| `cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json` | 0 | 0 error |
| `cd cool-admin-midway && npm run lint` | 0 | mwts 自检通过（仅 update 检查提示，非代码错误） |
| `git status --porcelain=v1` | 0 | 无 `dist/`/`node_modules`/`*.log`/`*.tsbuildinfo` 等产物；`cool-admin-vue/dist`、`node_modules`、后端 `logs` 均 IGN |

## 六、接口一致性与架构符合性（静态，无需运行）

- **接口一致性**（逐项确认成员真实存在，非仅文件存在）：①`use-cms-site.ts` 返回 `{ sites, currentId }`，与 `article.vue` 解构一致；②后端 `entity/site.ts:31` 确有 `langs: string[]`，`article.vue` 读 `site?.langs` 成立；③`fallbackOf(siteLangs?: string[])` 签名与两处调用一致（`fallbackOf(siteLangs.value)`、`fallbackOf(payload.defaultLang ? [payload.defaultLang] : undefined)`）；④`article.vue:279` `import { ref, reactive, computed, onMounted } from 'vue'`，`computed` 已引入。
- **架构蓝图符合性**：`useCmsLang` 仍为语言选项单一来源，本轮修复 `displayLangs` 复用，未新增硬编码重复；`field-editor.vue`+`constants.ts` 抽象到位。**未发现抽象未抽取/重复实现导致的结构破损**（轻微重复见 OBS-02）。

## 七、缺陷表（仅列本轮仍 OPEN 的缺陷）

未发现 P0/P1/P2 阻断缺陷（DEF-01 已修复并关闭，见第三节）。

| 编号 | 严重级(P0/P1/P2/P3) | 功能模块 | 复现步骤 | 期望行为 | 实际行为 | 关联验收项 | 检测命令 | 通过判据 |
|---|---|---|---|---|---|---|---|---|
| OBS-01 | P3 | 语言字典化（channel） | `cms_lang` 置空后进「栏目管理」看语言下拉 | 下拉应有兜底选项不空白 | `channel.vue` 仅弹 `el-alert` 提示，`v-for langOptions` 空时下拉空白（页面仍可操作） | AC-4 | - | - |
| OBS-02 | P3 | 架构（轻微重复） | 代码审阅 | 选项拆分/清洗单一来源 | `field-editor.vue#normalizeOptions` 与 `model.vue#normalizeFields`（`/[,，]/` 拆分）各实现一遍 | AC-5/AC-6 | - | - |
| OBS-03 | P3 | 工艺（Craft） | 对照设计 | 按 DESIGN.md 逐屏核视觉 | 本需求夹**无 DESIGN.md**，无设计稿可逐像素对照；渲染采用 Element Plus + ae-* 样式，hover/focus/disabled 由框架提供 | - | - | - |

## 八、人工补测清单（环境限制，非交付缺陷）

| 验收项 | 事项 | 方法 / 工具 |
|---|---|---|
| AC-1/AC-3 | 首启导入 `cms_lang` 后 `dict.info` 非空；改字典免重启生效 | 起后端（initDB，MySQL+Redis）；`curl /admin/dict/info/list`；前端字典管理增改停用后刷新 |
| AC-4（修复可视复核） | 空字典 + 当前站点 langs=en → 文章语言 tab 应为 en；站点 langs 空 → zh-cn | 浏览器（登录后）清空字典/设站点 langs |
| AC-8/AC-10 | tinymce 实出现、加粗/列表/链接/源码、无白屏、`/tinymce/*` 200 | 浏览器 DevTools Network |
| AC-9 | 保存回显一致、多语言 tab 来回切不丢正文 | 浏览器：填→存→重开→切 tab |
| AC-12 | 既有发布/审核/多语言/栏目/站点/对外 API 回归抽查 | 运行环境接口回归 |
| 视觉 | 编辑器布局/留白/样式、hover/focus 观感 | 浏览器截图/人工 |

## 九、结论

- **DEF-01 已修复并关闭**：`check-ac4-fallback.cjs` 由 exit 1 → exit 0，类级 sweep 5→0 与修复摘要一致；新增运行时探针 7/7 证明 `fallbackOf` 三级兜底链真实生效。
- 回归契约 4 个既有 checker 全通过（14/14、14/14、PASS、PASS）；门禁全绿（后端 lint/tsc、前端 type-check/lint/build）；交付卫生干净。
- 无 P0/P1/P2 开放缺陷，仅 3 条 P3 观察（OBS-01/02/03），不阻断。
- **判定：可验收**。DB/浏览器依赖项按「人工补测清单」复核。
