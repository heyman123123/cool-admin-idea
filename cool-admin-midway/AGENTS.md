# cool-admin-midway · 后端

Cool Admin 8.x 后端：Node.js + TypeScript + Midway.js(Koa) + TypeORM(0.3.20) + MySQL / PostgreSQL / SQLite。

## 命令

| 命令 | 作用 |
|---|---|
| `npm run dev` | 本地开发（读 `config.local.ts`，热更新） |
| `npm run build` | 生成实体清单 + 打包 |
| `npm run start` | 生产启动（读 `config.prod.ts`） |
| `npm run lint` | mwts 代码检查 |

数据库 / Redis 连接读环境变量（见根目录 `.env.example`，本地可复制为 `.env`）；取值逻辑在 `src/config/env.ts`，由 `config.local.ts` / `config.prod.ts` 使用。`config.default.ts` 放不区分环境的公共项。

## 目录

```
src/
  comm/                 通用库
  config/               config.default.ts / config.local.ts / config.prod.ts
  modules/              业务模块，一个目录一个模块
    base/               权限与系统管理（菜单/角色/用户/参数/日志/部门/回收站）
    dict/ task/ space/ recycle/ plugin/ swagger/
  configuration.ts      Midway 装配入口
bootstrap.js            生产入口
```

模块内部标准结构：

```
modules/<模块>/
  controller/admin/*.ts   后台接口
  controller/app/*.ts     应用/小程序接口
  entity/*.ts             实体（表）
  service/*.ts            业务逻辑
  dto/*.ts                参数校验（可选）
  middleware/ schedule/   中间件、定时任务（可选）
  config.ts               必须
  db.json                 可选，初始化本模块数据
  menu.json               可选，初始化本模块菜单（后台菜单管理导出，不手写）
```

## 编码硬规则

- 中文注释。
- 用 `@midwayjs/core`，**不用**已废弃的 `@midwayjs/decorator`。
- Controller 用 `@CoolController({...})` 声明 CRUD；**不要**重写 `add/delete/update/info/list/page`；**不要**给 Controller 加 `@Provide()`。
- 数据库用 TypeORM API，不写自定义 SQL（统计/复杂查询可用 `nativeQuery` / `sqlRenderPage` / `setSql`，且必须参数化防注入）。
- 实体：字段驼峰；**不用** `@ManyToOne`/`@OneToMany` 等外键关系；`BaseEntity` 固定引用 `import { BaseEntity } from '../../base/entity/base';`。
- 表名格式 `模块_业务`，如 `student_info`；实体类名 `模块+表名+Entity`。
- 文件名用下划线小写且简洁：student 模块的学生信息用 `info.ts`，**不要** `student_info.ts`。
- 接口路径单层驼峰：`/studentDetail`，**不要** `/student/detail`。
- 实体可选项用 8.x 写法：`@Column({ comment: '状态', dict: ['禁用', '启用'], default: 1 })` 或 `@Column({ comment:'分类', dict:'goodsType' })`。
- 分页关联查询写在 Controller 的 `pageQueryOp`（`join` + `select`），多表**必须**写 `select`，否则重复字段报错。

## 新建模块 SOP

1. 建目录 `modules/<name>/`，写 `config.ts`（`name`、`description` 必填，可设 `order`）。
2. `entity/<表名>.ts`：`@Entity('模块_表')` 继承 `BaseEntity`。
3. `controller/admin/<名>.ts`：`@CoolController({ api: ['add','delete','update','info','list','page'], entity: XxxEntity })`。
4. 有业务逻辑就建 `service/<名>.ts` 继承 `BaseService`，并在 Controller 传 `service`。
5. 需要初始数据 → `db.json`；需要菜单 → `menu.json`。
6. 首次启动自动导入并在根目录生成 `.lock/`；改数据要重新导入：删掉 `.lock/db/<模块>.db.lock`（菜单同理）后重启。
7. 生产环境不建议 `initDB`/`initMenu` 自动导入（`config.local.ts` 里开启，prod 关闭）。

## AI 编码

参考 https://node.cool-admin.com/src/guide/ai.html 。三种方式：

- **全自动**：官网 AI 一键生成（Api 接口 → 前端页面）。
- **半自动（推荐日常）**：后端建 Entity → Controller → 进后台「菜单管理 → 快速创建」自动生成前端 CRUD。
- **Cursor**：本仓已配 `.cursorrules` + `.cursor/rules`，用 Composer 的 agent 模式按需求生成。

原则：一次生成一个模块；先生成基础代码再精修；AI 结果不一定全对，小问题手改即可。细则见 `.cursor/rules/ai-coding.mdc`。

## 深入规则（按需读 `.cursor/rules/`）

| 主题 | 文件 |
|---|---|
| 模块开发 | `module.mdc` |
| 控制器 / CRUD / 关联查询 | `controller.mdc` |
| 服务 / 事务 / 查询 | `service.mdc` |
| 数据库 / 实体 / 字段字典 | `db.mdc` |
| 权限 | `authority.mdc` |
| 缓存 | `cache.mdc` |
| 事件 | `event.mdc` |
| 任务与队列 | `task.mdc` |
| 异常 | `exception.mdc` |
| 即时通讯 | `socket.mdc` |
| 多租户 | `tenant.mdc` |
| AI 编码 SOP | `ai-coding.mdc` |

## 完成自检

- `npm run lint` 通过；`npm run dev` 能启动、无建表报错。
- 新接口在 Swagger / 前端能调通；`page` 关联字段不重复。
