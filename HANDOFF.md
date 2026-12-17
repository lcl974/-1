# 交接文档（HANDOFF）

> 写给**下一个接手这个项目的 AI**（也写给隔几天回来的用户）。
> 生成时间：2026-12-17。内容截至"派单页重构"完成并提交；最新的提交号以 `git log --oneline -5` 为准。
>
> 先读这一页，再按需读 `docs/10-派单与车队.md`、`docs/11-对标Fleetbase路线.md`、`docs/05-进度.md`。

---

## 0. 一句话现状

「运策 YunCe」是一个学习导向、从零自研的综合物流平台（Next.js 16 + React 19 + TypeScript + Tailwind 4 + Prisma 6 + SQLite，App Router）。
目前已经打通：**注册 / 登录 / 多租户 → 建单 → 订单列表与详情 → 车队（车辆 / 司机）→ 派单页多选批量派单 / 改派 → 司机只看自己的单并推进「开始运输 → 确认送达」**。
尚未做：仓储库存、司机端 PWA、地图追踪、结算开票、客户端、开放 API、部署上线。

- 本地目录：`C:\Users\Anji\Desktop\项目1`
- GitHub：`https://github.com/lcl974/-1.git`（分支 `main`）
- 用户：**零编程基础**，边做边理解代码；所有解释用中文、大白话。
- 用户的方向（2026-12-17 确认）：**自研，但产品上要往 Fleetbase 靠，最终成品和它差不多**；借它的产品思路与模块划分，**不 fork、不复制它的源码**。路线图见 `docs/11-对标Fleetbase路线.md`。

---

## 1. 怎么把它跑起来（Windows / PowerShell）

本机默认 PATH 里没有 node / npm，每条命令前先补 PATH：

```powershell
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
$env:PRISMA_ENGINES_MIRROR="https://registry.npmmirror.com/-/binary/prisma"   # 国内下载 Prisma 引擎用
cd "C:\Users\Anji\Desktop\项目1"

npm install                 # 首次
npx prisma migrate deploy   # 把 prisma/migrations 应用到 prisma/dev.db（首次 / 换机器）
npx prisma db seed          # 恢复演示数据（见第 3 节），可反复执行
npm run dev                 # http://localhost:3000
```

其他命令：

| 命令 | 作用 |
|---|---|
| `npm run typecheck` | `tsc --noEmit`，提交前必须通过 |
| `npm run lint` | ESLint，提交前必须通过 |
| `npm run build` | 生产构建（部署相关，目前没怎么用） |
| `npx prisma studio` | 图形化看数据库（可选） |
| `npx prisma migrate dev --name xxx` | 改了 `prisma/schema.prisma` 后建新迁移（会占用引擎 DLL，先停 dev server 再 `prisma generate` 可避免 EPERM） |

说明：

- `.env` 只有 `DATABASE_URL="file:./dev.db"`（不提交到 Git；`.env.example` 是模板）。
- 数据库文件是 `prisma/dev.db`（也不提交），**换机器后 `migrate deploy` + `db seed` 就能还原**。
- `npm run dev` 是长驻进程：在 agent 里用后台 shell 启动；**环境重启时后台 dev server 会被取消，需要重新启动**（`Invoke-WebRequest http://localhost:3000/login` 返回 200 即已就绪）。
- `next dev` 会自动维护根目录 `AGENTS.md`（Next 16 的规则提示），不要删它的标记块。

---

## 2. 演示账号 & 种子数据

`prisma/seed.mjs`（`npx prisma db seed`）是幂等的：每次执行都会把示例公司（`示例物流有限公司`）的 2 辆车、6 条示例订单恢复成下表状态；**用户自己新建的订单（0007 起）和注册的账号不会被删**。

| 账号 | 密码 | 角色 | 说明 |
|---|---|---|---|
| `anji@demo.com` | `demo1234` | owner（老板） | 安吉，示例物流有限公司 |
| `zhang@demo.com` | `demo1234` | dispatcher（调度） | 张调度，同上 |
| `li@demo.com` | `demo1234` | driver（司机） | 李司机，同上；只能看到派给自己的单 |
| `test-owner@example.com` | `test12345` | owner | 测试老板，另一家公司「安吉测试物流」（没有车、没有司机，用来验跨公司隔离） |

> `you@company.com`（安吉同城配送）是早期注册测试留下的账号，无数据，不影响。

