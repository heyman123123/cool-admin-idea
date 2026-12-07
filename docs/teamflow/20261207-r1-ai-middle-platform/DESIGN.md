<!-- meta: summary="AI 中台后台 10 个页面的设计：沿用 cool-admin 8.x 既有外壳与 Element Plus 令牌（主色 #4165d7、基础圆角 5px），先定义卡片/按钮/表格/状态/图表/密钥脱敏等组件观感与状态反馈，再给 IA、关键页线框、交互动效、视觉规范与无障碍要点。" -->
基线依赖：无

# DESIGN · AI 中台模块（内部统一 AI 网关）

> 本文只描述「页面长什么样、怎么交互」，落地实体/接口见 PRD 与 TECHNICAL。整体**沿用 cool-admin 8.x 现有外壳与 Element Plus 设计令牌**，不另起一套视觉，只补「AI 中台」需要的组件观感与状态约定。

---

## 0. 视觉语言与观感意图（先读这一节，实现按这里）

### 0.1 设计基调
内部工具，服务「接得快 / 算得清 / 换得动 / 有兜底」四件事。气质：**冷静、可信、数据感强、操作密集但不拥挤**。主色沿用框架蓝 `#4165d7`，大面积背景走中性灰白，**只让「状态」和「数据」抢注意力**——用户扫一眼要能回答「渠道健康吗、谁用得最多、这把 Key 还能用吗」。

### 0.2 设计令牌（复用现有，不新造）
| 类别 | 值（CSS 变量 / 数值） |
|---|---|
| 主色 | `var(--el-color-primary)` = `#4165d7`（hover `--el-color-primary-light-3`，按下 `--el-color-primary-dark-2`，浅底 `--el-color-primary-light-9`） |
| 语义色 | success `#67c23a`（正常/启用/健康）· warning `#e6a23c`（告警/接近配额/熔断）· danger `#f56c6c`（异常/失败/停用）· info `#909399`（中性/未启用） |
| 文字 | `--el-text-color-primary`（标题/数值）· `-regular`（正文）· `-secondary`（次要说明）· `-placeholder`（占位） |
| 背景 | 页面 `var(--el-bg-color-page)` · 卡片 `var(--el-bg-color)` · 表头/浅底 `var(--el-fill-color-light)` |
| 描边 | `--el-border-color`（默认）· `-light` · `-extra-light`（卡片/分割线） |
| 圆角 | 基础 `5px`（Element 全局 `$border-radius base:5px`）；**卡片 10px、弹窗/抽屉 12px、标签/胶囊 999px、进度条 3px** |
| 间距 | Tailwind 4 阶：`4 / 8 / 12 / 16 / 20 / 24 / 32`；页面内容内边距 `20px`（同 home） |
| 阴影 | 静态卡片 `0 1px 2px rgba(0,0,0,.04)`；hover 悬浮 `0 4px 16px rgba(0,0,0,.06)`；弹窗 `0 12px 32px rgba(0,0,0,.12)` |
| 字体 | `-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`；**数字（用量/耗时/金额类无金额，仅 token/请求数）用 `font-variant-numeric: tabular-nums` 右对齐**；Key/ID/requestId 用 `ui-monospace, SFMono-Regular, Menlo, Consolas` |
| 字号阶梯 | 12（辅助/label）· 13（正文密排）· 14（正文/表格）· 16（卡片小标题）· 20（页面小标题）· 22（页头大标题）· 28（KPI 大数字）；行高 1.2（数字）/1.5（正文）；字重 400/500/600（标题与 KPI 用 600） |

