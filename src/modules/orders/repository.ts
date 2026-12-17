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
  page: number;
}) {
  const q = params.q?.trim() ?? "";
  const customer = params.customer?.trim() ?? "";

  const where = {
    organizationId: params.orgId,
    ...(params.driverId ? { driverId: params.driverId } : {}),
    ...(params.status === "all" ? {} : { status: params.status }),
    ...(customer ? { customerName: customer } : {}),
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

  // 事务数组：同时查"这一页的数据"和"一共多少条"
  const [items, total] = await db.$transaction([
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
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
  customerName: string;
  customerPhone?: string;
  cargoName: string;
  cargoWeightKg?: number;
  originAddress: string;
  destAddress: string;
  amountCents?: number;
  remark?: string;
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
        cargoName: data.cargoName,
        cargoWeightKg: data.cargoWeightKg,
        originAddress: data.originAddress,
        destAddress: data.destAddress,
        amountCents: data.amountCents,
        remark: data.remark,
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
    select: { id: true, status: true },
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

    return { count: updated.count };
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
    select: { id: true, status: true },
  });
}

// 在事务里抛出它 → 整批回滚（这一批一单都不改），Service 再翻译成中文提示
export class CancelConflictError extends Error {}

// 批量取消：一批订单在同一事务里一起改成 cancelled，各记一条动态。
// 只要有一单在提交前刚被别人改过（状态不在"可取消"的旧状态里、改到的条数对不上），整批回滚。
export async function cancelOrdersBatch(params: {
  orgId: string;
  orderIds: string[];
  orders: { id: string; status: string }[]; // 提交前查到的每单旧状态，用来把 fromStatus 写进各自动态
  cancellableStatuses: string[];
  actorId: string;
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
        actorId: params.actorId,
      })),
    });

    return { count: updated.count };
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
    },
    take: 100,
  });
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