示例车辆：`浙E8K521`（厢式货车，载重 2000）、`浙E6T902`（面包车，载重 800）。

| 单号 `YC-20261217-…` | 状态 | 派给谁 | 用途 |
|---|---|---|---|
| `0001` | `created` 待处理 | 未派单 | 与 0006 一起多选批量派单演示 |
| `0002` | `assigned` 已派单 | 李司机 · 浙E8K521 | 改派演示 / 司机「开始运输」 |
| `0003` | `in_transit` 运输中 | 李司机 · 浙E6T902 | 司机「确认送达」；不可派单 |
| `0004` | `delivered` 已送达 | 李司机 · 浙E8K521 | 已完成示例 |
| `0005` | `cancelled` 已取消 | 未派单 | 司机看不到 |
| `0006` | `created` 待处理 | 未派单 | 第二张待处理单 |

演示状态下的准确数字：订单 6 张、动态 13 条、司机 1 名（李司机）、车 2 辆；派单页页签「待派单 2」「改派 1」。李司机看到 0002、0003、0004。

**重要**：`prisma/seed.mjs` 只重置 `demoOrders` 列表里的 6 张单，不改 `prisma/schema.prisma`。如果加了别的测试账号 / 测试订单，验完要手工删掉再 `db seed`（本轮已清理干净）。订单 id 是 cuid，会随 seed 变化——用 `orderNo` 或页面 DOM 里的 href 找，不要硬编码 id。

---

## 3. 架构与硬性规则（改代码前必须遵守）

分层（`docs/02-架构与模块.md`、`docs/09-订单模块.md`）：

```
UI（src/app/**/page.tsx, *-form.tsx）
  → Server Action（src/modules/*/actions.ts）
  → Service（src/modules/*/service.ts，业务规则 + 权限）
  → Repository（src/modules/*/repository.ts，唯一碰 Prisma 的地方）
  → Prisma → SQLite
```

1. **Service 第一个参数永远是 `Ctx`**，由 Action 里的 `ctxFromUser(user)` 或页面里的 `ctxFromUser(user)` 得到（`src/lib/ctx.ts`：`userId / orgId / role / userName`）。角色从数据库里的 User 来，不信任表单。
2. **多租户**：Repository 的每个查询都带 `organizationId`；司机查询额外带 `driverId = ctx.userId`，由 Service 的 `scopedDriverId(ctx)` 决定（按角色），用户改不了。跨公司只能得到「订单不存在，或者不属于你的公司」。
3. **权限**（`role` 只有 `owner | dispatcher | driver`）：
   - `owner` / `dispatcher`：建单、派单、改派、取消、开始运输、确认送达、车队管理、进派单页。
   - `driver`：只读自己的订单，只能「开始运输」「确认送达」；不能取消 / 派单；不进车队页和派单页（页面 `redirect("/console")`，导航不显示）；Action / Service 里还有 `assertCanManage` 再拦。
4. **状态机**：规则只在 `src/modules/orders/state-machine.ts`。
   - V2 五态：`created → assigned → in_transit → delivered`；`created / assigned / in_transit` 均可 → `cancelled`。
   - 通用状态按钮（`changeOrderStatus`）不能直接到 `assigned`：`getStatusActionTargets` 过滤掉 `assigned`，`changeOrderStatus` 收到 `to=assigned` 抛 `ASSIGN_REQUIRED`。
   - 只有 `dispatchOrders` 能写 `driverId / vehicleId / assignedAt` 并把状态改成 `assigned`。
5. **错误处理**：Service 抛 `AppError(code, 中文消息, httpStatus)`（`src/lib/errors.ts`）；Action 用 `messageOf(error)` 转成 `{ error: string }` 返回给表单；不要向前端抛英文栈。
6. **模块依赖单向**：`orders → fleet`（订单模块调 `fleetService.listAssignable / getAssignableDriver / getAssignableVehicle`）；`fleet` 不调 `orders`。`iam` 被所有模块用于 `requireUser` / `hashPassword`。
7. **校验**：所有表单输入用 Zod（`src/modules/*/schema.ts`）。空 `<select>` 未选时 `FormData.get` 得到 `null` → 必填文本一律用 `requiredText()`（`z.preprocess` 把 `null` 转空串，再 `.min(1, "中文提示")`）。
8. **页面**：都读 `requireUser()`；需要实时数据的加 `export const dynamic = "force-dynamic"`（项目已关 `cacheComponents`，见 `next.config.ts`）；Action 成功后用 `revalidatePath` 刷新受影响页面。
9. **金额存分**（`amountCents`，整数），页面用 `formatMoney`（`src/lib/format.ts`）显示；时间格式化也在 `format.ts`。