### 0.3 组件级观感规范（照数字实现）
- **统计/内容卡片**：`border-radius:10px; background:var(--el-bg-color); border:1px solid var(--el-border-color-extra-light); box-shadow:0 1px 2px rgba(0,0,0,.04); padding:18px 20px`。hover（可点卡片）`box-shadow:0 4px 16px rgba(0,0,0,.06); transform:translateY(-2px); transition:all .2s ease`。深色模式下背景随 `--el-bg-color` 自动变，**禁止写死白底**。
- **KPI 数字块**：大数字 `28px/600/tabular-nums`，单位与副文 `12px/400/--el-text-color-secondary`；数字过长时**不换行**、`white-space:nowrap`，卡 `min-width:200px; min-height:96px`（4 列栅格在 1440 宽：内容区约 `(1440-255-40)/4≈286px`，减 padding 40 = 246px 可用，28px 下 "1,234,567" 约 153px，安全）。环比涨跌用 `12px` + ▲/▼ 三角 + 语义色，**颜色之外必须有箭头**。
- **按钮**：主按钮实心 primary；次操作 plain 描边；危险操作（停用/删除/熔断恢复）`danger` 且**必须二次确认**。hover 背景降为 `light-3`；active 用 `dark-2`；`focus-visible` 外圈 `2px var(--el-color-primary-light-5)`；`disabled` `opacity:.5; cursor:not-allowed`。过渡 `.15s ease`。
- **表格（cl-table）**：表头 `background:var(--el-fill-color-light); font-weight:600; color:--el-text-color-primary`；行 hover `--el-fill-color-light`；数值列（tokens/请求数/耗时）**右对齐 + tabular-nums**；状态列用 `el-tag`（圆角 999、无重描边、浅底+同色字），**永远是「色点 + 文字」成对**，不单靠颜色表意；长文本（模型名/BaseURL）`showOverflowTooltip` 省略号。表格加载用 `v-loading` 遮罩，不整页闪白。
- **表单/输入**：圆角 5px；focus `border-color:--el-color-primary` + `box-shadow:0 0 0 3px var(--el-color-primary-light-9)`；校验失败红描边 + 下方 12px 红字；**敏感 Key 输入框 `type=password` 可切换显隐**，保存后不改显明文。
- **状态徽标（Tag）**：正常/启用 → success；停用/禁用 → info；异常/熔断 → danger 或 warning（熔断用 warning 常驻 60s 倒计时提示）；接近配额（≥80%）→ warning，超限 → danger。文案固定一套：`正常 / 停用 / 异常 / 熔断中 / 已过期`。
- **抽屉 / 弹窗**：新增/编辑用**右侧抽屉**（宽 `560px`，复杂表单 `720px`），圆角 12px；删除/停用/重新生成 Key 用 `el-message-box` 二次确认，确认按钮文案写明后果（如「停用后该 Key 立即失效」）。
- **图表（echarts）**：折线/柱状统一调色板 `#4165d7, #6b8cf0, #67c23a, #e6a23c, #f56c6c, #909399, #36cfc9, #b37feb`；必有图例与坐标轴单位（token / 次）；空数据显示「暂无数据」占位，不画空坐标轴。
- **密钥脱敏展示**：列表/详情只显示 `sk-••••••••` + `keyPrefix`（前 8 位）；完整 Key **仅在「生成成功」弹窗出现一次**，配复制按钮 + 醒目提示「仅此一次，请立即保存」。任何列表/导出/日志均不得出现完整 `sk-`。
- **进度/配额条**：高 6px、圆角 3px，轨道 `--el-fill-color`，填充按占比取语义色（<80% primary、≥80% warning、超 100% danger），右侧 `12px` 百分比文字。
- **空状态 / 加载 / 错误**：列表空 → 居中插画位 + 一句引导 + 主按钮（如「还没有渠道，去接入第一家厂商」）；加载用骨架屏或 `v-loading`；请求失败 → 区块内 `el-result`/`el-alert` + 「重试」，**不弹全局红屏**。

### 0.4 状态反馈与动效
- 交互反馈统一 `.15s–.2s ease`：hover 提亮/阴影、active 压暗、focus 环、开关切换滑动 `.2s`。
- 页面切换沿用框架 `slide` 转场；抽屉从右滑入 `.25s ease`；Toast/Message 顶部居中。
- 数据刷新：表格/图表切换筛选时用轻量 loading，不重渲染整页。
- 破坏性操作 hover 态即使 disabled 也要能看出「为什么不能点」（tooltip 说明）。

### 0.5 反面模式（本产品明确避免）
- 扁平无描边、无 hover 的裸矩形卡片；无状态反馈的死按钮。
- 状态只靠颜色区分（色弱不可读）；只用一个小圆点不带文字。
- 表格数字左对齐、字符参差；KPI 大数字换行/被截断。
- 完整 `sk-` 明文出现在列表、导出、日志或 tooltip。
- 图表无图例/无单位；空数据画空坐标轴。
- 深色模式写死浅色背景导致文字看不清。

---

## 1. 信息架构与页面清单

菜单挂到「AI 中台」一级目录（`config.app.menu`），四组；前端路由前缀 `/ai/`，后端实体见 PRD 第 3 节。

