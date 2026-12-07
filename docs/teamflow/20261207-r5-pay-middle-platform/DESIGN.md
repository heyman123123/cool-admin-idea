# 支付中台模块 DESIGN · 后台管理台（cool-admin 8.x · Vue3 + Element Plus + Tailwind）

> 约束：本设计沿用 cool-admin 8.x / Element Plus 既有后台风格与组件规范（`cl-crud`、`el-table`、`el-drawer`、`el-tag`），不新造设计语言；所有色/字/间距优先复用 Element Plus CSS 变量与项目已配置变量（圆角 base=5px、message box=12px、message=6px）。本模块只做后台管理台，无 C 端前台、无自绘画布/游戏表面。

---

## 0. 视觉质量意图（LAF · 必须最先读，下游照此实现）

**一句话：** 一套「财务级」后台——信息密度高、边界克制、数字必须可对账。所有页面读起来像同一张精算表格的延伸，而不是一堆卡片拼贴。

### 0.1 表面处理（Surface）
- **页面底**：`--el-bg-color-page`（#f2f3f5）打底；内容区在 `el-card` 白底（`--el-bg-color`）上，**卡片圆角 8px**（比全局 5px 略柔，仅用于内容容器，按钮/输入框仍 5px）。
- **卡片**：`border:1px solid var(--el-border-color-lighter)`（#e4e7ed）+ `box-shadow:0 1px 2px rgba(0,0,0,.04)`；**禁止重投影**（不用 0 8px 24px 那种浮夸阴影）。
- **表格**：表头底色 `--el-fill-color-light`（#f5f7fa），表头文字 `--el-text-color-regular`、13px、字重 500；行分隔线 `--el-border-color-lighter`；**行高固定 48px**，保证长表格纵向节奏一致。
- **金额单元格**：右对齐，`font-variant-numeric: tabular-nums`（等宽数字），字体沿用 Element 字体栈；**正数默认文字色 `--el-text-color-primary`，负数（冲正/支出）用 `--el-color-danger`**，不靠符号颜色混用。
- **状态徽标**：用 `el-tag size="small" effect="light"`，**颜色映射见 §4.2**，徽标左侧带 6px 圆点 + 文本（颜色不是唯一信息载体）。
- **金额/阈值等关键数字**一律 `tabular-nums` + 千分位；币种以小号 `--el-text-color-secondary` 后缀（如 `1,234.50 USD`）。

### 0.2 状态反馈（State feedback · 每个可点元素都要有）
- **hover**：表格行 `background: --el-fill-color-light`，`transition: background-color .15s ease`；按钮/链接沿用 Element 默认 hover。
- **active/pressed**：按钮按下用 Element 默认（无自定义）；**行内操作图标**（审核/详情/导出）hover 变 `--el-color-primary`，`transition: color .15s ease`。
- **focus-visible**：所有可聚焦元素保留 `outline: 2px solid var(--el-color-primary)` + `outline-offset: 2px`，**禁止 `outline:none` 后不给替代焦点**（键盘可达是硬要求）。
- **disabled**：`opacity:.5` 且 `cursor:not-allowed`；**已审核/已完成**的提现或订单，操作按钮置 disabled 而非隐藏，并在 tooltip 写明原因。
- **危险操作**（驳回提现、冲正、删除规则）：二次确认用 `el-message-box`（12px 圆角，项目已配）；确认按钮 `type="danger"`，**不可默认聚焦**（防误触 Enter 直接执行）。

### 0.3 动效与空/加载/错误态
- **动效克制**：仅 2 类——`.15s ease` 的 hover 过渡、`el-drawer`/`el-dialog` 的 Element 默认进出（不自定义时长）。**不用滚动进场、不用弹跳**。
- **加载**：表格用 `v-loading` 骨架式遮罩；详情抽屉用区块级 `v-loading`（不整页白屏）。
- **空态**：每个列表/详情区块必须有空态——插画位用 `el-empty`（`description` 给具体原因，如「本月暂无结算单」），并给「去配置/刷新」主按钮；**禁止留白无提示**。
- **错误态**：接口失败用 `el-alert type="error"` 展示「发生了什么 + 重试按钮」，不吞错误；金额/余额类失败必须显示后端错误码与 traceId。
- **异步结果**：审核、冲正等提交后用 `el-message` 轻提示（6px 圆角），并同步刷新当前行状态；不整页刷新。

