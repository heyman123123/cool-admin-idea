# DESIGN · AI/支付/CMS 多模块修复与配置化（交互与视觉）

> 定位：本需求是在既有 `cool-admin-vue`（Vue3 + Element Plus 2.10 + Tailwind + @cool-vue/crud）后台上的**增量修复**，不新造设计语言。所有色/字/间距/圆角复用项目既有 `--el-*` 语义 token（圆角 base **5px**、message box **12px**、message **6px**，内容卡片 8px），与 `20261207-r5`/`r7` 的 DESIGN 保持同一套后台观感。
> 标注约定：**【新增】**＝本次新做的界面/控件；**【改】**＝在既有页面上改动；**【删】**＝移除且不新增替代表面。
> 本模块无 C 端前台、无自绘画布/游戏表面；均为桌面后台（目标视口 ≥1280，须在 1024 宽不溢出）。

---

## 0. 视觉质量意图（LAF · 必须最先读，下游照此实现）

**一句话：** 一组「配置台式的修复」——改动集中在表单与表格内部，观感要与现有后台完全同质；用户不应感到「换了一套 UI」。所有新增控件都读起来像原生 Element Plus，而不是外挂插件。

### 0.1 表面处理（Surface）
| 元素 | 规格 |
|---|---|
| 内容卡片 / 面板 | 背景 `var(--el-bg-color)`；`1px solid var(--el-border-color-lighter)`；圆角 **8px**；平铺**不加阴影**；内边距 16px |
| 弹窗 `el-dialog`（渠道、分账规则） | 圆角 **12px**；`box-shadow var(--el-box-shadow-light)`；`padding 20px`；**宽度用 `min(<设计宽>, 94vw)` 自适应**，不用纯固定 px（见 §0.6） |
| 表格 `el-table` | `size="small"`；表头底色 `--el-fill-color-light`，表头 13px/500；行高固定 **44px**（分账明细）/ 48px（列表页）；行线 `--el-border-color-lighter` |
| 主按钮 | 高 32px；圆角 **5px**；`background var(--el-color-primary)`（随主题，默认 #4165d7）；文字白 |
| 次/危险按钮 | 一律 `plain`；危险 `type="danger"`；行内操作用 `el-button link` |
| 状态标签 `el-tag` | `effect="plain" size="small"`；圆角 4px；**必须带文字**（不只靠颜色） |
| 【新增】「拉取模型」结果面板 | 内嵌在渠道弹窗内的一块**浅底分组区**：`background var(--el-fill-color-lighter)`、圆角 8px、内边距 12px、`1px dashed var(--el-border-color)`；与上方字段形成「字段区 → 模型区」的层次分隔 |
| 【新增】拖拽手柄 | 路由列表首列 24px 宽、居中、`cursor: grab`；`color var(--el-text-color-placeholder)`，hover 变 `--el-text-color-regular`；不画图标底板 |
| 分隔/提示 | 辅助说明用 `--el-text-color-secondary` 12px；警示用 `el-alert`，**不用彩色大色块** |
| 不使用 | 无渐变、无 glow/发光、无霓虹、无大圆角（>12px）、无重投影 |

### 0.2 状态反馈（State feedback · 每个可点元素都要有）
- **hover**：表格行 `background var(--el-fill-color-light)`，`transition background-color .15s ease`；行内 link 按钮 hover 变 `--el-color-primary`；拖拽手柄 hover 变常规文字色。
- **active / pressed**：主按钮 `filter: brightness(.92)`；拖拽中行 `background var(--el-color-primary-light-9)` + `opacity .6`。
- **focus-visible**：所有可聚焦元素 `outline: 2px solid var(--el-color-primary); outline-offset: 2px`；**禁止 `outline:none` 无替代**（新增的模型清单勾选、排序手柄、SEO 行删除键都必须键盘可见焦点）。
- **disabled**：`opacity .5; cursor: not-allowed`，不触发点击。例：未填 API Key 时「拉取模型」按钮 disabled（tooltip「请先填写 API Key」）。
- **提交类 loading**：「拉取模型」「保存」按钮内联 `:loading`，禁用重复提交。
- **结果 flash**：拉取成功 → 模型面板一次性闪示 `--el-color-success-light-9` 背景 600ms 渐隐；路由排序保存成功 → 该表体一次性 `--el-color-success-light-8` 600ms 渐隐。