| 分组 | 页面 | 路由 | 主实体/数据源 | 权限（超管/接入管理员/团队负责人/普通成员） |
|---|---|---|---|---|
| 概览 | 概览大盘 | `/ai/dashboard` | `dashboard/overview` | 全部（负责人/成员只看到本团队/本人切片） |
| 接入管理 | 厂商管理 | `/ai/provider` | `ai_provider` | 超管/接入管理员 |
| 接入管理 | 渠道管理 | `/ai/channel` | `ai_channel` | 超管/接入管理员 |
| 接入管理 | 模型管理 | `/ai/model` | `ai_model` | 超管/接入管理员 |
| 接入管理 | 路由策略 | `/ai/route` | `ai_route` | 超管/接入管理员 |
| 组织与密钥 | 团队管理 | `/ai/team` | `ai_team` | 超管/接入管理员；负责人只读本团队 |
| 组织与密钥 | 成员管理 | `/ai/member` | `ai_member` | 超管/接入管理员；负责人本团队 |
| 组织与密钥 | 平台密钥 | `/ai/apikey` | `ai_apikey` | 超管/接入管理员；负责人本团队可自助发本团队 Key |
| 监控 | 调用日志 | `/ai/log` | `ai_usage_log`（只读） | 全部（按数据权限过滤） |
| 监控 | 用量报表 | `/ai/report` | `report/usage` | 全部（按数据权限过滤） |

> 数据权限：团队负责人仅见 `teamId=本团队`；普通成员仅见 `memberId=本人`（AC-11）。前端只做菜单显隐，真正的行级过滤以后端为准。

---

## 2. 关键页面线框（布局 / 组件 / 状态）

### 2.1 概览大盘 `/ai/dashboard`
- **页头**：标题「AI 中台概览」+ 时间范围下拉（今日 / 近 7 天 / 本月，默认近 7 天）+ 刷新。
- **KPI 行（4 卡，`el-row :gutter=16`，每卡 `24/6` 栅格）**：总调用次数、总 token 用量、活跃 Key 数、平均耗时(P95)；每卡含大数字 + 单位 + 环比箭头。
- **中部左：调用趋势**（折线，两次调用/天，按模型分线）；**中部右：渠道健康**（列表：渠道名、状态 Tag、成功率、连续失败次数、一键「停用/恢复」按钮）。
- **底部左：Top 团队 / Top 模型**（横向条形榜）；**底部右：配额告警**（接近 80%/超限的 Key 列表，快捷跳转）。
- **状态**：加载→KPI 骨架 + 图表 loading；空→「近 7 天暂无调用」占位；错误→区块 `el-result` + 重试。

### 2.2 渠道管理 `/ai/channel`（接入核心）
- 标准 CRUD 骨架：`cl-crud > [cl-refresh-btn, cl-add-btn, cl-multi-delete-btn, flex1, cl-select(厂商), cl-search-key] > cl-table > pagination > cl-upsert`。
- **表格列**：厂商 / 渠道名 / BaseURL(省略) / 加密 Key(脱敏 `sk-••••` + 前缀) / 支持模型(逗号 tag) / 权重 / 优先级 / 状态 Tag / 最近检测时间 / 操作（编辑、测试连通、停用、删除）。
- **新增/编辑抽屉（右侧 720px）**：厂商、渠道名、BaseURL、**API Key（password 可切显隐）**、支持模型（多选）、权重/优先级、超时、额外配置(JSON)。底部「保存」「保存并测试连通」。
- **测试连通**：点后按钮 loading，成功绿 toast（含延迟 ms），失败红 alert 显示错误码原文；**Key 保存后回显只显示脱敏**。
- **状态**：列表空→「去接入第一家厂商」引导；停用/删除→二次确认。

### 2.3 模型管理 `/ai/model` 与 路由策略 `/ai/route`
- 模型页：表格列 平台模型名(唯一，等宽) / 能力类型(chat·embedding·vision，tag) / 是否对成员开放(开关) / 备注；新增抽屉校验「模型名唯一」。
- 路由页：左列表选逻辑模型 → 右配置渠道池。渠道池用可拖拽/排序的卡片或表格（渠道 / 权重 / 优先级 / 启用开关），下方选路策略单选（优先级/加权轮询/最快响应/随机）+ 重试次数 maxRetry + 超时 + 故障转移开关（failover）。右侧「路由预览」按钮，弹窗展示「当前请求将命中：渠道 X」。
- 状态：未配置路由的模型顶部 warning 提示「该模型暂无路由，成员调用将 404」。

### 2.4 平台密钥 `/ai/apikey`（一次性展示）
- 表格列：Key 前缀(等宽 `sk-abcd••••`) / 归属团队 / 归属成员 / 允许模型 tag / RPM/RPD / 过期时间 / 状态 Tag / 最近使用 / 操作（编辑限制、重新生成、停用）。
- **「生成 Key」弹窗**：选归属团队/成员、允许模型（多选）、RPM/RPD、可选 token 配额、IP 白名单、过期时间。提交后**结果页/弹窗**醒目展示完整 Key + 复制按钮 + 红字提示「仅显示一次，关闭后无法再查看」。
- 重新生成、停用→二次确认（文案写清「旧 Key 立即失效」）。
- 行内状态 Tag：正常/停用/已过期。

