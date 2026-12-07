<!-- meta: summary="对 CMS 内容模块做三项配置化改造：语言选项改由字典管理维护、内容模型「字段定义」改为可增删的动态数组输入、新增/编辑文章正文改用 editor-tinymce 富文本编辑器。" -->

# PRD · CMS 内容模块三项配置化改造

基线依赖：20261207-r7-cms-multisite（CMS 多站点模块；其语言多语言、内容模型、文章编辑行为不得回退）

取代：20261207-r7-cms-multisite#AC-15：语言来源由代码写死的选项（zh-cn/en/ja）改为「字典管理」中由运营维护的 `cms_lang` 字典；编辑页仍按语言生成 tab。
取代：20261207-r7-cms-multisite#AC-4：内容模型的「字段定义」不再用 JSON 文本框录入，改为可增删的动态数组输入（仍产出 `fields: any[]` 供文章按字段动态渲染）。
取代：20261207-r7-cms-multisite#AC-5：文章正文富文本编辑器由 `el-input` 多行文本（原定 editor-wang）改为项目内置插件 `editor-tinymce`（TinyMCE）。

> 一句话：把 CMS 里三处「写死/难用」的地方改成运营可配置、可点选维护的形态——语言去字典、字段定义点选式数组、正文换专业富文本编辑器；只改前端交互与数据来源，不动 CMS 的后端表结构与发布/权限/对外 API 逻辑。

---

## 1. 背景与目标

### 1.1 问题
CMS 多站点模块（r7）已上线语言、内容模型、文章编辑能力，但三处实现是「写死/难用」的：
- **语言写死**：`article.vue`、`channel.vue`、`site.vue` 里的 `langOptions` 是硬编码的 `zh-cn / en / ja`（见 `cool-admin-vue/src/modules/cms/views/article.vue:202`、`channel.vue:124`、`site.vue:33`）。每加一种语言都要改 3 个前端文件并重新发版，运营无法自助。
- **字段定义靠手写 JSON**：`model.vue` 的「字段定义」是一个 JSON 文本框（`cool-admin-vue/src/modules/cms/views/model.vue:88-101`），要人手动拼 `[{"key":"author","label":"作者","type":"text"}]`，易拼错、易把格式写坏，出错还被 `catch` 后静默置空。
- **正文编辑器太弱**：文章每语言正文「内容」只是 `el-input type="textarea"`（`article.vue:133-136`），不支持加粗/列表/插图/源码，不适合写富文本正文。

### 1.2 目标（Outcome）
1. 语言的**全集来源**改为「字典管理」里的一个字典，运营在后台增删改即可，不改代码、不重启。
2. 内容模型「字段定义」改为**可增删的动态数组输入**，点选式填写，保存后仍是后端可校验的数组。
3. 文章正文使用 `editor-tinymce` 富文本编辑器，产出 HTML 正文，保存/回显一致、多语言互不覆盖。

### 1.3 关键决策
- **D1 语言用框架自带字典，不新建语言表**：复用 `cool-admin-midway/src/modules/dict`（`dict_type` / `dict_info`）与前端 `useDict()`；新建字典类型 `cms_lang`，`dict_info.value` 存语言代码（如 `zh-cn`）、`name` 存显示名（如「简体中文」）、`orderNum` 控序。
- **D2 字段定义仍产出 `fields: any[]`**：后端 `cms_model.fields` 本就是 `json` 数组，`CmsModelService.validateFields` 已校验 key/label/type/key 唯一（`cool-admin-midway/src/modules/cms/service/model.ts`）。本次只换前端录入方式，不动后端契约。
- **D3 正文仍存 HTML，不改表结构**：`cms_article_lang.content` 为 `longtext`、`contentFormat` 默认 `HTML`（`cool-admin-midway/src/modules/cms/entity/article_lang.ts:34-43`），TinyMCE 的 HTML 恰好匹配，零后端改动。
- **D4 复用内置插件，不新增依赖**：`editor-tinymce` 插件已在 `cool-admin-vue/src/plugins/editor-tinymce/`，组件名 `cl-editor-tinymce`，`tinymce`/`@tinymce/tinymce-vue` 已在 `package.json`，静态资源在 `public/tinymce/`，通过 `import.meta.glob('/src/{modules,plugins}/*/config.ts')` 自动注册启用。

