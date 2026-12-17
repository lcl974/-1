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

**M0 · 开工**（进行中）

- [x] 确定方向、技术栈、命名
- [x] 路线图、架构规范、课程表
- [ ] 安装 Node.js / VS Code
- [ ] 跑通第一个程序
- [ ] 第一个提交推到 GitHub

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

---

## 技术栈

| 层 | 选择 |
|---|---|
| 语言 | TypeScript |
| 框架 | Next.js（App Router） |
| UI | Tailwind CSS + shadcn/ui |
| 数据库 | PostgreSQL + PostGIS（开发初期 SQLite） |
| ORM | Prisma |
| 认证 | Better Auth |
| 校验 | Zod |
| 地图 | MapLibre GL + OpenStreetMap / 高德 |
| 部署 | Vercel + Neon |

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