### 0.4 排版层级（Typography roles）
- 字体栈：沿用 Element Plus 默认（`"Helvetica Neue", Helvetica, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", Arial, sans-serif`）。
- 层级步长：**页面标题 18px/600**、**卡片标题 15px/600**、正文 13–14px/400、辅助说明 12px/400（`--el-text-color-secondary`）、表格数据 13px。
- 数字强调：金额/笔数用 `font-weight:600` + `tabular-nums`；**不要用大于 20px 的巨型数字**（后台不用 landing 式 hero）。
- 中英混排：金额单位、状态码英文用半角，中文说明全角标点。

### 0.5 本产品要避免的反模式（Anti-patterns）
- ❌ 金额用浮点/带多余小数尾（必须整数最小单位 → 按币种 decimals 展示，USD=2）。
- ❌ 状态只靠颜色（红/绿）区分，无色盲可读的圆点+文字。
- ❌ 表格金额左对齐或使用非等宽数字，导致纵向对不齐无法人工核对。
- ❌ 重投影/圆角过大/渐变色块等「营销风」装饰，损害财务严肃感。
- ❌ 操作按钮在已终态记录上仍可点（应 disabled + 说明）。
- ❌ 列表无空态/加载态，或错误被静默吞掉。
- ❌ 敏感字段（证件号、银行账号、API 密钥）明文展示——一律脱敏 + 「查看」需二次确认并留审计。

### 0.6 几何自洽（本产品适用处）
- 金额单元格最小宽度 ≥ 140px，容纳「1,234,567,890.00 USD」不换行（超出用 `text-overflow:ellipsis` + tooltip，不折行）。
- 状态徽标宽度随文本自适应，徽标内圆点 6px 与文本基线垂直居中，**徽标高度固定 20px**，不与金额同列挤压。
- 表格固定列（订单号/操作列）配合 `el-table` 的 `fixed`，滚动时操作列始终可点。

---

## 1. 页面 / 模块清单与信息架构（IA）

后台菜单由后端菜单驱动，`viewPath` 指向 `src/modules/pay/views/*.vue`。按业务域分组：

```
支付中台（一级菜单 pay）
├─ 交易概览        pay/dashboard        （P1，报表入口：交易量/成功率/手续费收入）
├─ 渠道管理        pay/channel          （P0，CRUD：渠道编码/名称/类型/状态/extraConfig JSON/优先级）
├─ 币种管理        pay/currency         （P0，CRUD：币种/decimals/是否启用）
├─ 账户管理        pay/account          （P0，列表：账户类型/归属/币种/可用/冻结/物化余额；只读为主 + 调账入口）
├─ 交易订单        pay/order            （P0，充值/提现/退款/转账，按 type 过滤；列表 + 详情抽屉含凭证链）
├─ 提现审核        pay/withdraw         （P1，待审核队列 + 通过/驳回 + 冻结/解冻记录）
├─ 分账规则        pay/split-rule       （P1，按商户/门店/商品维度配置收款方与比例/固定额/优先级）
├─ 结算单          pay/settlement       （P1，按收款方+周期：应收/已结算/待结算/手续费/状态，可导出）
├─ 对账中心        pay/recon            （P1，对账批次列表 + 匹配结果 + 差异池入口）
├─ 差错池          pay/recon-diff       （P1，差异列表 + 处置：补单/冲正/挂账，闭环可追溯）
├─ 风控合规        pay/risk             （P1，KYC 分级限额 / 黑名单 / 风险事件；均 CRUD）
├─ 审计日志        pay/audit            （P1，关键操作留痕，可筛选 + 导出）
└─ 开放 API 文档    pay/api-docs         （P1，swagger 入口链接/示例，或菜单外置）
```