### 0.3 动效与空/加载/错误态
- 动效只 2 类：`.15s ease` 的 hover 过渡、Element 默认弹窗/抽屉进出。**不做滚动进场、不做弹跳**。
- 加载：拉取模型时面板内 `v-loading`（不整页白屏）；保存/排序用按钮 loading。
- **空态**：① 未拉取 → 面板内 `el-empty`（`description="尚未拉取，请填写 Key 后点击「拉取模型」"`，不放按钮）；② 拉取成功但上游无模型 → `el-empty description="该 Key 下没有可用模型"`；③ SEO 无内容 → 已预置默认键行（不显示空态）；④ 路由列表为空 → `el-empty description="暂无路由，保存渠道后自动生成"`。
- **错误态**：拉取失败 **绝不静默**，面板顶部 `el-alert type="error" :closable="false"` 显示「拉取失败：<后端 message>」+「重试」按钮；401/403 额外提示「Key 无效或无权限」。
- 全局兜底：动态导入失败时页面显示 `el-result icon="error"` + 「重新加载」按钮，而不是把 Vue 报错栈直接暴露（见 §2.3）。

### 0.4 排版层级（Typography roles）
- 字体栈沿用 Element Plus 默认（`"Helvetica Neue", Helvetica, "PingFang SC", "Microsoft YaHei", Arial, sans-serif`）。
- 层级：页面标题 18px/600、区块小标题 14–15px/600、正文/表单/表格 13–14px/400、辅助说明 12px（`--el-text-color-secondary`）。
- **数字**：权重、优先级、顺序号、比例合计、百分比一律 `font-variant-numeric: tabular-nums`，数值列右对齐（顺序号列居中）。模型名、Key 前缀用等宽字体 `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` 13px。
- 字重不超过 700，不用斜体；中英混排半角数字、全角中文标点。

### 0.5 本产品反模式（anti-patterns · 明确禁止）
1. ❌ 把「拉取模型」做成用户仍需手抄模型名的假控件——必须是可勾选列表，勾选即选。
2. ❌ 拉取失败静默、只转个圈就没了——必须 `el-alert` 给出可读原因 + 重试。
3. ❌ 新增/删除页面后菜单项残留或点进去 404/白屏（厂商、模型、站点用户三个入口必须彻底消失）。
4. ❌ 分账明细表格靠固定 px 列宽硬撑，换分辨率又横向溢出、把「比例合计/差额」挤出右侧（必须弹性列宽 + 自适应弹窗）。
5. ❌ SEO「结构化」后仍暴露 JSON 文本/花括号让用户理解字段（严禁再出现 `type="textarea"` 塞 JSON）。
6. ❌ 只用颜色表达模型类型/状态（`el-tag` 必带文字）。
7. ❌ 拖拽排序无视觉反馈、刷新后顺序丢失（顺序必须落库并在刷新/重启后保持）。
8. ❌ 新增控件与 Element 默认按钮/输入框圆角、高度不一致（必须 5px/32px，融入原生）。

### 0.6 几何自洽（数字写死，避免自相矛盾）
- **分账明细弹窗**：`width="min(960px, 94vw)"`，`el-dialog` 内边距左右各 20px ⇒ 内容宽 = **920px**（960 时）。「分账明细」表单项改为 **label 置顶**（`label-position="top"` 或独立于 `label-width:90px` 的行），使表格拿到整幅 **920px**（不再被 90px label 吃掉）。
  - 列宽预算（px）：收款方ID **120** ＋ 收款方名称 `min-width 200`（弹性增长）＋ 方式 **96** ＋ 值 **160** ＋ 优先级 **86** ＋ 操作 **64** = 固定合计 526，最小合计 726 ≤ 920；剩余 194 自动给「收款方名称」列。
  - 降级校验：视口 1024 时 94vw≈962→封顶 960→内容 920，仍 ≥726；视口 800 时内容≈712 < 726 ⇒ 此时 **footer 合计区 `flex-wrap: wrap` 换行到表格下方**，保证「比例合计 / 差额」永不被挤出（写死规则，不允许再靠宽度碰运气）。
- **渠道弹窗**：`width="min(880px, 94vw)"`，内容宽 840px；模型清单表格列：勾选 **48** ＋ 模型名 `min-width 240` ＋ 类型 select **200** ＋ 状态 **110** = 558 ≤ 840，模型名弹性吸收余量。
- **SEO 行编辑器**：每行 = 键名 select **180** ＋ 值 `flex:1 min-width 220` ＋ 删除 **40** ⇒ 单行最小 440px，在文章主编辑列（≥560px 可用）内不换行；窄容器下值列 `text-overflow: ellipsis` + tooltip。
- **路由排序列**：顺序号列宽 **88**，居中，`tabular-nums`；手柄列 **24**。
- **焦点环**：`outline-offset: 2px`，不与相邻 1px 边框重叠（表格单元格内按 0px 内缩用 `inset` 方案）。