---

## 4. 关键文件地图

```
prisma/
  schema.prisma                         Organization / User / Session / Vehicle / Order / OrderActivity
  seed.mjs                              示例公司 + 2 车 + 6 单 + 动态；幂等
  migrations/
    20261217013324_init                 组织 / 用户
    20261217094500_auth_sessions        Session；邮箱全局唯一
    20261217120000_orders               Order / OrderActivity
    20261217150000_dispatch_fleet       Vehicle；Order.driverId/vehicleId/assignedAt + 索引
src/lib/
  db.ts                                 PrismaClient 单例
  ctx.ts                                Ctx / ctxFromUser
  errors.ts                             AppError
  format.ts                             formatMoney / formatDateTime
src/modules/iam/
  password.ts                           scrypt 加密 / 校验
  session.ts                            Session 创建 / 查询 / 删除
  current-user.ts                       getCurrentUser / requireUser（读 cookie）
  schema.ts / actions.ts                注册 / 登录 / 退出 Server Action 与 Zod 校验
  （注册页、登录页在 src/app/login、src/app/register，都是客户端表单 + useActionState）
src/modules/orders/
  state-machine.ts                      STATUS_LABEL、ALLOWED_TRANSITIONS、canTransition、transitionLabel、isOrderStatus
  schema.ts                             createOrderSchema、changeStatusSchema、dispatchOrdersSchema、listOrdersQuerySchema、requiredText
  repository.ts                         订单 CRUD / 列表 / 统计 / 动态；派单：listOrdersForDispatch、findOrdersForDispatch、
                                        DispatchConflictError、dispatchOrdersBatch
  service.ts                            权限 + 规则：canManageOrders、assertCanManage、scopedDriverId、listOrders、getOrderDetail、
                                        getOrderStats、getStatusActionTargets、createOrder、getDispatchBoard、dispatchOrders、changeOrderStatus
  actions.ts                            createOrderAction、changeOrderStatusAction、dispatchOrdersAction（+ DispatchActionState）
  ui/status-badge.tsx                   5 态配色徽章
src/modules/fleet/
  schema.ts / repository.ts / service.ts / actions.ts    车辆与司机；canManageFleet、listAssignable、getAssignableDriver/Vehicle
src/app/console/
  layout.tsx                            控制台外壳（侧栏 + 顶栏用户信息 + 退出登录表单）
  sidebar-nav.tsx                       客户端导航；接收 showFleet / showDispatch；按「数据 / 调度」分组；usePathname 高亮
  page.tsx                              概览：订单 5 态统计（司机只看自己的）+ 快捷入口
  orders/page.tsx                       订单列表（状态筛选、分页、响应式表格、去派单、新建订单）
  orders/new/page.tsx + new-order-form.tsx
  orders/[id]/page.tsx                  订单详情：订单信息、派单信息（只读 + 去派单页链接）、推进订单（StatusActions）、订单动态时间线
  orders/[id]/status-actions.tsx        推进订单客户端表单（useActionState）
  dispatch/page.tsx                     派单页（服务端）：权限 redirect、getDispatchBoard、?tab / ?order 预选
  dispatch/dispatch-board.tsx           派单工作台（客户端）：多选、司机/车辆、onSubmit + useTransition 调 Action
  fleet/page.tsx + vehicle-form.tsx + driver-form.tsx
src/app/
  page.tsx（落地页）、about/、db-demo/（数据隔离演示页：只显示本公司用户）、login/、register/
docs/
  00-路线图 / 01-环境准备 / 02-架构与模块 / 03-课程表（参考）/ 04-零基础操作手册 / 05-进度 /
  06-项目解剖 / 07-数据库入门 / 08-登录与权限 / 09-订单模块 / 10-派单与车队 / 11-对标Fleetbase路线
```

已删除的旧文件：`src/app/console/orders/[id]/assign-form.tsx`（内嵌单笔派单表单，被 `/console/dispatch` 取代）；`assignOrder` / `assignOrderSchema` / `assignOrderAction` 均已不存在。**如果看到任何文档或代码还提 `assignOrder`，以本交接和 `docs/10` 为准。**