**导航原则**：列表页一律「搜索区 + 工具栏 + 表格 + 分页」四段式（`cl-crud` 默认骨架）；详情用右侧 `el-drawer`（宽 640px），不新开页面，保留列表上下文。

---

## 2. 关键页面线框描述（布局 / 组件 / 状态）

### 2.1 交易订单 `pay/order`（P0 核心）
- **布局**：顶部搜索区（订单号 / 商户 / type 下拉 / 状态下拉 / 时间范围，`el-form inline`）→ 工具栏（新建充值/新建提现按钮、导出）→ 表格 → 分页。
- **表格列**：平台单号、业务方单号、类型、商户、金额（右对齐 tabular）、币种、渠道、规范状态（tag）、创建时间、操作（详情）。
- **状态**：加载 `v-loading`；空态 `el-empty`「暂无订单」；行 hover 高亮。
- **详情抽屉**：基本信息卡 → 状态时间线（创建/路由/回调/查单/入账）→ **凭证链表格**（借贷方向、账户、金额、凭证号，只读，只增不改）→ 幂等相关（requestNo/dedupeKey/bizKey 三键展示，脱敏规则外露）。
- **注意**：金额以整数最小单位→展示层换算；详情内所有金额 `tabular-nums`。

### 2.2 提现审核 `pay/withdraw`（P1）
- **布局**：待审核队列表格（申请单号、商户、金额、KYC 等级、风控命中、申请时间、操作）。
- **操作**：`通过`（primary）/`驳回`（danger），均弹 `el-message-box` 二次确认；金额超阈值行**标红警示条 + 「需人工复核」标签**。
- **状态**：通过后行状态即时变为「处理中」，按钮变 disabled + tooltip「已提交出款」；驳回后显示解冻记录。
- **要求**：大额强制复核不可绕过；失败不凭回调解冻（列表显示「待查单确认」态，带「主动查单」按钮）。

### 2.3 分账规则 `pay/split-rule`（P1 · 2B 核心）
- **布局**：规则列表（规则名、适用维度：商户/门店/商品、收款方数、优先级、状态、操作）→ 编辑抽屉。
- **编辑抽屉**：维度选择 + 目标对象；**收款方明细子表**（收款方、方式=比例/固定额、值、优先级）；底部**实时校验条**：展示「分配合计 = 订单金额 ✓ / 差 X 分 ✗」，差额≠0 时禁用保存。
- **状态**：校验中/通过/不通过三态；不通过用 `el-alert type="error"` 说明余数归属规则。

### 2.4 结算单 `pay/settlement`（P1）
- **布局**：筛选（收款方 / 周期 / 状态）→ 表格（结算单号、收款方、周期、应收、已结算、待结算、手续费、状态、操作：导出/明细）。
- **导出**：`el-button` 触发，异步导出用 message 提示「已生成，去下载」。
- **空态**：按周期无数据时 `el-empty`「本期暂无结算单」。

### 2.5 对账中心 / 差错池 `pay/recon` + `pay/recon-diff`（P1）
- **对账批次列表**：批次号、渠道、账期、总笔数、匹配数、差异数、匹配率（进度条式展示，≥98% 绿色）、状态、操作（查看差异）。
- **差异池**：差异列表（差异类型、平台单号、渠道单号、平台金额 vs 渠道金额、差额、处置状态、操作：补单/冲正/挂账）。
- **处置动作**：均二次确认；冲正后原分录不变、新增「差错调整」凭证，抽屉内可查；**差异不可被静默覆盖**（只能经处置动作变更状态）。
- **状态**：日终试算不平衡时页面顶部 `el-alert type="error"` 常驻告警。

### 2.6 渠道管理 `pay/channel`（P0）
- **列表**：渠道编码、名称、类型、状态（启用/停用）、优先级、更新时间、操作。
- **编辑**：`extraConfig` 用 JSON 编辑器（`el-input type=textarea` + 格式化/校验），密钥类字段**脱敏 + 掩码回显**，保存按下发新值；切换渠道仅改配置不动业务代码（界面需提示「改动即时生效，无需发版」）。

