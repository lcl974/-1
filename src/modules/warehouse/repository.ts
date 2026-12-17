import { db } from "@/lib/db";

// Repository：仓储 / 库存相关的数据库读写，全部带 organizationId。
// 唯一直接碰 Prisma 的地方；Service 只调这里的方法。

// ===== 仓库 =====
export async function listWarehouses(orgId: string) {
  return db.warehouse.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { items: true } } },
  });
}

export async function findWarehouse(params: { orgId: string; id: string }) {
  return db.warehouse.findFirst({
    where: { id: params.id, organizationId: params.orgId },
  });
}

export async function findWarehouseByName(params: { orgId: string; name: string }) {
  return db.warehouse.findFirst({
    where: { organizationId: params.orgId, name: params.name },
  });
}

export async function insertWarehouse(data: {
  orgId: string;
  name: string;
  address?: string;
}) {
  return db.warehouse.create({
    data: {
      organizationId: data.orgId,
      name: data.name,
      address: data.address ?? null,
    },
  });
}

// ===== 库存条目 =====
export async function listItems(params: { orgId: string; warehouseId?: string }) {
  return db.inventoryItem.findMany({
    where: {
      organizationId: params.orgId,
      ...(params.warehouseId ? { warehouseId: params.warehouseId } : {}),
    },
    orderBy: [{ warehouseId: "asc" }, { name: "asc" }],
    include: { warehouse: { select: { id: true, name: true } } },
  });
}

export async function findItem(params: { orgId: string; id: string }) {
  return db.inventoryItem.findFirst({
    where: { id: params.id, organizationId: params.orgId },
    include: { warehouse: { select: { id: true, name: true } } },
  });
}

export async function findItemBySku(params: {
  orgId: string;
  warehouseId: string;
  sku: string;
}) {
  return db.inventoryItem.findFirst({
    where: {
      organizationId: params.orgId,
      warehouseId: params.warehouseId,
      sku: params.sku,
    },
  });
}

export async function insertItem(data: {
  orgId: string;
  warehouseId: string;
  sku: string;
  name: string;
  unit: string;
}) {
  return db.inventoryItem.create({
    data: {
      organizationId: data.orgId,
      warehouseId: data.warehouseId,
      sku: data.sku,
      name: data.name,
      unit: data.unit,
      quantity: 0,
    },
  });
}

// ===== 库存流水 =====
// 入库：数量只能加，乐观更新（where 里不带 quantity 也能加，但这里用 increment 更简单）
export async function applyStockIn(params: {
  orgId: string;
  itemId: string;
  quantity: number;
  reason?: string | null;
  actorId: string;
}) {
  return db.$transaction(async (tx) => {
    const item = await tx.inventoryItem.update({
      where: { id: params.itemId },
      data: { quantity: { increment: params.quantity } },
    });
    if (item.organizationId !== params.orgId) throw new Error("ITEM_NOT_IN_ORG");

    await tx.stockMovement.create({
      data: {
        organizationId: params.orgId,
        itemId: params.itemId,
        warehouseId: item.warehouseId,
        type: "in",
        quantity: params.quantity,
        reason: params.reason ?? null,
        actorId: params.actorId,
      },
    });
    return item;
  });
}

// 出库：先看余量够不够，再用「带旧数量条件」的 updateMany 扣减；
// 条数对不上说明别人刚把它出库/改动了 → 回滚整笔，返回 null（Service 转成「库存不足」）。
export async function applyStockOut(params: {
  orgId: string;
  itemId: string;
  quantity: number;
  reason?: string | null;
  orderId?: string | null;
  actorId: string;
}) {
  return db.$transaction(async (tx) => {
    // 先带条件更新（同一条记录才同时满足「本公司 + 还有这么多余量」），
    // 一条语句完成"检查 + 扣减"，两个调度同时抢最后 1 件只有一个能成功。
    const updated = await tx.inventoryItem.updateMany({
      where: {
        id: params.itemId,
        organizationId: params.orgId,
        quantity: { gte: params.quantity },
      },
      data: { quantity: { decrement: params.quantity } },
    });
    if (updated.count === 0) return null;

    const item = await tx.inventoryItem.findUnique({ where: { id: params.itemId } });
    if (!item) return null;

    await tx.stockMovement.create({
      data: {
        organizationId: params.orgId,
        itemId: params.itemId,
        warehouseId: item.warehouseId,
        type: "out",
        quantity: -params.quantity,
        reason: params.reason ?? null,
        orderId: params.orderId ?? null,
        actorId: params.actorId,
      },
    });
    return item;
  });
}

// 调整：数量可正可负，调整后不能小于 0（由 Service 校验）
export async function applyStockAdjust(params: {
  orgId: string;
  itemId: string;
  delta: number;
  reason?: string | null;
  actorId: string;
}) {
  return db.$transaction(async (tx) => {
    // 条件里要求「当前数量 + delta ≥ 0」，避免先读后写之间的空档被别人改掉
    const updated = await tx.inventoryItem.updateMany({
      where: {
        id: params.itemId,
        organizationId: params.orgId,
        quantity: { gte: Math.max(0, -params.delta) },
      },
      data: { quantity: { increment: params.delta } },
    });
    if (updated.count === 0) return null;

    const item = await tx.inventoryItem.findUnique({ where: { id: params.itemId } });
    if (!item) return null;

    await tx.stockMovement.create({
      data: {
        organizationId: params.orgId,
        itemId: params.itemId,
        warehouseId: item.warehouseId,
        type: "adjust",
        quantity: params.delta,
        reason: params.reason ?? null,
        actorId: params.actorId,
      },
    });
    return item;
  });
}

// 最近流水（带货物 / 仓库名），仓储页展示
export async function listMovements(params: { orgId: string; take?: number }) {
  return db.stockMovement.findMany({
    where: { organizationId: params.orgId },
    orderBy: { createdAt: "desc" },
    take: params.take ?? 50,
    include: {
      item: { select: { id: true, sku: true, name: true, unit: true } },
      warehouse: { select: { id: true, name: true } },
      actor: { select: { name: true } },
    },
  });
}

// 出库时可选的订单：本公司还没送达/取消的订单（给下拉框用）
export async function listOrdersForStockOut(orgId: string) {
  return db.order.findMany({
    where: {
      organizationId: orgId,
      status: { in: ["created", "assigned", "in_transit", "loaded", "arriving"] },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, orderNo: true, customerName: true, cargoName: true, status: true },
  });
}
