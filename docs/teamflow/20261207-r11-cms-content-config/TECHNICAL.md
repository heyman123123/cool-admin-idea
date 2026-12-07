# 技术方案 · CMS 内容模块三项配置化改造（r11）

> 任务夹：`docs/teamflow/20261207-r11-cms-content-config/`
> 基线依赖：`docs/teamflow/20261207-r7-cms-multisite/`（本方案显式取代其 AC-15 语言来源、AC-4 字段定义、AC-5 正文编辑器）
> 分支：`feat/integration-verify`（不合并 main、不 push）
> 范围：仅改前端交互与数据来源；**不动后端表结构、发布/审核/多语言/栏目/站点/对外 API**。

## 0. 架构判断（一句话）

三项改造全部落在「前端交互层 + 一个只读字典种子」，不需要新增后端接口、不改实体结构；风险集中在两点：**字典空值兜底**与**fields 静默吞错**。据此把工作拆成「字典化语言 / 字段动态数组 / 正文编辑器 / 门禁与卫生」四条互不共享文件的并行线。

---

## 1. 现状与继承（必须先读）

1. **语言写死**：`langOptions` 在前端三处复制——`article.vue`（HEAD 202-206，工作区改写后 293-297）、`channel.vue:124-128`、`site.vue:33-37`。这是唯一来源，后端没有语言字典表。
2. **字段定义是 JSON 文本框**：`model.vue:88-101` 用 `el-input type=textarea` 手填 JSON；`onSubmit` 里 `JSON.parse` 失败直接 `fields = []`（**静默吞错**，`model.vue:103-113`）。
3. **正文是 textarea**：`article.vue` 正文区 `el-input type=textarea :rows=16 class="ae-content" v-model="langs[l.value].content"`（工作区约 76-86 行；HEAD 为抽屉内同语义控件）。
4. **工作区已存在未提交改动**：`cool-admin-vue/src/modules/cms/views/article.vue` 已被改写为 888 行「整页编辑器」（`ae-shell/ae-topbar/ae-main/ae-aside`），与 `design/article-editor/*` 设计稿对应；`design/article-editor/tokens.css` 已 M，另有 `app.css`、`article-create.html`、`article-edit.html`、`assets/`、`page-settings.json` 未跟踪。
   - 处理约定：该整页改版**视为 req③ 的 UI 基线予以保留**（正文仍为 textarea，正待换 tinymce）；开发须在开工前先确认其归属（PRD §9 待澄清项），不属于本需求则 `git stash` 隔离后再改，**不得**把它算作本需求产出提交说明。

> 结论：三条改造都建立在「当前工作区代码」之上，方案给出的锚点同时兼容整页版与抽屉版（正文控件语义一致）。

---

## 2. 数据模型与存储

### 2.1 语言字典（req①）

- **复用框架字典**，不新增表、不新增后端模块接口：
  - `dict_type`：一条语言类型，`key = cms_lang`、`name = 内容语言`。
  - `dict_info`：三条语言项，`typeId` 指向该类型，`name/value` 为语言码，`orderNum` 定序。
- **种子落点**：`cool-admin-midway/src/modules/dict/db.json`（当前为空 `[]`，可直接追加；或用 `base/db.json` 的显式 id 风格保证幂等）。推荐显式 id，避免 dict_type 初始为空导致自增不确定性：

```json
{
  "dict_type": [{ "id": 1, "key": "cms_lang", "name": "内容语言" }],
  "dict_info": [
    { "id": 1, "typeId": 1, "name": "简体中文", "value": "zh-cn", "orderNum": 1, "remark": "默认语言" },
    { "id": 2, "typeId": 1, "name": "English", "value": "en", "orderNum": 2 },
    { "id": 3, "typeId": 1, "name": "日本語", "value": "ja", "orderNum": 3 }
  ]
}
```

