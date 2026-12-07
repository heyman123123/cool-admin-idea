# ACCEPTANCE · 20261207-r11-cms-content-config（终验）

CMS 内容模块三项配置化改造：①语言去字典（`cms_lang`）②内容模型字段定义数组输入 ③文章正文改 `cl-editor-tinymce`。
- **基线依赖**：`20261207-r7-cms-multisite`；本夹 `取代` 其 r7#AC-15（语言来源）、r7#AC-4（字段定义）、r7#AC-5（正文编辑器）。
- **分支**：`feat/integration-verify`（未合并 main、未 push）。
- **验收方式**：逐条比对 PRD 13 条 AC + 独立重跑 QA 遗留 checker + 本轮亲跑全部门禁 + 源码核对 + 架构一致性检查。DB/Redis 与登录浏览器（图形验证码）不可用属**环境限制**，相关项列入「人工补测清单」，未伪造通过。

## 一、验收结论依据（独立复核，非转述）

| 复核项 | 命令 | 结果 |
|---|---|---|
| 前端类型检查 | `cd cool-admin-vue && pnpm type-check` | exit 0（vue-tsc --build --force，0 error） |
| 前端 lint | `cd cool-admin-vue && npx eslint src/modules/cms` | exit 0（0 problem） |
| 前端构建 | `cd cool-admin-vue && pnpm build` | exit 0（tinymce chunk 正常产出 `tinymce@6.8.6`） |
| 后端 tsc | `cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json` | exit 0（0 error） |
| 后端 lint | `cd cool-admin-midway && npm run lint` | exit 0（仅 mwts 更新自检提示，非代码错误） |
| 字典种子结构 | `node logs/.../check-dict-seed.cjs` | exit 0 PASS（typeId 指向 id=1、orderNum 定序） |
| 语言接线契约 | `bash logs/.../check-t2t3-lang-tinymce.sh` | exit 0，14/14 PASS |
| 字段编辑器（真实 SFC） | `cd cool-admin-vue && node ../logs/.../check-field-editor.mjs` | exit 0，14/14 passed |
| AC-4 静态兜底 | `node logs/.../check-ac4-fallback.cjs` | exit 0 PASS（上轮 DEF-01 exit 1 已转 0） |
| AC-4 运行时兜底 | `cd cool-admin-vue && node ../logs/.../check-ac4-fallback-runtime.mjs` | exit 0，7/7 passed（真实载入 hook） |

## 二、逐条 AC 核对

