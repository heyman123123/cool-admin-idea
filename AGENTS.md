# cool-admin-idea · 全栈项目

Cool Admin 8.x 前后端分离项目，两个独立 Git 仓库并排：

| 目录 | 角色 | 技术栈 | 本地端口 |
|---|---|---|---|
| `cool-admin-midway/` | 后端 API | Node.js + TypeScript + Midway.js(Koa) + TypeORM | 8001 |
| `cool-admin-vue/` | 管理后台 | Vue 3 + Element Plus + Vite + Tailwind + @cool-vue/crud | 9000 |

前端 `/dev/` 代理到后端 `http://127.0.0.1:8001`（见 `cool-admin-vue/src/config/proxy.ts`）。

## 本地启动

后端（先改数据库配置 `cool-admin-midway/src/config/config.local.ts`，默认 MySQL 库 `cool`）：

```bash
cd cool-admin-midway && npm install && npm run dev
```

前端：

```bash
cd cool-admin-vue && pnpm install && pnpm dev   # http://localhost:9000
```

默认账号 `admin`，密码见 `cool-admin-midway/README.md`。初始化数据在 `cool-admin-midway/src/modules/base/db.json`。

## 改哪读哪

- 动后端 → 读 [cool-admin-midway/AGENTS.md](cool-admin-midway/AGENTS.md)，细则在 `cool-admin-midway/.cursor/rules/`。
- 动前端 → 读 [cool-admin-vue/AGENTS.md](cool-admin-vue/AGENTS.md)，细则在 `cool-admin-vue/.cursor/rules/`。

## 全局硬规则

- 全程中文：回复、代码注释、文档。
- 模块化优先：一个业务域 = 后端一个 module + 前端一个 module，不跨模块乱引用。
- 本项目是 cool-admin 8.x，一律按 8.x 写法（见各子项目 AGENTS.md）。
- 数据库用 TypeORM API；实体不用 `@ManyToOne`/`@OneToMany` 外键；统计类才考虑原生 SQL。
- 新增模块走下面的「模块化 + AI 编码」SOP，一次只推进一个模块。

## 端到端新增一个业务模块（AI 编码 SOP）

目标：把一个新业务域从 0 做到可用的 CRUD 页面，分模块推进，不要一次让 AI 生成整个系统。

1. **后端 Entity**：`cool-admin-midway/src/modules/<模块>/entity/<表名>.ts`，继承 `../../base/entity/base`，字段驼峰、带 `comment`，可选项用 8.x 的 `dict` 写法。
2. **后端 Controller**：`modules/<模块>/controller/admin/<名>.ts`，`@CoolController({ api: [...], entity, service? })`；关联查询写 `pageQueryOp`。
3. **后端 config.ts**：模块必须有（`name`/`description`）。
4. **前端快速创建**：登录后台 → 系统管理 → 菜单管理 → 「快速创建」，选后端实体，自动生成前端 CRUD 页面（AI 自动选组件）。
5. **精修**：Cursor / 本 agent 多轮调整，跑通接口与页面。
6. **自检**：`npm run lint`、前端 `pnpm type-check` 通过；接口 200；页面能增删改查。

参考官方文档：https://node.cool-admin.com/src/guide/ai.html