- **生效链路**：`dict_info.value` 为 `'zh-cn'` 时，`service/info.ts` 的 `isNaN(Number(value))` 判定会保留字符串（`code` 字段同理），因此字典值可安全作语言码。
- **生效时机**：种子只在 `config.local.ts` 的 `initDB:true` 首启导入；导入后会生成 `.lock/db/dict.db.lock`。**修改种子需删该锁文件再重启**（dev 环境）。生产 `initDB:false`，语言数据由运营在后台「字典管理」里维护——这正是 AC-3「改字典免重启免改代码即生效」的实现基础（字典刷新走 `dict.refresh()`，运营改完点刷新即生效）。
- **AC-3 的前提**：前端三处语言选项必须**运行时读字典**、不得再 import 静态数组；否则改字典不生效。

### 2.2 model 字段定义（req②）

- **存储不变**：`cms_model.fields` 仍为 JSON 数组，元素 `{ key, label, type, options?, required?, placeholder? }`。**表结构零改动**。
- 数组元素类型域以后端 `CMS_FIELD_TYPES` 为准（`service/model.ts`）：`text/textarea/richtext/number/select/radio/checkbox/date/image/file/switch`。前端不新增后端接口去取它，改为在 `cool-admin-vue/src/modules/cms/constants.ts` 放一份**镜像常量** `CMS_FIELD_TYPE_OPTIONS`（value 与后端逐字一致），注释标明「与后端 service/model.ts#CMS_FIELD_TYPES 保持同步，后端为唯一校验权威」。
- 老数据兼容：数组元素缺 `type` 视为 `text`；`type` 不在枚举内时**不静默删**，在下拉里以原值作为额外 option 展示并标红提示（AC-7）。

### 2.3 文章正文（req③）

- `cms_article_lang.content` 已是 `longtext`，`contentFormat` 默认 `'HTML'`（dict `['HTML','JSON']`）。**存 HTML 零后端改动**。
- 后端 `article.service` 的 `saveWithLangs` 对 HTML 正文执行 `sanitizeHtml`（`cool-admin-midway/src/util/xss.ts`）：仅剥离 `script/iframe/object/embed/style/link/meta/base/form` 标签与 `on*` 属性、`javascript:` 协议，保留 `p/strong/em/ul/ol/li/a/img/table/h1-h6/pre` 等富文本结构——**tinymce 输出的正文可安全落库**，无需改白名单。
- 空判定：tinymce 空内容可能产出 `''`、`'<p>&nbsp;</p>'`、`'<p></p>'`、`'<p><br></p>'`；前端落库前统一按「去标签后是否为空」判定（见 §6.3）。

---

## 3. 后端 API 契约

**本需求不新增、不改任何后端接口**（AC-12 回归红线）。沿用既有：

| 接口 | 方法/入参 | 返回 | 说明 |
|---|---|---|---|
| `/admin/cms/model/add`、`/update` | `body: { name, code, fields: any[], ... }` | `BaseResult` | `service/model.ts#validateFields` 校验 `fields` 必为数组、`key/label` 必填、`type∈CMS_FIELD_TYPES`、`key` 唯一，失败抛 `CoolCommException`（AC-6 显式报错来源） |
| `/admin/cms/article/save` | `body: { article, langs: { [lang]: { title, summary, slug, content, seo } } }` | `BaseResult` | `saveWithLangs` 落 `cms_article_lang.content`（HTML），自动 `sanitizeHtml` |
| `/admin/cms/article/detail` | `query: { id }` | `{ article, langs, sites }` | 回显正文与多语言 |
| `/admin/dict/info/list`、`/admin/dict/type/list` | 框架接口 | 字典列表 | 语言选项数据源（后台字典管理维护） |
| `/admin/cms/channel/save`、`/site/save` | 沿用 | 沿用 | 只换前端语言选项来源，入参结构不变 |

> 前端 `service` 由 `virtual:eps` 从后端 `/admin/base/open/eps` 动态生成。**任何「新增后端接口」都会触发 eps/eps.d.ts 再生成，风险与收益不匹配**，故字段类型下拉走前端常量镜像，不做新接口。

---

## 4. 前端模块与页面拆分

### 4.1 新增：语言字典组合式函数（req①核心）

`cool-admin-vue/src/modules/cms/hooks/use-cms-lang.ts`

