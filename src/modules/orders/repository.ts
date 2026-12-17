import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { OrderStatus } from "./state-machine";

// Repository 层：只负责跟数据库打交道。
// 规矩：这里每个函数都要求传 orgId，没有"查全部"的口子。
// 业务规则（能不能改、改成什么）不在这里，在 service.ts。

export const ORDER_PAGE_SIZE = 20;

export async function listOrders(params: {
  orgId: string;
  // 司机只能看派给自己的单：由 Service 按登录身份决定传不传
  driverId?: string;
  status: OrderStatus | "all";
  // 关键词：单号 / 客户名 / 货物名，任一包含就算命中；空串 = 不搜
  q?: string;
  // 客户名精确筛选（"按客户看"）；空串 = 不筛
  customer?: string;
  // 优先级精确筛选（normal / urgent / high）；undefined = 不筛
  priority?: "normal" | "urgent" | "high";
  page: number;
}) {
  const q = params.q?.trim() ?? "";
  const customer = params.customer?.trim() ?? "";

  const where = {
    organizationId: params.orgId,
    ...(params.driverId ? { driverId: params.driverId } : {}),
    ...(params.status === "all" ? {} : { status: params.status }),
    ...(customer ? { customerName: customer } : {}),
    ...(params.priority ? { priority: params.priority } : {}),
    ...(q
      ? {
          OR: [
            { orderNo: { contains: q } },
            { customerName: { contains: q } },
            { cargoName: { contains: q } },
          ],
        }
      : {}),
  };

  // 排序：特急 / 加急的排前面（按 priority 字符串 desc：urgent > normal、high > urgent），
  // 同优先级再按创建时间从新到旧。对标 IDTMS：加急单先派。
  const [items, total] = await db.$transaction([
    db.order.findMany({
      where,
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      skip: (params.page - 1) * ORDER_PAGE_SIZE,
      take: ORDER_PAGE_SIZE, // 必须分页，不能一次把整张表拉出来
      include: {
        createdBy: { select: { name: true } },
        vehicle: { select: { plateNo: true } },
      },
    }),
    db.order.count({ where }),
  ]);

  return { items, total, pageSize: ORDER_PAGE_SIZE };
}

export async function findOrderDetail(params: {
  orgId: string;
  id: string;
  driverId?: string;
}) {
  // 用 findFirst + organizationId，而不是 findUnique({ where: { id } })：
  // 别人拿到我们公司的订单 id 也查不到，因为组织对不上。
  // 司机再加一层 driverId 条件：不是派给自己的单，同样查不到。
  return db.order.findFirst({
    where: {
      id: params.id,
      organizationId: params.orgId,
      ...(params.driverId ? { driverId: params.driverId } : {}),
    },
    include: {
      createdBy: { select: { name: true } },
      driver: { select: { id: true, name: true, email: true } },
      vehicle: { select: { id: true, plateNo: true, vehicleType: true } },
      activities: {
        orderBy: { createdAt: "desc" },
        include: { actor: { select: { name: true } } },
      },
    },
  });
}

// 今天的第几单：查当天已有多少单，+1。
// 格式 YC-20261217-0001
export async function nextOrderNoForDay(params: { orgId: string; dateStr: string }) {
  const prefix = `YC-${params.dateStr}-`;
  const count = await db.order.count({
    where: { organizationId: params.orgId, orderNo: { startsWith: prefix } },
  });
  return `${prefix}${String(count + 1).padStart(4, "0")}`;
}

export type CreateOrderData = {
  orgId: string;
  orderNo: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  cargoName: string;
  cargoWeightKg?: number;
  originAddress: string;
  destAddress: string;
  amountCents?: number;
  remark?: string;
  dueAt?: Date;
  priority?: string;
  originLat?: number;
  originLng?: number;
  destLat?: number;
  destLng?: number;
  actorId: string;
};