---

## 5. 派单页（当前版本）要点

路由：`/console/dispatch`（老板 / 调度；司机被 `redirect("/console")`）。

- 两个页签：**待派单**（`created`，默认）与 **改派**（`assigned`，`?tab=reassign`）；页签数字来自 `countOrdersByStatus`（准确），列表来自 `listOrdersForDispatch`（`createdAt asc`，各取最多 `DISPATCH_PAGE_LIMIT = 100` 条）。
- 待派单行显示：单号、客户、货物、运费、起终点；改派行额外显示「现在：司机 · 车牌」。
- 表单：第一步勾选订单（每行 `<input type="checkbox" name="orderIds" value={id}>`，受控 `selected` 数组；有全选 / 取消全选；显示「已选 N 单」）；第二步选司机（`select[name=driverId]`）和车辆（`select[name=vehicleId]`）（受控 `driverId / vehicleId`；只列本公司可派的司机与在用车辆；若没有司机或没有在用车辆，显示琥珀色「还没法派单：… 去「车队」添加 →」，不渲染下拉和提交按钮）。
- 提交逻辑（**关键，不要改回 `<form action>`**）：

```tsx
const [state, setState] = useState<DispatchActionState>(null);
const [pending, startTransition] = useTransition();
const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  startTransition(async () => {
    const result = await dispatchOrdersAction(state, formData);
    if (result && "ok" in result) setSelected([]);   // 只有成功才清空勾选；司机/车辆保留
    setState(result);
  });
};
```

  React 19 的 `<form action={...}>` 会在 action 结束后自动 reset 表单，校验失败时用户刚选的司机/车辆会被清空——所以改成了手动 `onSubmit`。
- 成功：绿字「已派单 N 单给 司机名 · 车牌」/「已改派 N 单给 …」；失败：红字中文错误，勾选与下拉保留。
- Server Action `dispatchOrdersAction`（`orders/actions.ts`）：`formData.getAll("orderIds")` + `driverId` + `vehicleId` → `dispatchOrdersSchema.safeParse` → `service.dispatchOrders(ctx, data)` → `revalidatePath` 派单页 / 订单列表 / 概览 / 每个被派订单详情 → 返回 `{ ok }` 或 `{ error }`。
- Service `dispatchOrders`（`orders/service.ts`）的检查顺序：
  1. `assertCanManage`；
  2. 去重 `orderIds`（空 → 「请先勾选要派单的订单」）；
  3. `findOrdersForDispatch({ orgId, ids })`，条数不一致 → 「选中的订单里有不存在的、或者不属于你的公司，请刷新页面重选」（404）；
  4. 有状态既非 `created` 也非 `assigned` → 「选中的订单里有「X」状态的，只有待处理、已派单的订单可以派」（409）——**先查这一条，再查混选**；
  5. 同时存在 `created` 与 `assigned` → 「一次不能混选「待处理」和「已派单」的订单，请分开派」（400）；
  6. `getAssignableDriver` / `getAssignableVehicle` → 分别报「请选择本公司的司机」「请选择本公司在用的车辆」；
  7. `repo.dispatchOrdersBatch`：一个 `db.$transaction` 里 `updateMany({ where: { id: { in }, organizationId, status: fromStatus }, data: { status: "assigned", driverId, vehicleId, assignedAt } })`；`updated.count !== orderIds.length` → `throw new DispatchConflictError()`（事务回滚）→ Service 转 `AppError("STATUS_CONFLICT", "有订单的状态刚刚被别人改过，请刷新页面重试（这一批都没有改动）", 409)`；成功则 `createMany` 给每个 orderId 写一条 `OrderActivity(type="assigned", fromStatus, toStatus="assigned", note="司机名 · 车牌", actorId)`；
  8. 返回 `{ count, driverName, plateNo, reassign }`。
- 详情页跳转预选（`dispatch/page.tsx`）：`?order=<id>` 若在 `board.assigned` → `tab="reassign"` 且预选该单；若在 `board.pending` → `tab="pending"` 且预选；否则忽略（不报错）。订单详情的「派单信息」卡片里：`assigned` 显示「去派单页改派 →」(`/console/dispatch?tab=reassign&order=<id>`)，`created` 显示「去派单页派单 →」(`/console/dispatch?order=<id>`)；其他状态不显示按钮。详情页动态的 `assigned` 记录按 `fromStatus` 显示「派单：note」或「重新派单：note」。
- 允许一个司机同时拿多单、同一辆车被多单使用（目前不校验时间冲突）。