### 2.5 调用日志 `/ai/log`（只读）
- 顶部筛选行：时间范围、`requestId` 精确检索框、模型、团队、状态码、Key 前缀。**大量只读**：无新增按钮，行内只有「查看详情」。
- 表格列：时间 / requestId(等宽，可复制，省略) / 团队 / 成员 / Key 前缀 / 模型 / 渠道 / promptTokens / completionTokens / totalTokens / 耗时ms / 状态(成功/失败 tag)。数值右对齐 tabular-nums。
- 详情抽屉：完整 requestId、错误码原文、耗时拆解（首字节 firstTokenMs / 总耗时）、状态、关联渠道；**不展示 prompt/response 原文**（依 PRD 默认不存全文）。
- 状态：查询无结果→「未找到匹配请求」；时间范围过大时提示缩小范围。

### 2.6 用量报表 `/ai/report`
- 顶部筛选：时间范围（默认本月）、维度切换（团队/成员/模型/渠道/Key）、导出 Excel 按钮。
- 上：趋势折线（所选维度 top5）；下：明细汇总表（分组 + 调用次数 + 各 tokens + 占比进度条），底部「合计」行与明细求和一致（体现 AC-5 误差 ≤0.1%）。
- 状态：导出按钮点击 loading + 完成下载；空维度提示「当前范围无数据」。

---

## 3. 交互与动效说明（关键流程）
- **接入向导（线性）**：建厂商 → 建渠道(填 Key) → 测试连通 → 登记模型 → 配路由 → 上架 → 发 Key；每步可在抽屉内「下一步」串联，完成给出「10 分钟内可调通」的确认。步骤间用轻量进度条（`el-steps`）。
- **一次性 Key**：生成成功必须**阻断式确认**（复制或勾选「我已保存」才能关闭），杜绝 Key 丢失（反面目标 AG-3）。
- **状态变更**：停用/熔断恢复等危险操作二次确认，确认后局部刷新该行，不整表刷新。
- **筛选联动**：筛选变更后 200ms 防抖触发请求；图表与表格共用同一筛选状态。
- **深色模式**：全部颜色走 `--el-*` 变量，跟随框架主题插件，不出现写死浅底。

---

## 4. 视觉规范汇总（开发取值速查）
- 颜色：见 0.2，主色 `#4165d7`，语义色四件套，背景/描边走 `--el-*`。
- 字体：系统中文栈 + 数字 `tabular-nums` + Key/ID 等宽；阶梯 12/13/14/16/20/22/28。
- 间距：4/8/12/16/20/24/32，页面内边距 20px，卡片间距 16px。
- 圆角：卡片 10 / 弹窗抽屉 12 / 输入按钮 5 / 标签胶囊 999 / 进度条 3。
- 阴影：卡片静态 `0 1px 2px rgba(0,0,0,.04)`、hover `0 4px 16px rgba(0,0,0,.06)`、弹窗 `0 12px 32px rgba(0,0,0,.12)`。
- 复用：`proTable/cl-crud/cl-table/cl-upsert` 骨架、Element Plus 组件、`plugins/excel` 导出、`plugins/echarts` 图表、`@element-plus/icons-vue` 图标——**不引入第二套 UI 库**。

---

## 5. 无障碍要点（WCAG 2.2 AA 基线）
- 对比度：正文文字与背景 ≥ 4.5:1；状态 Tag 用「浅底 + 深同色字」，不靠纯色块。
- 状态不只靠颜色：成功/失败/正常/异常均「图标 + 文字 + 颜色」三重编码。
- 键盘可达：所有按钮、开关、抽屉、筛选可 Tab 到达；`focus-visible` 有明显焦点环；抽屉打开后焦点进入并锁定（`el-drawer` 默认行为），Esc 关闭。
- 表单：每个输入有可见 label 或 `aria-label`；错误通过 `el-form-item` 的 message 播报。
- 表格：提供表头 `<th>` 语义（cl-table 已具备）；图表提供文字摘要/数据表备选。
- 图标按钮（复制/显隐）带 `aria-label`，点击区域 ≥ 32×32px。
- 文案：破坏性操作按钮用动词+后果（「停用」「重新生成」），不用「确定/取消」模糊表达。

---

**文档结束。** 落地顺序：先做概览大盘与渠道管理的骨架（最常用、最能验证观感），再补其余 CRUD，最后精修图表与空/错状态。