export async function createOrderWithActivity(data: CreateOrderData) {
  // 事务：订单和"创建了订单"这条动态，要么都写进去，要么都不写
  return db.$transaction(async (tx) => {
    const order = await tx.order.create({
      data: {
        organizationId: data.orgId,
        orderNo: data.orderNo,
        customerName: data.customerName,
        customerPhone: data.customerPhone,
        customerId: data.customerId,
        cargoName: data.cargoName,
        cargoWeightKg: data.cargoWeightKg,
        originAddress: data.originAddress,
        destAddress: data.destAddress,
        amountCents: data.amountCents,
        remark: data.remark,
        dueAt: data.dueAt,
        priority: data.priority ?? "normal",
        originLat: data.originLat,
        originLng: data.originLng,
        destLat: data.destLat,
        destLng: data.destLng,
        createdById: data.actorId,
      },
    });

    await tx.orderActivity.create({
      data: {
        organizationId: data.orgId,
        orderId: order.id,
        type: "created",
        toStatus: "created",
        actorId: data.actorId,
      },
    });

    return order;
  });
}

export async function applyStatusChange(params: {
  orgId: string;
  orderId: string;
  fromStatus: string;
  toStatus: string;
  actorId: string;
  note?: string;
}) {
  return db.$transaction(async (tx) => {
    // where 里带上"旧状态"：两个调度同时点"开始运输"，只有一个能改成功。
    // 返回 count = 0 说明状态已经被别人改过了。
    const updated = await tx.order.updateMany({
      where: {
        id: params.orderId,
        organizationId: params.orgId,
        status: params.fromStatus,
      },
      // 送达时记一次送达时间，看板「今日送达」和详情页都靠它
      data: {
        status: params.toStatus,
        ...(params.toStatus === "delivered" ? { deliveredAt: new Date() } : {}),
      },
    });

    if (updated.count === 0) return null;

    // 送达时自动扣库存：按订单的货物名去库存表里找匹配的货，找到就扣（扣不动就不扣，送达不被库存挡住）
    if (params.toStatus === "delivered") {
      await deductInventoryForOrder(tx, params.orgId, params.orderId, params.actorId);
    }

    await tx.orderActivity.create({
      data: {
        organizationId: params.orgId,
        orderId: params.orderId,
        type: "status_changed",
        fromStatus: params.fromStatus,
        toStatus: params.toStatus,
        note: params.note ?? null,
        actorId: params.actorId,
      },
    });

    return tx.order.findFirst({
      where: { id: params.orderId, organizationId: params.orgId },
    });
  });
}

// 派单页的候选订单：只查本公司、指定状态，按创建时间从早到晚（先来的先派）
// 分页 + 搜索：原来的"只取前 100 条"会让列表条数和页签上的数字对不上，改成真分页
export const DISPATCH_PAGE_SIZE = 50;

export async function listOrdersForDispatch(params: {
  orgId: string;
  status: "created" | "assigned";
  q?: string; // 单号 / 客户 / 货物，空串 = 不搜
  page: number;
}) {
  const q = params.q?.trim() ?? "";
  const where = {
    organizationId: params.orgId,
    status: params.status,
    ...(q
      ? {
          OR: [
            { orderNo: { contains: q } },
            { customerName: { contains: q } },
            { cargoName: { contains: q } },
          ],
        }
      : {}),
  };

  const [items, total] = await db.$transaction([
    db.order.findMany({
      where,
      orderBy: { createdAt: "asc" },
      skip: (params.page - 1) * DISPATCH_PAGE_SIZE,
      take: DISPATCH_PAGE_SIZE,
      include: {
        driver: { select: { name: true } },
        vehicle: { select: { plateNo: true, vehicleType: true } },
      },
    }),
    db.order.count({ where }),
  ]);

  return { items, total, pageSize: DISPATCH_PAGE_SIZE };
}

// 只取 id 和状态：Service 用来确认"选中的每一单都在本公司、且都能派"
export async function findOrdersForDispatch(params: { orgId: string; ids: string[] }) {
  return db.order.findMany({
    where: { organizationId: params.orgId, id: { in: params.ids } },
    select: { id: true, orderNo: true, status: true, driverId: true },
  });
}

// 在事务里抛出它 → Prisma 会把整个事务回滚（这一批一单都不改），Service 再翻译成中文提示
export class DispatchConflictError extends Error {}