```ts
export interface CmsLangOption { label: string; value: string }
export function useCmsLang(): {
  langOptions: ComputedRef<CmsLangOption[]>;   // 字典非空：来自 dict.get('cms_lang')
  langCodes: ComputedRef<string[]>;
  isEmpty: ComputedRef<boolean>;                // 字典无数据 → true，供页面展示兜底提示
  fallbackOf(siteLangs?: string[]): string[];   // 字典空时按 site.langs → ['zh-cn'] 兜底
}
```

- 内部：`const dict = useDict()`；`dict.get('cms_lang')` 返回 `ComputedRef<DictInfo[]>`（`dict/dict.ts` 已按 `orderNum` 排序、`refresh` 时 `label=name`、`value` 空则取 id）。映射 `{ label: d.label ?? d.name, value: String(d.value ?? d.id) }`。
- **兜底**：`langOptions` 为空（字典未配/全部停用）时返回 `[]` 并 `isEmpty=true`，页面用 `el-alert` 提示「语言字典未配置，请到系统管理→字典管理维护 cms_lang」，并在「无站点 langs」时回退 `['zh-cn']` 保证首屏可用（AC-4）。
- 三处消费方：`article.vue`、`channel.vue`、`site.vue` 把本地 `const langOptions = [...]` 删除，改为 `const { langOptions, isEmpty } = useCmsLang()`。
  - `channel.vue`：模板 `v-for="l in langOptions"` 不变（`l.label/l.value` 同名）。
  - `site.vue`：`defaultLang` 的 cl-select `options: langOptions`、`langs` 的 multiple `options: langOptions` 改传 `langOptions`（**注意** cl-select/upsert 会对 `getValue` unwrap ref，传 computed 安全；但 `cl-table` 列的 `dict` 走 `cloneDeep`，**不能**传 computed，须 `.value` 且在 `langOptions` 变化时重设——本需求 site 列表语言列若用到 `dict`，改为 `dict: langOptions.value.map(...)` 并在 `onLoad` 后赋值，避免空数组定格）。
  - `article.vue`：`langOptions` 供多语言 tab 与 `resetLangs/save` 遍历；字典加载前若 `isEmpty`，`resetLangs` 至少保证 `zh-cn` 一条，避免保存空 langs。
- **AC-2 判定**：`git grep -n "langOptions = \["` 在 cms 模块应为 0 命中；`git grep -n "简体中文"` 在 cms 模块应为 0 命中（语言文案只在 db.json 种子）。

### 4.2 新增：字段定义数组编辑器（req②核心）

`cool-admin-vue/src/modules/cms/components/field-editor.vue`（组件名 `cms-field-editor`）

- Props：`modelValue: any`（兼容数组或历史 JSON 字符串）、`disabled?: boolean`。
- Emits：`update:modelValue(rows: any[])`。
- 结构：`el-table` 或 `div` 行列表，每行：`key`（el-input）、`label`（el-input）、`type`（el-select，`options=CMS_FIELD_TYPE_OPTIONS`，未知值追加 option）、`必填`（el-switch）、`选项`（仅 select/radio/checkbox 显示，el-input 逗号分隔 → 提交时转 `string[]`）、`操作`（删除，至少保留 0 行）；底部「+ 新增字段」。
- 双向转换：`watch(modelValue)` 归一化——字符串先 `JSON.parse`（失败→`[]` 且置 `parseError`），数组逐项补默认 `type='text'`、`options` 归一为数组；行变化 `emit('update:modelValue', rows)`。
- 校验（暴露给父级或内部计算 `invalid`）：`key/label` 非空、`key` 唯一、`type` 合法；非法行标红，父级 `onSubmit` 时 `if (invalid) { ElMessage.error(...); return; }` 不调 `next`（不提交）。
- **接入方式（关键）**：`model.vue` 用 `useUpsert` 的 `items[].component = { name: 'cms-field-editor', vm: fieldEditor }`，`prop: 'fields'`。`@cool-vue/crud` 的 `parseNode` 对 `vm` 会 `vue.component(name, {...vm})` 全局注册并 `h(组件, { modelValue: scope['fields'], 'onUpdate:modelValue': ... })` 渲染，从而 `form.fields` 实时为数组、提交即数组（AC-5）。
  - 兼容：若 `model.vue` 仍走 `onSubmit(data,{next})`，改为 `onSubmit` 仅做兜底（`fields` 仍为字符串则 parse 并对失败**报错阻断**——修正静默吞空，AC-6 前端侧），正常路径 `fields` 已是数组直接 `next(data)`。
  - 兜底不改后端：后端 `validateFields` 仍会二次校验并抛错，前端错误提示与后端错误提示都要可见（AC-6）。