---

## 1. 页面 / 模块清单与信息架构（IA）

| 状态 | 页面 | 路由/文件 | 说明 |
|---|---|---|---|
| 【改】 | AI 渠道管理 | `/ai/channel` · `ai/views/channel.vue` | 去「所属厂商」列与表单项；新增「拉取模型 + 逐行选模型/类型」面板 |
| 【改】 | AI 路由策略 | `/ai/route` · `ai/views/route.vue` | 去「新增」按钮，改自动生成；新增拖拽排序 + 顺序号列 |
| 【改】 | AI 概览大盘 | `/ai/dashboard` · `ai/views/dashboard.vue` | 视觉不变，仅修动态导入 + 加错误兜底表面 |
| 【删】 | AI 厂商管理 | `/ai/provider` · `views/provider.vue` + `config.ts` 路由 + `menu.json` | 页面/路由/菜单三处删除 |
| 【删】 | AI 模型管理 | `/ai/model` · `views/model.vue` + `config.ts` 路由 + `menu.json` | 页面/路由/菜单三处删除（模型目录改由拉取写入） |
| 【改】 | 支付中台菜单 | `pay/menu.json` | 扁平 13 项 → 6 个分类目录（type 0）+ 子菜单（type 1） |
| 【改】 | 分账规则弹窗 | `pay/views/split-rule/index.vue` + `components/split-rule-editor.vue` | 弹窗自适应 + 明细表弹性列宽 + 合计永不挤出 |
| 【改】 | CMS 文章 SEO | `cms/views/article.vue`（`搜索优化 SEO` 区块） | JSON textarea → 结构化行编辑器 |
| 【删】 | CMS 站点用户 | `/cms/site-user` · `views/site-user.vue` + `config.ts` + `menu.json` | 页面/路由/菜单删除；授权接口按技术方案停用 |

### 1.1 支付中台菜单分组（AC-8/AC-9）
```
支付中台（一级目录 /pay，type:0）
├─ 概览（目录）
│    └─ 支付概览        pay/dashboard      perms pay:dashboard:page
├─ 交易（目录）
│    ├─ 订单管理        pay/order          pay:order:page
│    └─ 提现审核        pay/withdraw       pay:withdraw:page
├─ 资金与账户（目录）
│    ├─ 渠道管理        pay/channel        pay:channel:page
│    ├─ 币种管理        pay/currency       pay:currency:page
│    └─ 账户管理        pay/account        pay:account:page
├─ 分账结算（目录）
│    ├─ 分账规则        pay/split-rule     pay:split:page
│    └─ 结算单          pay/settlement     pay:settlement:page
├─ 对账（目录）
│    ├─ 对账批次        pay/recon          pay:recon:page
│    └─ 差错池          pay:recon-diff     pay:reconDiff:page
└─ 风控与安全（目录）
     ├─ 风控管理        pay/risk           pay:risk:page
     ├─ 审计日志        pay/audit          pay:audit:page
     └─ API 管理        pay/api-key        pay:apiKey:page
```
- 6 个分类目录均需 **icon 非空**（沿用项目图标库，如 `ant-design:wallet-outlined`/`transaction-outlined`/`bank-outlined`/`split-cells-outlined`/`reconciliation-outlined`/`safety-certificate-outlined`），避免 r10 的「菜单 icon 空」回归。
- 13 个功能页 `perms` 原值不变；分类目录 `type:0` 不设 perms（目录仅承载分组）。
- 前端 `modules/pay` 的 `views/` 与 `config.ts` 路由**按同一分类顺序组织**（不影响 URL，仅代码归类），便于维护与菜单一致。

---

## 2. 关键页面线框描述（布局 / 组件 / 状态）