// 批量派单 / 改派：一批订单在同一事务里一起改状态、写司机和车辆、各记一条动态。
// 只要有一单在提交前刚被别人改过状态（updateMany 改到的条数对不上），整批回滚。
export async function dispatchOrdersBatch(params: {
  orgId: string;
  orderIds: string[];
  fromStatus: "created" | "assigned";
  driverId: string;
  vehicleId: string;
  actorId: string;
  summary: string; // 例如 "李司机 · 浙E8K521"，记进每单的动态里
}) {
  return db.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: {
        id: { in: params.orderIds },
        organizationId: params.orgId,
        // 带上旧状态做乐观并发保护：期间但凡有一单被改过，改到的条数就会少
        status: params.fromStatus,
      },
      data: {
        status: "assigned",
        driverId: params.driverId,
        vehicleId: params.vehicleId,
        assignedAt: new Date(),
      },
    });

    if (updated.count !== params.orderIds.length) {
      throw new DispatchConflictError();
    }

    // 一单一条动态：保留每张订单自己的时间线；备注存当时的"司机名 · 车牌"快照
    await tx.orderActivity.createMany({
      data: params.orderIds.map((orderId) => ({
        organizationId: params.orgId,
        orderId,
        type: "assigned",
        fromStatus: params.fromStatus,
        toStatus: "assigned",
        note: params.summary,
        actorId: params.actorId,
      })),
    });

    // 把被改的订单查出来：Service 用新司机 / 旧司机决定给谁发通知
    // （旧司机由调用方在派单前查到并传进来：oldDriverById）
    const changed = await tx.order.findMany({
      where: { id: { in: params.orderIds }, organizationId: params.orgId },
      select: { id: true, orderNo: true, driverId: true },
    });

    return { count: updated.count, changed };
  });
}

// ===== 签收照片 =====
export async function updateProofPhoto(params: {
  orgId: string;
  orderId: string;
  photoUrl: string;
}) {
  return db.order.updateMany({
    where: { id: params.orderId, organizationId: params.orgId },
    data: { proofPhotoUrl: params.photoUrl },
  });
}

// 收款状态（账务）：和订单状态分开——送达 ≠ 已收款。
// 只记一笔「已收 / 未收」，不接线上支付；paid 时顺手记收款时间。
// 登记已收款时，如果这一单有司机且运费 > 0，再在同一事务里给司机记一笔收入：
//   platformFee = 运费 × 10%（四舍五入到分），driverCents = 运费 - platformFee。
//   同一单只记一次（DriverPayout.orderId 唯一），重复点收款不会重复记账。
export async function updatePaymentStatus(params: {
  orgId: string;
  orderId: string;
  paid: boolean;
}) {
  return db.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: params.orderId, organizationId: params.orgId },
      data: {
        paymentStatus: params.paid ? "paid" : "unpaid",
        paidAt: params.paid ? new Date() : null,
      },
    });
    if (updated.count === 0 || !params.paid) return updated;

    const order = await tx.order.findFirst({
      where: { id: params.orderId, organizationId: params.orgId },
      select: { id: true, driverId: true, amountCents: true },
    });
    if (!order || !order.driverId || !order.amountCents || order.amountCents <= 0) {
      return updated;
    }

    const platformFeeCents = Math.round(order.amountCents * 0.1);
    const driverCents = order.amountCents - platformFeeCents;
    // 已经有这笔记录了就别插（upsert 用唯一键兜底）
    await tx.driverPayout.upsert({
      where: {
        organizationId_orderId: { organizationId: params.orgId, orderId: order.id },
      },
      update: {},
      create: {
        organizationId: params.orgId,
        driverId: order.driverId,
        orderId: order.id,
        freightCents: order.amountCents,
        platformFeeCents,
        driverCents,
      },
    });
    return updated;
  });
}

export async function countOrdersByStatus(params: { orgId: string; driverId?: string }) {
  return db.order.groupBy({
    by: ["status"],
    where: {
      organizationId: params.orgId,
      ...(params.driverId ? { driverId: params.driverId } : {}),
    },
    _count: { _all: true },
  });
}