- 老模型回显（AC-7）：`openEdit` 拿到 `row.fields` 数组 → 组件 `watch` 归一化后渲染为行，保存不丢字段。

### 4.3 正文编辑器（req③核心）

- `article.vue` 正文区的 `el-input type=textarea class="ae-content"` 替换为：

```vue
<div class="ae-field">
  <div class="ae-label"><span>正文</span><span class="ae-hint">支持富文本 / HTML</span></div>
  <cl-editor-tinymce v-model="langs[l.value].content" :height="460" class="ae-content-editor" />
</div>
```

- 组件由 `editor-tinymce` 插件按 `name: 'cl-editor-tinymce'` 全局注册（`src/cool/bootstrap/module.ts`），无需 import；插件已 `enable:true`。
- 多语言 tab：给 `el-tab-pane` 加 `lazy`，仅当前语言初始化 TinyMCE；切换 tab 时各 pane 的 editor 已挂载的内容随 `langs[lang].content` 保持（AC-9「切 tab 不丢」）。**不要**在 tab 切换时调 `tinymce.remove()`。
- 清理旧样式：把 `:deep(.ae-content .el-textarea__inner)` 相关规则改为作用于 `.ae-content-editor`（高度、圆角），否则新编辑器样式错位（AC-10 视觉）。
- 空判定：`save()` 中把 `if (!item.title && !item.content) continue;` 改为 `if (!item.title && isEmptyHtml(item.content)) continue;`，`isEmptyHtml` 实现：`!html || String(html).replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;|\s/g,'').length === 0`。
- `seo`、`summary`、`slug` 控件不变。
- 抽屉版兼容（若整页改版被回退）：同一处正文控件语义替换即可，样式锚点由 `.ae-content` 改为对应 textarea 容器。

### 4.4 常量与类型

`cool-admin-vue/src/modules/cms/constants.ts`：

```ts
export const CMS_FIELD_TYPE_OPTIONS = [
  { label: '单行文本', value: 'text' }, { label: '多行文本', value: 'textarea' },
  { label: '富文本', value: 'richtext' }, { label: '数字', value: 'number' },
  { label: '下拉选择', value: 'select' }, { label: '单选', value: 'radio' },
  { label: '多选', value: 'checkbox' }, { label: '日期', value: 'date' },
  { label: '图片', value: 'image' }, { label: '文件', value: 'file' },
  { label: '开关', value: 'switch' }
] as const;
export type CmsFieldType = (typeof CMS_FIELD_TYPE_OPTIONS)[number]['value'];
```

---

## 5. 状态管理

- **语言**：不新增 store。`useDict()` 是全站字典缓存（`src/modules/dict/store/dict.ts`），登录后 `dict/config.ts onLoad` 已 `refresh()`；`useCmsLang` 只做订阅与映射（computed），字典刷新后三处自动重渲染（AC-3）。
- **字段编辑器**：局部组件状态，通过 `v-model` 与 `form.fields` 同步；无全局状态。
- **文章正文**：`langs` 为 `reactive({ [lang]: { title, summary, slug, content, seo } })`，`activeLang` 为当前 tab；tinymce 通过 `v-model` 写回 `langs[lang].content`，**不引入新的编辑态**，避免与 `save()` 序列化冲突。
- **站点上下文**：沿用 `use-cms-site.ts`（`currentId` / `sites` / `onSiteChange`），语言选项与之解耦。

---

## 6. 关键实现点与边界