---

## 6. 实测记录（本轮已完成，可复现）

完整表格见 `docs/10-派单与车队.md` 第九节。摘要：

- **待派单**：初始「待派单 2 / 改派 1」、列表 0001 + 0006、司机下拉仅李司机、车辆下拉 2 辆；0 单提交 →「请先勾选要派单的订单」且司机/车辆保留；未选司机 →「请选择司机」且勾选/车辆保留；隐藏字段伪造订单 id → 归属错误；混入 0002（已派单）→ 混选错误；混入 0003（运输中）→ 状态错误；注入伪造司机 →「请选择本公司的司机」（勾选/车辆保留）；注入伪造车辆 →「请选择本公司在用的车辆」（勾选/司机保留）；勾 2 单 + 李司机 + 浙E8K521 →「已派单 2 单给 李司机 · 浙E8K521」，页面变空态并带成功提示，页签变「待派单 0 / 改派 3」。
- **改派**（临时建了王师傅账号 / 浙E6T902 作为第二组）：伪造成订单 id → 归属错误且勾选/王师傅/浙E6T902 保留；正常改派 0001 + 0006 →「已改派 2 单给 王师傅 · 浙E6T902」，行内「现在」立刻更新；0001 详情显示王师傅 / 浙E6T902、动态两条 `assigned`（先「派单：李司机 · 浙E8K521」再「重新派单：王师傅 · 浙E6T902」）、无内嵌表单、有「去派单页改派 →」；点击后到 `?tab=reassign&order=<id>` 且该单已勾选（已选 1 单）。
- **待处理详情跳转**：`去派单页派单 →` → `/console/dispatch?order=<id>`，0001 已勾选，按钮「确认派单（1 单）」。
- **司机**（李司机）：导航无车队/派单；访问 `/console/dispatch` 被送回 `/console`；订单只有 0002/0003/0004；打开派给别人的单显示「订单不存在，或者没有派给你」。
- **跨公司**（测试老板）：派单页 0 / 0 空态；`?order=<别家订单>` 被忽略；别家订单详情被拦；从空态「去新建订单」建一单后回派单页：待派单 1，右侧「还没法派单：还没有司机账号、车队里还没有在用的车辆。去「车队」添加 →」。
- **收尾**：测试账号 / 订单 / 改派结果全部清理，`npx prisma db seed` 后核对：6 单（0001、0006 created；其余按表）、李司机唯一司机、2 车、13 条动态，无孤儿动态。
- 截图（用户可看）：`C:\Users\Anji\Pictures\Screenshots\派单页-待派单.jpeg`、`派单页-从详情跳转预选.jpeg`、`派单页-另一家公司还没法派单.jpeg`。

**自己再验一遍时的小抄**（浏览器工具 / Playwright / 手点都适用）：

- 不勾订单直接提交、只选司机不选车辆、只选车辆不选司机、伪造下拉值、往表单里 `appendChild` 一个 `input[name=orderIds]` 的隐藏字段（假 id / 别家公司 id / `assigned` id / `in_transit` id）。
- 页面上有多个 `<form>`（侧边栏退出登录也是表单）：脚本里要选 `[...document.querySelectorAll("form")].find(f => f.querySelector('select[name="driverId"]'))`；提交按钮是文字匹配 `/确认(派单|改派)/` 的 `button[type="submit"]`（表单里第一个按钮是「全选」）；「去派单页…」链接按文字找（侧边栏的「派单」链接也匹配 `/console/dispatch` 前缀）。
- 受控下拉用原生 setter + `change` 事件；复选框直接 `.click()`。
- 浏览器 agent 的标签页在会话重启后会丢：把「打开标签页 → 操作 → 断言」放在同一次工具调用里；截图后用 `files.list` / `files.get` 取路径再复制到 `C:\Users\Anji\Pictures\Screenshots`。

---

## 7. 踩过的坑（省得再踩）

