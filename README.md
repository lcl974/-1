# 运策 YunCe

**一体化物流操作系统** —— 运输、仓储、结算在同一个系统里，数据互通。

> 从零独立开发，学习优先，模块化单体架构。
> 参考 [Fleetbase](https://github.com/fleetbase/fleetbase) 的产品思路，代码完全自研。

```
客户下单 ──▶ 调度派车 ──▶ 司机执行 ──▶ 全程追踪 ──▶ 签收留证
                              │
                    仓储出入库 ─┴─▶ 计费 · 对账 · 开票
```

---

## 当前进度

**M1 · 地基**（只剩部署）

- [x] 确定方向、技术栈、命名
- [x] 路线图、架构规范、文档
- [x] Next.js 骨架 + 首页 / 登录 / 注册 / 控制台
- [x] 数据库（Prisma + SQLite）：Organization / User / Session
- [x] 真实登录：注册 / 登录 / 退出、scrypt 密码、会话 Cookie
- [x] 多租户隔离：所有查询按 organizationId
- [ ] 部署上线（Vercel + Neon PostgreSQL，选做，放在最后）

**M2 · 第一条业务主线：订单 + 派单**（主线已闭合）

- [x] 订单列表（状态筛选、分页）
- [x] 新建订单（Zod 校验 + 事务 + 自动单号）
- [x] 订单详情 + 状态机（待处理 → 已派单 → 运输中 → 已送达 / 已取消）
- [x] 订单动态时间线
- [x] 角色权限：老板 / 调度可建单派单，司机只能推进自己的单
- [x] 车队管理：添加车辆、创建司机账号
- [x] 派单页 `/console/dispatch`：待派单 / 改派两个页签，多选订单 + 选一组司机 / 车辆批量派单，整批一个事务（全成 / 全败），校验本公司订单 / 司机 / 在用车辆
- [x] 订单详情跳转派单页并预选该单；左侧导航分「数据（订单、车队）/ 调度（派单）」
- [x] 司机数据隔离：只看到派给自己的订单，进不了车队页和派单页
- [ ] 仓储 / 库存（下一步，可选）
- [ ] 后续阶段（对标 Fleetbase）：司机端 PWA、实时追踪地图、结算 / 发票、客户端、开放 API、上线 —— 见 [docs/11-对标Fleetbase路线.md](docs/11-对标Fleetbase路线.md)

---

## 文档

| 文档 | 内容 |
|---|---|
| [docs/00-路线图.md](docs/00-路线图.md) | 范围、技术选型、数据模型、M0–M10 里程碑 |
| [docs/01-环境准备.md](docs/01-环境准备.md) | 装什么、怎么装、常见坑 |
| [docs/02-架构与模块.md](docs/02-架构与模块.md) | 分层规则、模块边界、多租户、安全清单 |
| [docs/03-课程表.md](docs/03-课程表.md) | 74 节课的完整学习路径 |
| [docs/04-零基础操作手册.md](docs/04-零基础操作手册.md) | 不会点按钮就看这个：打开项目、建文件、保存、运行、报错 |
| [docs/05-进度.md](docs/05-进度.md) | 做到哪了、卡在哪、下一步是什么 |
| [docs/06-项目解剖.md](docs/06-项目解剖.md) | 一个系统由哪九块组成、文件与网址的对应、从零起项目的 7 步 |
| [docs/07-数据库入门.md](docs/07-数据库入门.md) | 表/行/字段/主键/外键、迁移、Prisma 是什么 |
| [docs/08-登录与权限.md](docs/08-登录与权限.md) | 注册/登录/退出全链路、Cookie 与会话、密码加密、多租户隔离 |
| [docs/09-订单模块.md](docs/09-订单模块.md) | 订单模块分层（Page→Action→Service→Repository）、状态机、权限、多租户隔离实践 |
| [docs/10-派单与车队.md](docs/10-派单与车队.md) | 车辆 / 司机管理、派单页多选批量派单 / 改派链路（事务全成 / 全败）、5 态状态机 V2、司机数据范围 |
| [docs/11-对标Fleetbase路线.md](docs/11-对标Fleetbase路线.md) | Fleetbase 产品地图对照、我们走到哪、下一步补齐顺序（追踪 / 仓储 / 结算 / 客户端 / 开放能力 / 上线） |
| [docs/12-客户与开放接口.md](docs/12-客户与开放接口.md) | 客户主数据、联系人、下单门户、API Key、Webhook、REST API 的阶段 7 讲义 |
| [docs/13-IDTMS融合评估.md](docs/13-IDTMS融合评估.md) | 公司 ID-TMS 前端反推报告的融合评估：三种融合路线、功能/数据模型对照、分阶段建议、明确不做什么 |
| [docs/14-集团与多机构切换.md](docs/14-集团与多机构切换.md) | 集团 + 多机构：Group / Membership / Session 当前机构、左下角切换、成员与角色管理、防伪造与实测 |
| [HANDOFF.md](HANDOFF.md) | **交接文档**：给另一个 AI / 未来的自己——现状、怎么跑、规则、关键文件、踩过的坑、待办 |

---

## 技术栈

| 层 | 选择 |
|---|---|
| 语言 | TypeScript |
| 框架 | Next.js 16（App Router）+ React 19 + TypeScript |
| UI | Tailwind CSS 4（手写组件，未引入 shadcn/ui） |
| 数据库 | SQLite（开发）；计划 PostgreSQL + PostGIS（地图阶段 / 上线） |
| ORM | Prisma 6 |
| 认证 | 自研 Session + Cookie + scrypt 密码（`modules/iam`，未用 Better Auth） |
| 校验 | Zod |
| 地图 | MapLibre GL + OpenStreetMap / 高德（计划，尚未做） |
| 部署 | Vercel + Neon（计划，尚未做） |

## 目录结构（M1 之后成型）

```
src/
  app/          路由：控制台 / 司机端 / 客户页 / API
  modules/      业务模块：iam orders dispatch warehouse ledger ...
  components/   通用 UI
  lib/          数据库、认证、工具
  db/           Prisma schema 与迁移
docs/           项目文档
```

## 本地启动（M1 之后可用）

```bash
npm install
npm run dev
```

打开 http://localhost:3000

---

## 许可说明

本项目为独立实现，不包含 Fleetbase 源代码。Fleetbase 采用 AGPL-3.0 / 商业双许可；若将来基于其代码二次开发并对公网提供服务，需遵守其许可条款或购买商业授权。