### 6.1 字典空值兜底（AC-4）
- 场景：字典被清空/全部停用、或首次启动未导入种子。
- 行为：`useCmsLang.isEmpty=true` → `el-alert` 可读提示；三处语言控件不渲染空数组（避免 el-select 空白卡死）；`article.vue` 保存时 `resetLangs` 保证至少 `zh-cn` 一条、`site.vue` 若站点 `langs` 为空则 `fallbackOf` 回 `['zh-cn']`。
- 边界：字典值可能是数字 id（若运营填了数字），`String(d.value ?? d.id)` 统一转字符串，避免 `langs[1]` 键型混乱。

### 6.2 字段数组的「静默吞错」修复（AC-6）
- 现状：`JSON.parse` 抛错 → `fields=[]`，用户以为保存成功实则清空。
- 修复：前端编辑器行级校验 + `onSubmit` 阻断；后端 `validateFields` 抛 `CoolCommException`，前端请求层默认 `ElMessage` 展示错误文案（不再 catch 掉）。
- 边界：`fields` 为空数组合法（无自定义字段）；`options` 只对 select/radio/checkbox 生效，其它类型不提交 options（后端不校验 options，但保持数据干净）。

### 6.3 正文 HTML 与空判定（AC-9）
- 存 HTML（`contentFormat='HTML'`），回显原样注入 `cl-editor-tinymce` 的 `modelValue`。
- 空判定统一用 `isEmptyHtml`；禁把 `'<p><br></p>'` 当有内容，避免出现「空文章因一个空段落被发布」。
- 切 tab：`lazy` + 不销毁实例；`save` 前遍历 `langOptions` 取各语言 content，天然覆盖已编辑但未聚焦的语言。

### 6.4 不破坏既有能力（AC-12）
- 语言只换「选项来源」，`save` 的 `langs` 结构、`contentFormat`、发布/审核/分发/版本链路全不动。
- 不改后端 Controller 的 `@CoolController` api 列表，不改实体字段。
- 对外 API（`service/open.ts`）零改动。

### 6.5 交付卫生（AC-13/AC-14/AC-15）
- `.gitignore`：核对已跟踪的构建产物（`build/cool/eps.d.ts`、`packages/vite-plugin/dist`、`*.tsbuildinfo`、`.lock/`）是否应继续跟踪；`eps.d.ts` 反复 dirty 的，按团队约定要么提交稳定版本、要么按路径忽略（不得因本次改造引入新的 dirty）。
- 工作区：不以本次需求名义提交 `design/article-editor/*` 设计稿（除非 §1 确认归属后另行说明）。
- 日志：`logs/teamflow/<runId>/` 只留必须存活的产物，不 dump 命令输出。

---

## 7. 任务拆分（按文件边界，可并行）

> 无 pipeline 预派任务清单，以下为建议拆分。文件集不相交即可并行；`reads` 标注序列化依赖。

### T1 · 语言字典种子（后端）
- files：`/cool-admin-midway/src/modules/dict/db.json`
- reads：`/cool-admin-midway/src/modules/dict/entity/type.ts`、`/cool-admin-midway/src/modules/dict/entity/info.ts`、`/cool-admin-midway/src/modules/base/db.json`
- spec：按 §2.1 追加 `cms_lang` 类型与 zh-cn/en/ja 三条（显式 id），保证首启导入后 `/admin/dict/info/list` 非空；不改任何 service/controller。

### T2 · 语言前端接线（三个视图 + hook）
- files：`/cool-admin-vue/src/modules/cms/hooks/use-cms-lang.ts`、`/cool-admin-vue/src/modules/cms/views/article.vue`、`/cool-admin-vue/src/modules/cms/views/channel.vue`、`/cool-admin-vue/src/modules/cms/views/site.vue`
- reads：`/cool-admin-vue/src/modules/dict/index.ts`、`/cool-admin-vue/src/modules/dict/store/dict.ts`
- spec：实现 `useCmsLang`；三处删硬编码 langOptions 改读字典；空字典 alert 兜底；`site.vue` 的 cl-table dict 不得传 computed。
- 注意：T2 与 T3 都改 `article.vue` → **不可并行**，或合并为一个任务；若拆则 T3 依赖 T2（T3 reads T2 产出的 article.vue）。