### 2.1【改】AI 渠道管理（`channel.vue`）
**列表页**：`cl-crud` 四段式不变。**列调整**：删除「所属厂商」(providerId) 列；「支持模型」列改为展示已选模型 `el-tag`（继续 `parseJson`），空值显示「全部」。
**弹窗（`useUpsert`，`width: min(880px,94vw)`）字段顺序**：
```
所属厂商            ← 【删】整项移除（providerId 输入、providerOptions 请求一并去掉）
渠道名称 *          el-input（maxlength 100）
接入地址 *          el-input（placeholder 如 https://api.deepseek.com）
API Key            el-input type=password showPassword（编辑留空=不修改）
┌ 模型配置（【新增】浅底虚线分组区） ────────────────────────────┐
│ 操作行： [拉取模型] 按钮(loading)   提示「填好地址与 Key 后拉取」 已选 N 个 │
│ 结果区（三态）：                                               │
│   · 空：el-empty「尚未拉取…」                                  │
│   · 加载：v-loading                                           │
│   · 失败：el-alert error「拉取失败：xxx」+ [重试]              │
│   · 成功：el-table（勾选48 / 模型名 min240 / 类型200 / 状态110） │
│        每行：checkbox + 模型名(等宽) + 类型=cl-select(capabilityOptions) │
│        工具栏： [全选] [清空]   右上「已选 3/42」              │
└──────────────────────────────────────────────────────────────┘
权重 / 优先级 / 超时 / 状态 / 扩展配置  ← 原样保留
```
- **模型与类型选择**：类型下拉复用 `ai/index.ts#capabilityOptions`（chat/embedding/vision/image/asr/tts）；未勾选行的类型下拉 disabled。
- **数据回显**：编辑渠道时，已存模型（`channel.models`）出现在清单中并默认勾选、类型回显（来自 `ai_model`/渠道模型映射，技术方案定）。
- **保存校验**：至少勾选 1 个模型才允许保存（或明确「全部模型」开关，二选一由技术确认）；保存后触发行级自动建路由（§2.2）。
- **不做**：不新增独立「模型目录」页面（模型由本面板与 `ai_model` 幂等写入承载）。

### 2.2【改】AI 路由策略（`route.vue`）
**列表页**：`cl-crud` 但**去掉「新增」按钮**（`cl-add-btn` 移除）与「多选删除」保留与否由技术定；改为「自动生成」提示条：顶部 `el-alert type="info" :closable="false"`「路由随渠道模型自动生成，可拖拽调整顺序」。
- **列调整**：新增首列「拖拽手柄」(24) + 「顺序」列（88，居中，`tabular-nums`）；其余列不变。
```
[刷新]   ⓘ 路由随渠道模型自动生成，可拖拽调整顺序            [搜索模型名称]
┌──┬────┬──────────────┬────────┬──────┬────────┬──────┬───────┬──────┬────────┐
│⠿ │顺序│ 模型名称     │选路策略│重试  │失败兜底│超时  │渠道池 │状态  │操作    │
├──┼────┼──────────────┼────────┼──────┼────────┼──────┼───────┼──────┼────────┤
│⠿ │ 1  │ gpt-4o       │priority│  2   │  是    │60000 │ 2渠道 │启用  │编辑/预览│
│⠿ │ 2  │ deepseek-chat│weighted│  2   │  是    │60000 │ 1渠道 │启用  │编辑/预览│
└──┴────┴──────────────┴────────┴──────┴────────┴──────┴───────┴──────┴────────┘
```
- **排序交互**：优先**拖拽**（`sortablejs`/`el-table` 拖拽行，局部实现，不引重依赖）；菜单末尾「保存顺序」按钮（或松手即自动保存 + `ElMessage.success('顺序已保存')`）。保存时批量提交 `{id, orderNum}`。
- **持久化**：顺序写 `ai_route.orderNum`，按 `orderNum asc, id asc` 返回；刷新与后端重启后保持（AC-6）。
- **辅助**：也提供「上移/下移」键盘可达的兜底（拖拽不可用时的无障碍路径），放在行操作或手柄右键菜单。
- **编辑弹窗**：字段不变（模型名称/策略等），`modelName` 仍从 `ai_model` 目录取；「新增」入口若保留（应急手工补建）需注明「一般无需手工新增」。

### 2.3【改】AI 概览大盘（`dashboard.vue`）
- **视觉不改**：KPI 卡、图表沿用 `components/kpi-card.vue` 与现有 echarts 布局。
- **仅加表面兜底**（防 AC-7 白屏暴露原始报错）：
  - 页面级异步 chunk 加载失败 → 显示 `el-result icon="error"`「页面加载失败，请重新加载」+ 主按钮「重新加载」（`location.reload()`）。
  - 图表数据接口失败 → 图表区 `el-empty description="暂无数据"` 或 `el-alert error` + 重试，不整页崩。
