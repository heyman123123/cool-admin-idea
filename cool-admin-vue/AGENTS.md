# cool-admin-vue · 前端

Cool Admin 8.x 管理后台：Vue 3 + Element Plus + TypeScript + Vite + Tailwind + `@cool-vue/crud`。

## 命令

| 命令 | 作用 |
|---|---|
| `pnpm dev` | 本地开发，http://localhost:9000，`/dev/` 代理到后端 8001 |
| `pnpm build` | 生产打包 |
| `pnpm type-check` | 类型检查 |
| `pnpm lint` | ESLint 检查并修复 |

## import 别名

- `/@` → `./src`
- `/$` → `./src/modules`
- `/#` → `./src/plugins`
- `/~` → `./packages`

## 目录

```
src/
  cool/      框架核心（路由 bootstrap / service / hooks / utils）
  modules/   业务模块：base dict helper recycle space task
  plugins/   插件：crud element-ui upload excel echarts i18n theme view ...
  config/    index.ts / dev.ts / prod.ts / proxy.ts
```

页面路由由**后端菜单驱动**：`views/` 下的页面通过后台「菜单管理」注册，菜单里填写 `viewPath`（如 `modules/dict/views/list.vue`）。

## 模块 / 插件结构

```
<模块>/
  views/ pages/        视图 / 页面
  components/ hooks/ store/ directives/ locales/
  config.ts            必须（模块配置）
  index.ts             对外导出 use<模块>
```

## 命名

- 文件、组件用连字符：`student-info.vue`。
- 导出 hook：`use` + 模块名，如 `useDict`、`useBase`。
- service 请求的类型定义看 `build/cool/eps.d.ts`（由后端 eps 生成）。

## 页面开发

- CRUD 页面优先用 `cl-crud` 组件（表格 / 表单 / 搜索 / 高级搜索 / 新增编辑）。用法见 `.cursor/rules/` 下 `crud.mdc`、`table.mdc`、`form.mdc`、`search.mdc`、`adv-search.mdc`、`upsert.mdc`。
- 新增业务页面：优先后端建好 Entity 后，在后台「菜单管理 → 快速创建」自动生成；手写则放 `src/modules/<模块>/views/`，再到菜单里配置 `viewPath`。

## AI 编码对接

后端 `cool-admin-midway` 的 `.cursorrules` + `.cursor/rules` 只作用于后端；本仓 `.cursor/rules` 覆盖前端组件用法。后台「快速创建」会调用大模型按字段自动选择 UI 组件（姓名输入框、头像图片上传等）。

参考官方文档：https://node.cool-admin.com/src/guide/ai.html

## 深入规则（按需读 `.cursor/rules/`）

`module.mdc`（模块/插件结构）、`crud.mdc`、`table.mdc`、`form.mdc`、`search.mdc`、`adv-search.mdc`、`upsert.mdc`。

## 完成自检

- `pnpm type-check`、`pnpm lint` 通过；页面在 9000 端口能正常打开。
- 新页面已在上方菜单中出现，增删改查调通。