1. **React 19 `<form action>` 自动重置表单** → 派单页改用手动 `onSubmit` + `useTransition`；其他表单（新建订单、车队、推进订单）用 `useActionState` + `<form action>` 暂时没问题，但若发现"失败后输入被清空"，原因就是这个。
2. **空 `<select>` 的 `FormData.get` 返回 `null`** → `requiredText()` 用 `z.preprocess`。
3. **Windows 上 `prisma generate` 报 EPERM**：引擎 DLL 被运行中的 dev server / Studio 占用 → 先停掉占 3000 / 5555 端口的 node 进程再 generate。
4. **Prisma 版本**：npm 的 `latest` 指向 Prisma 8 RC，和客户端不匹配 → 固定 6.x（`^6.19.3`）。
5. **Next 16**：`cacheComponents` 已关闭（后台系统全是动态数据），不要重新打开；开着的后果是查库页面需要 `instant = false` 且不能 `export const dynamic`。先读 `node_modules/next/dist/docs/` 再写 Next 特有 API。`next dev` 会重写根目录 `AGENTS.md` 的标记块，别删。
6. **`useEffect` 里 setState 被 ESLint（react-hooks/set-state-in-effect）拦** → 派单成功清空勾选改为在 action 返回后直接 `setSelected([])`。
7. **视图宽度**：本机浏览器实测常见 800~1000px；侧栏 `w-52 lg:w-60`、主区 `p-5 lg:p-8`，订单表 `table-fixed min-w-[540px]`；新增页面注意在 800px 不横向溢出。
8. **中文在 PowerShell / 终端里经常乱码**：判断以页面 DOM、英文标记或 DB 查询结果为准；`git` 等命令输出可加 `chcp 65001` 或忽略。
9. **agent 的 PATH**：新开的 shell 里没有 node/npm，先执行第 1 节的 `$env:Path = ...`。
10. **旧测试残留**：本轮清掉了王师傅账号、`浙A12345`、测试公司的车和订单、另一家公司的「测试客户」订单；以后做验收请用后即删并 `db seed`。

---

## 8. 待办 / 下一步（按优先级）

1. **读 `docs/11-对标Fleetbase路线.md`**：里面是分阶段的补齐清单。短期建议先做「阶段 2.5 派单主线做扎实」：派单页分页 / 搜索（现在最多显示 100 条，页签数字却可能更大，**这是个已知的小不一致**）、订单搜索 / 按客户筛选、批量取消。
2. 然后按用户兴趣选：**司机端 PWA（状态节点 + 拍照签收）** 或 **仓储库存**（导航里「仓储（下一步）」还是灰的）或 **部署上线（Vercel + Neon）**。
3. 每个新切片沿用节奏：写代码 → `npm run typecheck` + `npm run lint` → 浏览器实测（正常路径 + 伪造 / 跨公司 / 越权）→ 更新 `docs/`（新的文档或 `docs/05-进度.md`）→ `git add -A && git commit && git push`。
4. 可留意的技术债：`getDispatchBoard` 两个列表最多 100 条（可分页 / 加载更多）；`dispatch/page.tsx` 的页签高亮只是简单样式切换；`fleet/page.tsx` 还不能停用 / 编辑车辆；`db-demo` 是早期演示页可以忽略；无自动化测试（验收全靠浏览器脚本，考虑以后加 Playwright）。

---

## 9. 给下一个 AI 的协作约定（来自用户偏好）

- **语言**：全中文；对用户讲"成人话"——这个功能在哪、做什么、为什么这样设计，少堆术语。
- **教学节奏**：你写代码 → 用大白话讲解位置与作用 → 可以留一处让用户自己改来验证；每步保持可运行、可演示。
- **用户零基础**：不要假设他会命令行、Git、React；给操作步骤要具体到点哪里 / 复制什么。把「改哪个文件、改成什么、保存后看哪里」讲清楚。
- **截图**：用户看不到你截图画面里的内容，需要给用户看的截图保存到 `C:\Users\Anji\Pictures\Screenshots`（用中文文件名）并在回复里写路径；能用文字复述页面内容就复述。
- **解释方式**：先结论后原因；重要的设计取舍讲清"不这样会怎样"。
- **确认后动手**：涉及方向性变化（比如要不要 fork Fleetbase、要不要改导航结构）先给建议和选项，用户确认后再大改；用户要求"继续生成，我喊停才停"时，按计划一路做完并汇报，不要每步都停下来问。
- **提交**：完成一个切片后 `git add -A`、写规范的中文 commit（如 `feat(dispatch): …` / `fix(...)` / `docs(...)`）、push 到 `origin main`；用户会自己看 GitHub。
- **回答里给自检题**：每个切片结束时给几个"能答出来就过了"的问题，帮用户确认自己真的懂了。