| AC | 结论 | 关键证据 |
|---|---|---|
| AC-1 cms_lang 字典+预置 | ✅ | `cool-admin-midway/src/modules/dict/db.json`：dict_type(id=1,key=cms_lang) + dict_info(id=1/2/3, typeId=1, zh-cn/en/ja, orderNum 1/2/3)；实体 `@Entity('dict_type'/'dict_info')` 与键名一致；`config.local.ts:60 initDB:true`、无 `.lock`，首启可导入。运行态 `dict.info` 需 DB（人工补测）。 |
| AC-2 三处读字典、无硬编码 | ✅ | `grep` 三视图 `langOptions=[`/`'简体中文'` 命中 **0**；article/channel/site 均 `useCmsLang()` 接入（checker 14/14 覆盖）。 |
| AC-3 字典增改免改码免重启 | ✅（静态） | hook 读 `useDict().dict.get('cms_lang')` 的 computed，字典缓存刷新即重算，无本地写死；实跑生效需 DB（人工补测）。 |
| AC-4 空字典兜底+可读提示 | ✅ | `use-cms-lang.ts#fallbackOf`＝站点 `langs`→字典首项→`zh-cn`；article `displayLangs` 三级回退、site `onSubmit` 用 `fallbackOf`；运行时探针 7/7 证明三级链真实生效；三页均有 `el-alert` 提示。 |
| AC-5 字段定义数组输入 | ✅ | `components/field-editor.vue`（key/label/type 下拉/选项、增删行）+ `constants.ts#CMS_FIELD_TYPE_OPTIONS` 与后端 `CMS_FIELD_TYPES` **11 项逐字一致、顺序一致**；model.vue 经 `component.vm` 挂载，`form.fields` 实时为数组。 |
| AC-6 仍提交数组+不静默吞错 | ✅ | `model.vue#onSubmit`：非法 JSON/非数组/行校验失败均 `ElMessage.error` + `return` 阻断，不再 `fields=[]` 静默；行级 `validateFieldRows`（key/label 必填、key 唯一、type 合法）；checker 覆盖重复 key 标红与非法 JSON 阻断。 |
| AC-7 老模型回显不丢字段 | ✅ | field-editor `watch(modelValue)` 归一化渲染为行，未知 type 内置「未知（x）」选项保留；checker「历史 JSON 回显」「未知类型不报错保留」通过。 |
| AC-8 正文改 cl-editor-tinymce | ✅ | `article.vue:86` `<cl-editor-tinymce>`；旧正文 textarea 已移除（checker 断言）。 |
| AC-9 HTML 存 content/切 tab 不丢/空判定 | ✅（静态） | 受控绑定 `langs[lang].content`，语言 tab 加 `lazy` 不销毁；`isEmptyHtml`（`<p><br></p>` 等判空）；存取一致需浏览器实测（人工补测）。 |
| AC-10 无初始化报错/白屏、/tinymce/* 加载 | ✅（构建级） | `pnpm build` 产出 `tinymce@6.8.6` 与 `tinymce/themes/silver` chunk；控制台无错需浏览器 Network 复核（人工补测）。 |
| AC-11 门禁通过 | ✅ | 见第一节：前端 type-check/eslint/build、后端 tsc/lint 全 exit 0。 |
| AC-12 不破坏既有功能 | ✅（代码边界） | 后端仅改 `dict/db.json`（纯追加种子），未动任何 service/controller/entity；前端仅 4 个 cms 视图 + 3 个新增文件，改动局部化；运行态抽查需 DB（人工补测）。 |
| AC-13 工作区/`.gitignore` | ✅ | build 后 `git status` 无 `dist/`/`node_modules`/`*.log`/`*.tsbuildinfo` 噪声；`.gitignore` 覆盖 node_modules/.env/*.log/**/.lock/dist/build/*.tsbuildinfo（`git check-ignore` 证实）。 |

## 三、架构一致性检查（M3 质量门）

- **是否符合蓝图**：符合。`useCmsLang` 作为语言选项单一来源（三视图零复制，抽查 0 命中）；`field-editor.vue` + `constants.ts` 按蓝图抽为组件与镜像常量；`field-editor` 经 `useUpsert` 的 `component.vm` 装配，装配方式正确；`dict/db.json` 种子只读、未新增后端接口/表结构。
- **接口一致性**：`useCmsLang() -> { langOptions, langCodes, isEmpty, fallbackOf }` 与蓝图接口一致；`site.vue` 将 `langOptions`(ComputedRef) 传入 `cl-select` props，经 `cl-select` 源码确认 props 类型接受 `Ref<any[]>` 且内部 `toValue(props.options)` 解包，**运行时可用**（解除 T5 遗留疑虑）。
- **重复实现**：`field-editor#normalizeOptions` 与 `model.vue#normalizeFields` 各含一次 `/[,，]/` 选项拆分（OBS-02）。判为「提交边界防御性清洗 + 组件内展示归一」的双层，量级极小（~5 行），未破坏结构、未构成适配漂移。**结论：不构成需返工的架构偏离**；建议后续抽 `cms-field-utils` 公共函数（非阻断）。

## 四、遗留与观察（均为 P3，不阻断）

| 编号 | 级别 | 说明 |
|---|---|---|
| OBS-01 | P3 | `channel.vue` 空字典时下拉无兜底选项，仅 `el-alert` 提示；但 `lang` 默认 `'zh-cn'` 且表格按 zh-cn 正常加载，页面可操作（满足 AC-4「不卡死 + 可读提示」底线，未完全按站点 langs 兜底）。 |
| OBS-02 | P3 | 选项字符串拆分逻辑在 field-editor 与 model.vue 各一份（见第三节），建议抽公共 util。 |
| OBS-03 | P3 | 本夹无 DESIGN.md，无设计稿逐像素对照；渲染采用 Element Plus + `ae-*` 样式，hover/focus/disabled 由框架提供。 |

## 五、人工补测清单（环境限制，非交付缺陷）

| AC | 事项 | 方法 |
|---|---|---|
| AC-1/AC-3 | 首启导入 `cms_lang` 后 `dict.info` 非空；改字典免重启生效 | 起后端(MySQL+Redis)，`curl /admin/dict/info/list`；前端字典管理增改停用后刷新 |
| AC-4 | 空字典 + 站点 langs=en → 文章 tab 为 en；站点 langs 空 → zh-cn | 浏览器（登录后）清空字典/设站点 langs |
| AC-9/AC-10 | 正文 HTML 存取一致、切 tab 不丢；tinymce 实出、加粗/列表/链接/源码、无白屏、`/tinymce/*` 200 | 浏览器：填→存→重开→切 tab；DevTools Network |
| AC-12 | 既有发布/审核/多语言/栏目/站点/对外 API 回归抽查 | 运行环境接口回归 |
| 视觉 | 编辑器布局/留白/hover/focus 观感 | 浏览器截图/人工 |

## 六、判定

- 13 条 AC 在本环境可验证范围内**全部满足**：门禁全绿（本轮亲跑）、5 个 checker 全通过、架构符合蓝图、无 P0/P1/P2 阻断缺陷。
- 仅 3 条 P3 观察（不阻断）；DB/Redis/登录浏览器依赖项按「人工补测清单」复核。
- DEF-01（AC-4 站点 langs 兜底）上轮已修复并关闭，本轮运行时探针 7/7 独立复证。

验收结论：✅ 通过