---

## 2. 用户故事与验收标准（AC）

> AC 在本任务夹内从 AC-1 起独立编号；每条可测/可量化。P0=本期必做，P1=应有增强。

### US-A 语言改由字典维护（对应需求①）
作为内容运营，我要在「字典管理」里维护 CMS 支持的语言，改完前端各语言选择处立即生效，不用改代码发版。
- **AC-1（P0）** 存在字典类型 `cms_lang`（名称如「CMS 语言」），并预置三条：简体中文=`zh-cn`、English=`en`、日本語=`ja`；首启后调用 `service.dict.info.data({ types: ['cms_lang'] })` 返回非空且 `value` 为语言代码字符串、`name` 为显示名。
- **AC-2（P0）** CMS 内全部语言选择处的选项均来自字典 `cms_lang`，代码中不再存在写死的语言常量数组：`article.vue`（编辑抽屉语言 tab）、`channel.vue`（顶部语言切换）、`site.vue`（「默认语言」单选与「启用语言」多选）三文件 `grep` 不到 `'简体中文'`/`'English'`/`'日本語'` 与 `'zh-cn'`/`'en'`/`'ja'` 组成的硬编码数组。
- **AC-3（P0）** 在「字典管理」新增/修改/停用 `cms_lang` 条目后（不改代码、不需重启后端），刷新页面或字典缓存后，上述三处语言下拉/tab 立即反映变化；新增语言可被用于新建/编辑文章、栏目（对应语言的 `_lang` 行可正常存取）。
- **AC-4（P0，防呆）** 当 `cms_lang` 未配置或为空时，页面**不得**出现语言 tab/下拉空白到无法编辑：按站点 `langs` 兜底，站点也为空时回退内置最小默认（`zh-cn`），并给出可读提示（如「未找到 CMS 语言字典，已按默认语言显示」）。

### US-B 内容模型「字段定义」改为数组输入（对应需求②）
作为建模型的开发者，我要在「内容模型」里用点选方式逐行定义字段，而不是手写 JSON。
- **AC-5（P0）** `cms/model` 新增/编辑的「字段定义」改为**可增删的动态数组输入**：支持「新增一行 / 删除一行」，每行可编辑 `key`、`label`、`type`（下拉取自后端 `CMS_FIELD_TYPES`：text/textarea/richtext/number/select/radio/checkbox/date/image/file/switch），当 `type` 为 select/radio/checkbox 时可填选项；保存时不再要求用户手写 JSON。
- **AC-6（P0）** 保存提交给后端的 `fields` 仍为数组并**通过 `validateFields`**（key/label 必填、type 合法、key 不重复）；校验不通过时前端给出**明确、可见**的错误提示（行级或整体），**不得**像当前那样 `catch` 后静默 `fields=[]` 把用户输入吞掉。
- **AC-7（P0）** 向后兼容：已存在的模型（DB 中 `fields` 已是数组）打开编辑时正确**回显为数组行**（按 key/label/type 还原，未知 type 给出可识别提示），保存不丢失既有字段定义。

### US-C 文章正文改用 editor-tinymce（对应需求③）
作为内容编辑，我要用专业富文本编辑器写文章正文。
- **AC-8（P0）** 「新增文章」与「编辑文章」每语言正文「内容」字段使用 `cl-editor-tinymce`（TinyMCE）组件（`cool-admin-vue/src/plugins/editor-tinymce/components/tinymce.vue`），替换原 `el-input` 多行文本框；编辑器可正常出现、可加粗/列表/插入链接/源码编辑。
- **AC-9（P0）** 正文按 HTML 保存到 `cms_article_lang.content`（`contentFormat` 默认 `HTML`），保存后再次打开**内容一致回显**；多语言 tab 来回切换**不丢失**已编辑内容；空正文判定正确（空 HTML 视为空）。
- **AC-10（P0）** 页面可用且无控制台错误：打开新增/编辑文章、切换语言 tab、保存均无 tinymce 初始化报错或白屏；静态资源 `/tinymce/*` 正常加载。