// ===== 批量取消 =====
// 只取 id 和状态：Service 用来确认"选中的每一单都在本公司、且都能取消"
export async function findOrdersForCancel(params: { orgId: string; ids: string[] }) {
  return db.order.findMany({
    where: { organizationId: params.orgId, id: { in: params.ids } },
    select: { id: true, status: true, cargoName: true },
  });
}

// 取消时要把这一单扣过的库存还回去：先在库存表里找「关联订单 = 这一单」的出库流水，
// 再按货物累加回来（同一单可能出过多种货 / 多次出库）。
// 返回每个货物要还多少（itemId → 数量），没有出过库的就是空 Map。
export async function findStockToRestore(params: { orgId: string; orderIds: string[] }) {
  const rows = await db.stockMovement.findMany({
    where: {
      organizationId: params.orgId,
      orderId: { in: params.orderIds },
      type: "out",
    },
    select: { itemId: true, quantity: true, orderId: true },
  });
  const byOrder = new Map<string, Map<string, number>>();
  for (const r of rows) {
    if (!r.orderId) continue;
    const m = byOrder.get(r.orderId) ?? new Map<string, number>();
    m.set(r.itemId, (m.get(r.itemId) ?? 0) + r.quantity);
    byOrder.set(r.orderId, m);
  }
  // 同一单同一货物的流水可能有多条（quantity 都是负数），取绝对值后的合计
  for (const m of byOrder.values()) {
    for (const [itemId, q] of m) m.set(itemId, -q);
  }
  return byOrder;
}

// 在事务里抛出它 → 整批回滚（这一批一单都不改），Service 再翻译成中文提示
export class CancelConflictError extends Error {}

// 送达时扣库存（内部用，必须传事务 tx）：
// 订单里只有货物文字（如「瓶装饮料 20 箱」），没有 SKU 字段。这里按名字里的数字找匹配的库存条目：
// 货物名和库存名互相包含就算匹配，取名字里第一个数字当数量，库存够才扣。
// 匹配不到、没数字、库存不够：都不报错、不扣 —— 「送达」是业务事实，不能被库存表卡住，
// 库存不够的情况留给调度在仓储页手动调整。
async function deductInventoryForOrder(
  tx: Prisma.TransactionClient,
  orgId: string,
  orderId: string,
  actorId: string,
) {
  const order = await tx.order.findFirst({
    where: { id: orderId, organizationId: orgId },
    select: { cargoName: true },
  });
  if (!order) return;

  // 数量：优先取「数字 + 单位」里那个数字（「瓶装水 550ml 20 箱」→ 20 而不是 550）；
  // 没有能对上的单位就退回 cargoName 里的第一个数字。单位表来自库存条目的 unit。
  const items = await tx.inventoryItem.findMany({
    where: { organizationId: orgId },
  });
  const unitSet = new Set(items.map((i) => i.unit).filter(Boolean));
  let qty: number | null = null;
  for (const m of order.cargoName.matchAll(/(\d+)\s*([^\d\s]+)/g)) {
    const n = Number.parseInt(m[1]!, 10);
    const tail = m[2]!;
    // 把「20箱」拆成数字 20 + 单位「箱」；单位的判断看整段里的非数字部分
    const unit = tail.replace(/\d.*$/, "");
    if (unitSet.has(unit) && n > 0) {
      qty = n;
      break;
    }
  }
  if (qty == null) {
    const m = order.cargoName.match(/\d+/);
    qty = m ? Number.parseInt(m[0], 10) : null;
  }
  if (!qty || qty <= 0) return;

  const enough = items.filter((i) => i.quantity >= qty);
  // 匹配顺序：① 货物名/库存名互相包含；② 单位一致 + 名称前两个字一致；③ 名称前两个字一致
  let hit = enough.find(
    (i) => order.cargoName.includes(i.name) || i.name.includes(order.cargoName),
  );
  if (!hit) {
    const rest = order.cargoName.replace(/\d+\s*/, "").trim();
    hit = enough.find(
      (i) =>
        i.unit.length > 0 &&
        (order.cargoName.includes(i.unit) || rest.startsWith(i.unit)) &&
        i.name.slice(0, 2) === rest.slice(0, 2),
    );
  }
  if (!hit) {
    const head = order.cargoName.replace(/\d+\s*/, "").trim().slice(0, 2);
    if (head.length >= 2) hit = enough.find((i) => i.name.startsWith(head));
  }
  if (!hit) return;

  const updated = await tx.inventoryItem.updateMany({
    where: { id: hit.id, organizationId: orgId, quantity: { gte: qty } },
    data: { quantity: { decrement: qty } },
  });
  if (updated.count === 0) return;

  await tx.stockMovement.create({
    data: {
      organizationId: orgId,
      itemId: hit.id,
      warehouseId: hit.warehouseId,
      type: "out",
      quantity: -qty,
      reason: "订单送达自动扣减",
      orderId,
      actorId,
    },
  });
}