### T3 · 正文换 tinymce（article.vue）
- files：`/cool-admin-vue/src/modules/cms/views/article.vue`
- reads：`/cool-admin-vue/src/plugins/editor-tinymce/config.ts`、`/cool-admin-vue/src/plugins/editor-tinymce/components/tinymce.vue`、`/cool-admin-midway/src/util/xss.ts`
- spec：按 §4.3 替换正文控件、tab 加 lazy、样式迁移、`isEmptyHtml` 空判定；保留整页改版布局与其余字段。
- **前置**：先与 T2 在同一文件上顺序执行（T3 reads article.vue 的 T2 结果）。

### T4 · 字段数组编辑器（model.vue + 组件 + 常量）
- files：`/cool-admin-vue/src/modules/cms/components/field-editor.vue`、`/cool-admin-vue/src/modules/cms/constants.ts`、`/cool-admin-vue/src/modules/cms/views/model.vue`
- reads：`/cool-admin-midway/src/modules/cms/service/model.ts`（CMS_FIELD_TYPES 镜像来源）
- spec：按 §4.2 实现组件与接入；修正 onSubmit 静默吞错；老模型回显不丢字段；仍提交 `fields:any[]`。

### T5 · 门禁与卫生（收尾）
- files：`.gitignore`（如需）
- reads：无（仅运行命令）
- spec：跑 §8 全部门禁，修复失败；核对工作区洁净、不新增 dirty 构建产物；如实记录 device/环境受限项。

### git 约束（来自 PRD §9，必须落实到任务执行）
- 全程在 `feat/integration-verify` 上实施，**不合并 main、不 push**。
- 提交前确认 `design/article-editor/*` 归属（本需求 ≠ 设计稿提交）；如不属本需求，提交时排除。
- 每个任务提交信息统一 `feat(cms): r11 ...`，仅提交本任务 files 集。

---

## 8. 测试与门禁策略

### 8.1 编译/静态门禁（AC-11）
```bash
cd cool-admin-vue && pnpm type-check
cd cool-admin-vue && pnpm lint
cd cool-admin-vue && pnpm build
cd cool-admin-midway && npm run lint
cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json
```

### 8.2 功能验证脚本/步骤
```bash
# dict 数据（启动后端后）
curl -s http://127.0.0.1:8001/admin/dict/info/list -H 'Authorization: Bearer <token>'   # 应含 cms_lang 三项
# 硬编码清理（应 0 命中）
git grep -n "langOptions = \[" -- cool-admin-vue/src/modules/cms
git grep -n "简体中文" -- cool-admin-vue/src/modules/cms
# 编辑器与空判定
git grep -n "cl-editor-tinymce" -- cool-admin-vue/src/modules/cms/views/article.vue
# 字段数组
git grep -n "fields: any\[\]\|fields 必须是数组" -- cool-admin-midway/src/modules/cms/service/model.ts
```

### 8.3 用例矩阵（手动/自动化）
| AC | 场景 | 期望 |
|---|---|---|
| AC-1 | 字典管理新增/查看 `cms_lang` | 有 zh-cn/en/ja，dict.info 非空 |
| AC-2 | 三处语言下拉 | 数据来自字典，无写死数组 |
| AC-3 | 停用 `ja` 后刷新字典 | 三处下拉不再出现 ja，无需改码/重启 |
| AC-4 | 清空 `cms_lang` | 有可读提示，页面不卡死，保存回退 zh-cn |
| AC-5 | model 新增字段行 | 可增删，提交 `fields:any[]` |
| AC-6 | 字段 key 重复/缺 label | 前后端均显式报错，不静默清空 |
| AC-7 | 打开老模型 | 旧 fields 显示为行，保存不丢 |
| AC-8 | 文章正文 | 使用 cl-editor-tinymce |
| AC-9 | 编辑正文/切 tab/回显 | 内容不丢，空正文判空正确 |
| AC-10 | 打开文章页 | 无 tinymce 报错白屏，资源 200 |
| AC-11 | 门禁 | 全部通过 |
| AC-12 | 发布/审核/多语言/栏目/站点/对外 API | 行为与改造前一致 |
| AC-13 | 工作区 | 无遗留 dirty（除已确认设计稿） |