### US-D 质量门（三项共同）
- **AC-11（P0）** 门禁通过：前端 `pnpm type-check` 0 error、`pnpm lint` 通过、`pnpm build` 成功；若涉及后端则 `npm run lint` 通过、`tsc --noEmit` 0 error。
- **AC-12（P0，回归）** 三项改动**不破坏 CMS 既有功能**：文章列表/增改查、发布/审核/下线、多语言存取与缺译回退、栏目切换语言、站点默认/启用语言、对外只读 API 均正常（抽查回归）。
- **AC-13（P1，交付卫生）** 工作区收盘干净：`git status` 无构建/缓存/依赖类噪声；`.gitignore` 覆盖本项目工具链产物（见 §9）。

---

## 3. 范围与非目标

### 3.1 本期做（In Scope）
- 需求①：新增字典类型 `cms_lang`（预置 3 条 + 可运营维护），并把 `article.vue` / `channel.vue` / `site.vue` 三处语言选项改为读字典 `cms_lang`；含字典为空时的兜底。
- 需求②：`model.vue` 的「字段定义」改为动态数组输入（增删行 + 类型下拉 + 选项），仍提交 `fields: any[]`；修正静默吞错。
- 需求③：`article.vue` 每语言正文「内容」改用 `cl-editor-tinymce`。
- 字典种子数据落位（`cool-admin-midway/src/modules/dict/db.json` 增加 `cms_lang` 类型与条目，或经营运在「字典管理」录入并固化为种子，见 §10）。
- 门禁与 `.gitignore` 交付卫生。

### 3.2 非目标（Out of Scope，明确决定）
- **不改后端 CMS 表结构**：`fields` 仍 `json` 数组、`content` 仍 `longtext`+`contentFormat=HTML`；不新增字段、不做数据迁移。
- **不新建独立「语言」业务表**，也不做语言包/i18n 文案翻译体系；只做「语言选项来源」配置化。
- **不改**发布/审核/定时/数据权限/对外只读 API/SEO 等 r7 既有逻辑。
- **不引入新的富文本或数组组件依赖**（tinymce 已在仓内）；不替换其它页面已有的 editor-wang/editor-tinymce 用法。
- **不做自动翻译**、不做语言与站点 `langs` 的强一致联动校验（保持现状语义）。

---

## 4. 反面目标 / anti-goals

> 即使「技术上都跑通、单测/构建全绿」，出现下列任一情况，人仍会判定本次改造失败：

1. **改字典不生效**：在「字典管理」里把 `cms_lang` 的某一语言改名/停用/新增后，文章、栏目、站点页的语言下拉或 tab 仍旧显示老三样，或必须改代码/重启才变——运营的「可配置」等于没做。
2. **字典没配就卡死**：`cms_lang` 为空时，新建文章连语言 tab 都空白，正文完全无法录入（或站点/栏目页语言下拉空白）——把配置当成了硬前提，反而更脆弱。
3. **数组输入存不进去或悄悄丢数据**：用新数组输入填好字段，点保存却 500/报「fields 必须是数组」，或某行 type/选项被静默丢弃、`catch` 后清空——用户干完活发现白干。
4. **老模型被抹**：打开一个历史模型，字段定义回显为空/错位，随手保存就把原有 `fields` 覆盖清空——历史数据被破坏。
5. **换了编辑器反而丢正文**：文章切一次语言 tab 正文就没了，或保存后正文变成一堆脏 HTML/丢格式，或编辑器白屏、控制台报 tinymce 初始化错误——比原来的文本框更难用。

---

## 5. 交互流程概览

- **① 语言（字典）**：字典管理 → 维护 `cms_lang`（名称/代码/排序）→ 进入 CMS 站点/栏目/文章页 → 页面读 `cms_lang` 渲染语言下拉与 tab → 运营新增语言即时可选。
- **② 内容模型**：内容模型 → 新增/编辑 → 「字段定义」点「+ 新增字段」逐行填 `key / label / type（下拉）/ 选项（按类型出现）`，可删行 → 保存提交 `fields: any[]` → 后端校验（必填/类型/唯一）→ 成功或显式报错。
- **③ 文章正文**：文章 → 新增/编辑 → 选语言 tab → 正文用 `cl-editor-tinymce` 富文本编辑（加粗/列表/链接/源码）→ 保存为 HTML 至 `cms_article_lang.content` → 再次打开回显一致。