// 批量取消：一批订单在同一事务里一起改成 cancelled，各记一条动态。
// 只要有一单在提交前刚被别人改过（状态不在"可取消"的旧状态里、改到的条数对不上），整批回滚。
export async function cancelOrdersBatch(params: {
  orgId: string;
  orderIds: string[];
  orders: { id: string; status: string }[]; // 提交前查到的每单旧状态，用来把 fromStatus 写进各自动态
  cancellableStatuses: string[];
  actorId: string;
  // 取消原因（对标 IDTMS 的取消原因）：写进每一单的动态备注里，不改变订单字段
  reason?: string;
}) {
  return db.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: {
        id: { in: params.orderIds },
        organizationId: params.orgId,
        // 乐观并发保护：只有状态还在"可取消"里的单才会被改到；其他情况改到的条数会少
        status: { in: params.cancellableStatuses },
      },
      data: { status: "cancelled" },
    });

    if (updated.count !== params.orderIds.length) {
      throw new CancelConflictError();
    }

    const statusById = new Map(params.orders.map((o) => [o.id, o.status]));
    await tx.orderActivity.createMany({
      data: params.orderIds.map((orderId) => ({
        organizationId: params.orgId,
        orderId,
        type: "status_changed",
        fromStatus: statusById.get(orderId) ?? null,
        toStatus: "cancelled",
        note: params.reason ? `取消原因：${params.reason}` : null,
        actorId: params.actorId,
      })),
    });

    // 回补库存：这一单之前出库扣过的货，取消时按原数加回来（同一事务里一起成功 / 失败）
    const outRows = await tx.stockMovement.findMany({
      where: {
        organizationId: params.orgId,
        orderId: { in: params.orderIds },
        type: "out",
      },
      select: { itemId: true, quantity: true, orderId: true },
    });
    // 按「订单 + 货物」合并：同一单同一货物可能分几次出库，每条 quantity 是负数，取反后相加
    const restore = new Map<string, { orderId: string; itemId: string; qty: number }>();
    for (const r of outRows) {
      if (!r.orderId) continue;
      const key = r.orderId + "|" + r.itemId;
      const cur = restore.get(key) ?? { orderId: r.orderId, itemId: r.itemId, qty: 0 };
      cur.qty += -r.quantity;
      restore.set(key, cur);
    }
    for (const { orderId, itemId, qty } of restore.values()) {
      if (qty <= 0) continue;
      await tx.inventoryItem.updateMany({
        where: { id: itemId, organizationId: params.orgId },
        data: { quantity: { increment: qty } },
      });
      const item = await tx.inventoryItem.findUnique({ where: { id: itemId } });
      if (!item) continue;
      await tx.stockMovement.create({
        data: {
          organizationId: params.orgId,
          itemId,
          warehouseId: item.warehouseId,
          type: "adjust", // 流水上能看到「取消订单回补」
          quantity: qty,
          reason: "取消订单回补库存",
          orderId,
          actorId: params.actorId,
        },
      });
    }

    const changed = await tx.order.findMany({
      where: { id: { in: params.orderIds }, organizationId: params.orgId },
      select: { id: true, orderNo: true },
    });

    return { count: updated.count, changed };
  });
}

