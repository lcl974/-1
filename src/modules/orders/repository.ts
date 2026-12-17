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
  page: number;
}) {
  const where = {
    organizationId: params.orgId,
    ...(params.driverId ? { driverId: params.driverId } : {}),
    ...(params.status === "all" ? {} : { status: params.status }),
  };

  // 事务数组：同时查"这一页的数据"和"一共多少条"
  const [items, total] = await db.$transaction([
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (params.page - 1) * ORDER_PAGE_SIZE,
      take: ORDER_PAGE_SIZE, // 必须分页，不能一次把整张表拉出来
      include: { createdBy: { select: { name: true } } },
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
      data: { status: params.toStatus },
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

// 派单 / 重新派单：改订单上的司机和车辆，状态变成"已派单"，同时记一条动态
export async function assignOrder(params: {
  orgId: string;
  orderId: string;
  fromStatus: string;
  driverId: string;
  vehicleId: string;
  actorId: string;
  summary: string; // 例如 "李司机 · 浙E8K521"，记进动态里
}) {
  return db.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: {
        id: params.orderId,
        organizationId: params.orgId,
        status: params.fromStatus,
      },
      data: {
        status: "assigned",
        driverId: params.driverId,
        vehicleId: params.vehicleId,
        assignedAt: new Date(),
      },
    });

    if (updated.count === 0) return null;

    await tx.orderActivity.create({
      data: {
        organizationId: params.orgId,
        orderId: params.orderId,
        type: "assigned",
        fromStatus: params.fromStatus,
        toStatus: "assigned",
        note: params.summary,
        actorId: params.actorId,
      },
    });

    return tx.order.findFirst({
      where: { id: params.orderId, organizationId: params.orgId },
    });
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