---

## 6. 优先级

| 编号 | 用户故事 | 优先级 | 说明 |
|---|---|---|---|
| AC-1~AC-4 | 语言字典化 | P0 | 需求①核心，含防呆兜底 |
| AC-5~AC-7 | 字段定义数组输入 | P0 | 需求②核心，含兼容与显式报错 |
| AC-8~AC-10 | 正文改 editor-tinymce | P0 | 需求③核心 |
| AC-11~AC-12 | 门禁与回归 | P0 | 交付底线 |
| AC-13 | 交付卫生 | P1 | `.gitignore`/工作区干净 |

---

## 7. 依赖与风险

### 7.1 依赖（均已在仓内，无需新增重型依赖）
- 字典：后端 `modules/dict`（`dict_type`/`dict_info`）+ 前端 `useDict()`（`cool-admin-vue/src/modules/dict/index.ts`），`dict.refresh()` 在登录后加载全部字典。
- 富文本：插件 `editor-tinymce`（组件 `cl-editor-tinymce`）+ `tinymce`/`@tinymce/tinymce-vue` 依赖 + `public/tinymce/` 静态资源，均已在仓。
- 内容模型：后端 `CMS_FIELD_TYPES` 与 `CmsModelService.validateFields` 已就绪，`cms_model.fields` 为 json 数组。

### 7.2 风险 → 缓解
| 风险 | 影响 | 缓解 |
|---|---|---|
| `cms_lang` 无种子，首启字典为空 | 语言 tab/下拉空白，无法编辑 | AC-4 代码兜底 + §10 落种子（dict/db.json 或运营录入固化） |
| 字典值是字符串、前端按数值使用 | 语言代码被误转/比较失败 | 语言代码为 `zh-cn` 等非数字串，`dict` 存 `value` 原样；代码按字符串处理 |
| 老模型 `fields` 含旧/未知 type | 回显异常或被覆盖 | AC-7 回显兼容 + 未知 type 提示，保存不丢字段 |
| TinyMCE 静态资源缺失/路径错 | 编辑器白屏或 404 | AC-10 校验 `/tinymce/*` 加载；沿用插件默认 asset 路径 |
| 多语言切换丢正文 | 内容丢失 | AC-9 用受控 `langs[lang].content` 绑定，切换不重置已填内容 |
| 误动 r7 其它逻辑 | 回归 | AC-12 抽查回归；只改这三处数据来源/组件 |

---

## 8. 里程碑建议

| 里程碑 | 范围 | 产出 |
|---|---|---|
| M1 语言字典化 | AC-1~AC-4 | `cms_lang` 字典 + 三页读字典 + 兜底 |
| M2 字段数组输入 | AC-5~AC-7 | `model.vue` 动态数组输入 + 后端校验联动 + 兼容回显 |
| M3 正文编辑器 | AC-8~AC-10 | `article.vue` 正文 `cl-editor-tinymce` + HTML 存取一致 |
| M4 门禁与收尾 | AC-11~AC-13 | 门禁全绿、回归抽查、`.gitignore`/工作区干净 |

---

## 9. 工程约束