// ===== 调度看板 =====
// 今日送达数：deliveredAt 落在今天 0 点之后
export async function countDeliveredSince(params: { orgId: string; since: Date }) {
  return db.order.count({
    where: {
      organizationId: params.orgId,
      status: "delivered",
      deliveredAt: { gte: params.since },
    },
  });
}

// 在途订单（已派单 / 运输中 / 已装车 / 到达卸货点）带坐标，给调度看板画点
export async function listActiveOrdersWithCoords(orgId: string) {
  return db.order.findMany({
    where: {
      organizationId: orgId,
      status: { in: ["assigned", "in_transit", "loaded", "arriving"] },
    },
    select: {
      id: true,
      orderNo: true,
      status: true,
      originAddress: true,
      destAddress: true,
      originLat: true,
      originLng: true,
      destLat: true,
      destLng: true,
      driverId: true,
      dueAt: true,
    },
    take: 100,
  });
}

// 超时未送达：有要求送达时间、已过时、状态还没到 delivered / cancelled
export async function listOverdueOrders(orgId: string, now: Date) {
  return db.order.findMany({
    where: {
      organizationId: orgId,
      dueAt: { lt: now, not: null },
      status: { in: ["created", "assigned", "in_transit", "loaded", "arriving"] },
    },
    select: {
      id: true,
      orderNo: true,
      status: true,
      customerName: true,
      dueAt: true,
      driver: { select: { name: true } },
    },
    orderBy: { dueAt: "asc" },
    take: 50,
  });
}

// 已经就同一单发过超时提醒吗（避免看板刷新一次就发一遍）
export async function hasOverdueReminder(orgId: string, userId: string, orderNo: string) {
  const hit = await db.notification.findFirst({
    where: {
      organizationId: orgId,
      userId,
      link: { contains: `orderNo=${orderNo}` },
      title: { startsWith: "订单超时" },
    },
    select: { id: true },
  });
  return !!hit;
}

// 在途订单的去重司机数（调度看板「在途车辆」）
export async function countActiveDrivers(orgId: string) {
  const rows = await db.order.findMany({
    where: {
      organizationId: orgId,
      status: { in: ["assigned", "in_transit", "loaded", "arriving"] },
      driverId: { not: null },
    },
    select: { driverId: true },
    distinct: ["driverId"],
  });
  return rows.length;
}

// 推荐司机用：每位司机手上有几单还没送达（assigned / in_transit / loaded / arriving）
export async function countActiveOrdersByDriver(orgId: string) {
  const rows = await db.order.groupBy({
    by: ["driverId"],
    where: {
      organizationId: orgId,
      status: { in: ["assigned", "in_transit", "loaded", "arriving"] },
      driverId: { not: null },
    },
    _count: { _all: true },
  });
  const map = new Map<string, number>();
  for (const r of rows) if (r.driverId) map.set(r.driverId, r._count._all);
  return map;
}

// 推荐司机用：每位司机最近一次派单开的是哪辆车（按 assignedAt / createdAt 倒序取第一条）
export async function latestVehicleByDriver(orgId: string) {
  const rows = await db.order.findMany({
    where: {
      organizationId: orgId,
      driverId: { not: null },
      vehicleId: { not: null },
    },
    orderBy: { createdAt: "desc" },
    select: { driverId: true, vehicle: { select: { capacityKg: true } } },
  });
  const map = new Map<string, number | null>();
  for (const r of rows) {
    if (!r.driverId || map.has(r.driverId)) continue;
    map.set(r.driverId, r.vehicle?.capacityKg ?? null);
  }
  return map;
}

// 概览页「最近操作记录」：全公司最近 N 条订单动态（带单号、操作人、备注）
export function listRecentActivities(orgId: string, take = 10) {
  return db.orderActivity.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      type: true,
      fromStatus: true,
      toStatus: true,
      note: true,
      createdAt: true,
      actor: { select: { name: true } },
      order: { select: { id: true, orderNo: true } },
    },
  });
}