### 2.7 账户管理 `pay/account`（P0）
- **列表**：账户类型（用户可用/冻结/渠道在途/费用/分账应付/结算待付）、归属、币种、可用余额、冻结余额、物化余额（均右对齐 tabular）。
- **只读为主**；物化余额旁 `el-tooltip`「余额由不可变分录推导」；调账入口按钮需权限 + 二次确认 + 写审计。

---

## 3. 交互与动效说明
- 统一 `.15s ease` hover；抽屉/对话框用 Element 默认动效。
- 所有提交类操作：点击→`loading`→`el-message` 结果→行内刷新（不整页刷新）。
- 表格排序/筛选/分页由 `cl-crud` 托管；高级搜索折叠展开。
- 危险操作二次确认且确认按钮非默认焦点。
- 长表格固定操作列；金额列固定宽度右对齐。
- 导出类：异步任务，完成后 message 提示下载入口。

---

## 4. 视觉规范（复用现有 token）

### 4.1 颜色 / 字体 / 间距
| 类别 | 变量 / 值 |
|---|---|
| 主色 | `--el-color-primary`（#409eff，Element 默认） |
| 成功/警告/危险/信息 | `--el-color-success` #67c23a / `--el-color-warning` #e6a23c / `--el-color-danger` #f56c6c / `--el-color-info` #909399 |
| 页面底 / 卡片底 | `--el-bg-color-page` #f2f3f5 / `--el-bg-color` #fff |
| 表头底 | `--el-fill-color-light` #f5f7fa |
| 文字 | primary #303133 / regular #606266 / secondary #909399 |
| 边框 | `--el-border-color` #dcdfe6 / lighter #e4e7ed |
| 圆角 | 容器卡片 8px；按钮/输入 5px（全局 base）；message 6px；message-box 12px |
| 字体 | Element 默认栈（PingFang SC / Microsoft YaHei 等），金额 tabular-nums |
| 间距 | 卡片内边距 16–20px；区块间距 16px；表格行高 48px；表单 label 右对齐 |

### 4.2 规范状态映射（AC-6）
| 规范状态 | el-tag type | 圆点色 |
|---|---|---|
| 待支付 | info（plain） | #909399 |
| 处理中 | warning | #e6a23c |
| 成功 | success | #67c23a |
| 失败 | danger | #f56c6c |
| 已关闭 | info | #c0c4cc |

金额正负：支出/冲正金额 `--el-color-danger`，收入/正常金额 `--el-text-color-primary`；**状态语义不依赖颜色单独传达**。

---

## 5. 无障碍要点（Accessibility）
- **对比度**：正文/表格文字对背景 ≥ 4.5:1；辅助文字（secondary #909399）仅用于非关键信息。
- **键盘可达**：所有操作按钮/链接可 Tab 聚焦，`:focus-visible` 有 2px 主色描边；抽屉打开后焦点移入、Esc 关闭、焦点陷阱。
- **语义标签**：表单控件均有 `label`；图标按钮带 `aria-label`/`el-tooltip`；表格有表头 scope。
- **状态不只靠颜色**：状态徽标 = 圆点 + 文本；告警 = `el-alert` 图标 + 文字。
- **异步播报**：审核/冲正等结果用 `el-message`（Element 自带 `role=alert`）播报。
- **脱敏**：证件号/银行账号/PAN/CVV 永不展示原文，展示需二次确认并留审计（对应 AC-18）。

---

## 6. 与 AC 的对应（摘要）
- 订单/账户/凭证链展示 → AC-1~4、AC-8、AC-10（金额整数展示、余额可推导）。
- 状态 tag 归一 → AC-6；回调去重键展示 → AC-2、AC-7。
- 提现审核/大额复核 → AC-10、AC-11。
- 分账规则校验条（合计=订单金额）→ AC-12；结算单 → AC-13；凭证只增不改 → AC-14。
- 对账匹配率 + 差异池闭环 → AC-15、AC-16。
- 风控页 KYC/黑名单 → AC-17；脱敏与审计 → AC-18。
- 全部页面走 cool-admin `@CoolController`/`cl-crud` 规范 → AC-19。