- **分支与合入（原样保留）**：在**当前集成分支 `feat/integration-verify`** 上实施；**完成后不自动合并 main、不 push**。
- **现有未提交改动处理**：工作区已存在未提交/未跟踪改动——`design/article-editor/app.css`、`design/article-editor/article-create.html`、`design/article-editor/article-edit.html`、`design/article-editor/assets/`、`design/article-editor/page-settings.json` 及本任务夹 `docs/teamflow/20261207-r11-cms-content-config/`。这些设计稿与需求③（文章编辑器）相关：若确认为本需求的设计依据则随本次一并纳入；若为临时草稿则不混入交付提交，绝不因收尾提交把无关草稿带入主线。开发前先确认其归属，再决定是否纳入本次提交。
- **技术约定**：全程中文（回复/注释/文档）；遵守 `AGENTS.md` 与前后端各自 `.cursor/rules` 的 8.x 写法；不新增外键；组件/接口沿用 cool-admin 8.x 习惯；复用内置 `editor-tinymce` 与字典模块，不引入新依赖。
- **门禁命令**：前端（`cool-admin-vue/`）`pnpm type-check`、`pnpm lint`、`pnpm build`；后端（`cool-admin-midway/`，若涉及）`npm run lint`、`tsc --noEmit`。
- **版本库卫生（开发阶段动作）**：收尾提交会把整棵树 `git add`，务必核对 `.gitignore` 覆盖本项目真实工具链产物：
  - 前端 Vite：`cool-admin-vue/dist/`、`cool-admin-vue/build/`、`cool-admin-vue/.vite/`、`**/node_modules`、`.pnpm-store/`；
  - 后端：`cool-admin-midway/dist/`、`coverage/`、`*.tsbuildinfo`；
  - 环境/运行期：`.env*`、`logs/`、`docker-data/`、系统/IDE（`.DS_Store`、`.idea/`、`.vscode/`）。
  - 已知噪音：`cool-admin-vue/build/cool/eps.d.ts`、`cool-admin-vue/packages/vite-plugin/dist/*` 已被 git 跟踪且每次构建会重生成（反复 dirty）。若团队确认这些是构建产物，应在本次顺带 `git rm --cached` 并从跟踪中移除；若属有意提交的本地包产物则保持并在交付说明中注明。验收：`git status` 无上述产物噪声，收尾树内无构建/依赖/缓存垃圾。

---

## 10. 假设与待澄清

> 下列每项也会写入状态块的 `openQuestions`，并标注 `kind`（fact/taste）。

### 10.1 未定事实（kind = fact，需确认或经核查钉死）
- **（fact）「语言写死」的改造范围**：已定位写死点为 `article.vue:202`、`channel.vue:124`、`site.vue:33` 三处 `langOptions`。假设三处**全部**改为读 `cms_lang`（含站点页，保证「单一来源」）；若用户只想改文章/栏目内容页而不含站点页，则站点页保留现状，范围缩小。
- **（fact）「cms/model 的内容」指 `fields` 字段定义**：已定位为 `model.vue:88-101` 的 JSON 文本框（提交后 `JSON.parse` 成数组）。假设需求②即指此项改为动态数组输入；若指的是模型其它字段，需另行澄清。
- **（fact）`cms_lang` 种子落位方式**：假设在 `cool-admin-midway/src/modules/dict/db.json` 增加 `cms_lang` 类型与三条条目（首启初始化），使新环境开箱有语言；若团队不允许动 dict 模块种子，则改为交付「运营在字典管理手动录入」并在文档中给出录入清单。
- **（fact）字典 key 命名**：假设使用 `cms_lang`（团队此前无既有约定，新建）；若已有统一命名规范，以规范为准。

### 10.2 用户口味决策（kind = taste，各有默认推荐）
- **（taste）语言字典初始集合**：默认沿用现有的 简体中文/English/日本語（`zh-cn/en/ja`），不擅自增删语言；若用户希望预置其它语言，仅改种子条目。
- **（taste）字段数组输入的交互形态**：默认「行内卡片式增删（+新增 / 删除），不做拖拽排序、不保留 JSON 手写入口」，以简单可点选为先；若用户要拖拽排序或想要一个「高级 JSON」折叠入口作为兜底，可增加，但会增加复杂度。
- **（taste）正文编辑器的功能集**：默认使用 `cl-editor-tinymce` 插件既有默认工具栏（含加粗/列表/链接/表格/图片走文件空间/源码），不额外裁剪；若用户要极简工具栏或关闭图片上传，另行配置。
- **（taste）是否把站点页也纳入字典**：见 10.1 首条，若用户倾向「只改内容页」，则以「只改 article/channel」为默认之外的可选，默认推荐「三处统一」。

> 如无上述偏好，将按各自的推荐默认实现；若用户对任一项另有决定，仅影响对应实现细节，不改变本 PRD 的主要 AC 与范围。