- 根因与修复（清 `node_modules/.vite` + `vite.config` `optimizeDeps.include:['echarts','vue-echarts']`）属技术阶段，本设计只负责「失败可见、可重试、不白屏」。

### 2.4【改】支付分账规则弹窗（`split-rule/index.vue` + `split-rule-editor.vue`）
**弹窗**：`width="min(960px, 94vw)"`（替代固定 `860px`）；`el-form` 顶部两列字段（规则名称/适用层级）不变。
**「分账明细」表单项**：改为 **label 置顶**（`<el-form-item label="分账明细" label-position="top">` 或从 `label-width:90px` 表单中拆出），使表格占满内容宽 920px。
**明细表列宽（写死弹性预算）**：
```
┌──────────┬──────────────────┬────────┬────────────────────┬────────┬──────┐
│收款方ID  │ 收款方名称(min200)│ 方式   │ 值（比例bp/最小单位）│优先级  │ 操作 │
│  120     │     弹性          │  96    │        160         │  86    │  64  │
└──────────┴──────────────────┴────────┴────────────────────┴────────┴──────┘
[新增收款方]                          比例合计：60.00%   差额 40.00%
```
- **合计区（footer）**：`display:flex; justify-content:space-between; flex-wrap:wrap; gap:12px`；右侧 `比例合计 / 差额·已平衡` 用 13px `tabular-nums`；`已平衡` 绿（`--el-color-success`）、`差额` 红（`--el-color-danger`）、含固定额时灰提示文案保留。
- **杜绝溢出**：任意视口下表格 `el-table` 自身可纵向滚动，但**不出现横向滚动条**；footer 在窄屏换行到表格下方（§0.6）。AC-10 验收：1280 与 1024 两种宽度下「比例合计/差额」完整可见、无横向滚动。
- 说明：`值` 列单位随「方式」变化（比例=bp，固定额=最小单位），placeholder 已提示；不改业务语义。

### 2.5【改】CMS 文章 SEO（`article.vue` · 每个语言 tab 内）
**把 `type="textarea"` 的 JSON 输入换成结构化行编辑器**（`SEO` 区块，位于正文编辑器下方）：
```
搜索优化 SEO                                        [+ 添加自定义项]
┌ 预设项 ────────────────────────────────────────────────────┐
│ 标题 title        [ el-input 如「后台改版指南」              ] │
│ 描述 description  [ el-input textarea rows=2 / maxlength 160 ]│
│ 关键词 keywords   [ el-tag 标签数组 + 输入回车添加            ] │
│ 分享图 og:image   [ el-input 图片URL                         ] │
│ 规范链接 canonical[ el-input URL                             ] │
├ 自定义项 ────────────────────────────────────────────────────┤
│ key [select/自定义]  value [input]                       [×] │
└──────────────────────────────────────────────────────────────┘
```
- **键集合**：预设 `title` / `description` / `keywords` / `og:image` / `canonical`（均常显，可留空）；「添加自定义项」新增 `键名输入 + 值输入 + 删除` 行，键名重复时 `ElMessage.warning` 并阻止。
- **keywords**：`el-tag closable` 标签数组编辑（输入框回车/失焦追加）。
- **数据映射（与后端 `seo` JSON 双向一致，AC-12）**：
  - 载入：`seo` 对象 → 预设键填对应控件；`keywords` 若为字符串按逗号拆成数组、若为数组直接用；**未知键**全部落入「自定义项」行，保证不丢字段。
  - 保存：组装对象，空值不写该键；`keywords` 存为 **string[]**（与 `mergeSeo` 兼容，技术确认数组可被下游接受；若下游只认字符串则序列化为逗号串，由技术方案定，二者择一并在状态注明）。
  - `seo` 全空 → 存 `null`，重开回显为全空预设行（不报错）。
- **状态**：切语言 tab 不重建组件实例造成丢失（各语言 `langs[l].seo` 独立对象）；保存失败保留已填内容 + `ElMessage.error`。

### 2.6【删】CMS 站点用户
- 删除 `views/site-user.vue`、`config.ts` 的 `/cms/site-user` 路由、`cms/menu.json` 的「站点用户」节点及其 `cms:site_user:*` 权限节点；界面无需替代页。
- **不回归表面**：CMS 其余 4 页（站点/栏目/内容模型/文章）菜单与入口保持；非超管登录「站点」下拉仍有可见站点（数据权限兜底由技术方案按 PRD Q-CMS-1 保留 `cms_site_user` 解析）；若访问旧 URL 应 404 到后台首页而非白屏。