### 8.4 回归红线（AC-12）
- 重点回归：文章 保存/发布/驳回/定时/分发/版本、频道树、站点多语言、`/api/open/*` 对外文章接口返回。
- 受限项（无 MySQL/运行环境时）如实标注「未执行」，不伪造通过。

---

## 9. 风险与待澄清

| # | 风险 | 对策 |
|---|---|---|
| R1 | 字典种子只在首启导入，测试环境已存在 `.lock` | 明确「删 `.lock/db/dict.db.lock` 后重启」步骤，验证脚本前先执行 |
| R2 | `cl-table` 的 `dict` 传 computed 会导致列空 | site.vue 语言列传 `.value`，或改用 `formatter` |
| R3 | tinymce 多实例/多语言初始化开销 | `el-tab-pane lazy`，仅激活语言 init；不在切换时 `remove` |
| R4 | 整页 article.vue 改版来源未确认（PRD §9） | 开工前确认归属；不属本需求先 `stash` 隔离 |
| R5 | 前端 CMS_FIELD_TYPES 镜像与后端漂移 | 常量注释标明同步源；后端校验为唯一权威，漂移只影响下拉展示 |
| R6 | eps.d.ts / vite-plugin dist 反复 dirty | 按团队约定提交或忽略，避免引入新 dirty |

待澄清（PRD §10 已列 8 项，含推荐默认）：
1. cms_lang 的 value 是否用 `zh-cn/en/ja`（推荐）；2. 停用语言的文章处理（推荐：仍可读、不可新增）；3. 字段 `required` 是否本需求做（推荐：本需求只做结构，不做必填校验）；4. select 选项存储形态（推荐 `string[]`）；5. tinymce 工具栏是否用默认（推荐默认）；6. 正文高度（推荐 460px）；7. 是否保留 Markdown 提示（推荐改为富文本提示）；8. 设计稿 `design/article-editor/*` 是否入库（推荐不入本需求提交）。

---

## 10. 关键文件清单

| 文件 | 动作 |
|---|---|
| `cool-admin-midway/src/modules/dict/db.json` | 追加 cms_lang 种子 |
| `cool-admin-vue/src/modules/cms/hooks/use-cms-lang.ts` | 新增 |
| `cool-admin-vue/src/modules/cms/constants.ts` | 新增 |
| `cool-admin-vue/src/modules/cms/components/field-editor.vue` | 新增 |
| `cool-admin-vue/src/modules/cms/views/article.vue` | 改（语言来源 + 正文 tinymce） |
| `cool-admin-vue/src/modules/cms/views/channel.vue` | 改（语言来源） |
| `cool-admin-vue/src/modules/cms/views/model.vue` | 改（字段数组编辑器接入 + 修静默吞错） |
| `cool-admin-vue/src/modules/cms/views/site.vue` | 改（语言来源） |
| `cool-admin-midway/src/modules/cms/service/model.ts` | 只读（CMS_FIELD_TYPES 镜像源） |
| `cool-admin-midway/src/util/xss.ts` | 只读（确认 sanitize 白名单） |
| `.gitignore` | 视情况 |

---

## 11. 验证脚本索引（供 QA/验收继承）

- `cd cool-admin-vue && pnpm type-check`
- `cd cool-admin-vue && pnpm lint`
- `cd cool-admin-vue && pnpm build`
- `cd cool-admin-midway && npm run lint`
- `cd cool-admin-midway && npx tsc --noEmit -p tsconfig.json`
- `git grep -n "langOptions = \[" -- cool-admin-vue/src/modules/cms`（期望 0）
- `git grep -n "简体中文" -- cool-admin-vue/src/modules/cms`（期望 0）
- `git grep -n "cl-editor-tinymce" -- cool-admin-vue/src/modules/cms/views/article.vue`（期望 ≥1）
- `curl -s http://127.0.0.1:8001/admin/dict/info/list -H 'Authorization: Bearer <token>'`（含 cms_lang 三项）
- `git status --porcelain=v1`（工作区洁净或仅已确认项）