---

## 3. 交互与动效说明（汇总）
- 所有异步动作（拉取模型、保存渠道、保存顺序、保存文章）按钮 `loading` + 防重复；成功 `ElMessage.success`，失败 `ElMessage.error` 或区块 `el-alert`（不吞错）。
- 拖拽排序：拖动中行半透明 + 目标位插入线 `2px solid var(--el-color-primary)`；松手后自动保存并轻提示。
- 弹窗/抽屉进出用 Element 默认；语言 tab 切换直接切换（不做横向滑动，避免长表单抖动）。
- 键盘：Tab 顺序符合视觉顺序；拖拽有「上移/下移」键盘替代；Esc 关闭弹窗；危险操作（删除规则/删除行）用 `ElMessageBox` 二次确认且确认键不默认聚焦。

---

## 4. 视觉规范（复用既有 token，不新增变量）
| 类别 | 取值（全部复用项目/Element 既有） |
|---|---|
| 主色 | `var(--el-color-primary)`（随主题，默认 #4165d7） |
| 语义色 | success `#67c23a` / warning `#e6a23c` / danger `#f56c6c` / info `#909399`（Element 默认） |
| 文字 | primary `--el-text-color-primary`；regular `--el-text-color-regular`；次要/说明 `--el-text-color-secondary`；占位 `--el-text-color-placeholder` |
| 背景 | 页面 `--el-bg-color-page`(#f2f3f5)；卡片 `--el-bg-color`；浅底分组 `--el-fill-color-lighter`；表头 `--el-fill-color-light` |
| 边框 | `--el-border-color-lighter`(#e4e7ed)；虚线分组 `--el-border-color` 1px dashed |
| 圆角 | 按钮/输入 5px；卡片/分组 8px；弹窗 12px；tag 4px |
| 间距 | 4 的倍数：卡片内边距 16、组间距 12、表单行距 12、弹窗内边距 20 |
| 字号 | 页面标题 18/600、区块 14–15/600、正文 13–14/400、辅助 12/400 |
| 阴影 | 仅弹窗 `--el-box-shadow-light`；卡片不加阴影 |
| 字体栈 | Element Plus 默认 + 等宽 `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` |

---

## 5. 无障碍要点
- 所有可点元素有可见 `focus-visible`（§0.2），删除按钮/拖拽手柄/勾选框均可键盘到达。
- 颜色不作唯一信息载体：模型类型、状态、差额全部「文字 + 颜色」。
- 表单必填项有 `*` 与 `aria-required`；错误提示与字段用 `aria-describedby` 关联；`el-alert` 错误用 `role="alert"`。
- 表格勾选列有 `aria-label`（如「选择模型 gpt-4o」）；图片（og:image）输入提供预览 alt 文案。
- 对比度：正文 `--el-text-color-primary` 于白底 ≥ 7:1；辅助文字 `--el-text-color-secondary` ≥ 4.5:1；不使用 12px 以下的浅灰正文。

---

## 6. 设计侧验收对照（供实现自查）
- AC-1/2：渠道弹窗「拉取模型」三态齐全、失败有 `el-alert` + 重试、模型可逐行勾选并选类型、编辑回显。→ §2.1
- AC-3/4/13：厂商、模型、站点用户三个入口在页面/路由/菜单三处均消失，无残留 404。→ §1、§2.6
- AC-6：路由无「新增」入口、有拖拽手柄+顺序列、顺序持久化。→ §2.2
- AC-7：大盘失败态不白屏、可重试。→ §2.3
- AC-8/9：支付菜单 6 分组、13 页可达、icon 非空、重启后界面为分组结构。→ §1.1
- AC-10：1280/1024 两宽度下分账明细无横向溢出、合计完整可见。→ §2.4
- AC-11/12：SEO 无 JSON 文本、预设+自定义键值、keywords 标签、往返一致不丢字段。→ §2.5

## 7. 设计层假设（与技术/PRD 待澄清一致）
- 模型目录保留 `ai_model` 承载拉取结果（不新增模型页）；渠道「全选=全部模型」或「必须勾选」二选一由技术定，界面两态皆已预留。
- `seo.keywords` 存数组还是逗号串，取决于 `mergeSeo`/对外 API 兼容性，技术确认后按 §2.5 映射二选一。
- 路由排序拖拽依赖（`sortablejs` 或等价）属实现细节，若不便引入则退化为上移/下移 + 顺序号输入，交互语义不变。
