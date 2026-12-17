import type { Ctx } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import * as repo from "./repository";
import type {
  CreateItemInput,
  CreateWarehouseInput,
  StockAdjustInput,
  StockInInput,
  StockOutInput,
} from "./schema";

// Service：仓储 / 库存的业务规则。
// 谁能动库存：老板 / 调度。司机只能看自己的订单，不碰库存。

export function canManageWarehouse(role: string): boolean {
  return role === "owner" || role === "dispatcher";
}

function assertCanManage(ctx: Ctx) {
  if (!canManageWarehouse(ctx.role)) {
    throw new AppError("FORBIDDEN", "当前身份不能管理仓储", 403);
  }
}

// 仓储总览：仓库 + 库存 + 最近流水 + 可关联订单
export async function getWarehouseBoard(ctx: Ctx) {
  assertCanManage(ctx);
  const [warehouses, items, movements, orders] = await Promise.all([
    repo.listWarehouses(ctx.orgId),
    repo.listItems({ orgId: ctx.orgId }),
    repo.listMovements({ orgId: ctx.orgId, take: 50 }),
    repo.listOrdersForStockOut(ctx.orgId),
  ]);
  return { warehouses, items, movements, orders };
}

export async function createWarehouse(ctx: Ctx, input: CreateWarehouseInput) {
  assertCanManage(ctx);
  const existing = await repo.findWarehouseByName({ orgId: ctx.orgId, name: input.name });
  if (existing) throw new AppError("WAREHOUSE_EXISTS", "已经有同名仓库了", 409);
  try {
    return await repo.insertWarehouse({
      orgId: ctx.orgId,
      name: input.name,
      address: input.address,
    });
  } catch (error) {
    // 并发下唯一索引冲突：和上面一样当成同名处理
    if (error instanceof Error && error.message.includes("Unique")) {
      throw new AppError("WAREHOUSE_EXISTS", "已经有同名仓库了", 409);
    }
    throw error;
  }
}

export async function createItem(ctx: Ctx, input: CreateItemInput) {
  assertCanManage(ctx);

  const warehouse = await repo.findWarehouse({ orgId: ctx.orgId, id: input.warehouseId });
  if (!warehouse) throw new AppError("WAREHOUSE_NOT_FOUND", "请选择本公司的仓库", 400);

  const existing = await repo.findItemBySku({
    orgId: ctx.orgId,
    warehouseId: input.warehouseId,
    sku: input.sku,
  });
  if (existing) throw new AppError("SKU_EXISTS", "这个仓库里已经有同编码的货物了", 409);

  return repo.insertItem({
    orgId: ctx.orgId,
    warehouseId: input.warehouseId,
    sku: input.sku,
    name: input.name,
    unit: input.unit ?? "件",
  });
}

// 入库：数量为正，直接加库存 + 记一条流水
export async function stockIn(ctx: Ctx, input: StockInInput) {
  assertCanManage(ctx);
  const item = await repo.findItem({ orgId: ctx.orgId, id: input.itemId });
  if (!item) throw new AppError("ITEM_NOT_FOUND", "货物不存在", 404);

  return repo.applyStockIn({
    orgId: ctx.orgId,
    itemId: item.id,
    quantity: input.quantity,
    reason: input.reason ?? null,
    actorId: ctx.userId,
  });
}

// 出库：余量必须够；不够时抛 AppError 让页面给出中文提示
export async function stockOut(ctx: Ctx, input: StockOutInput) {
  assertCanManage(ctx);
  const item = await repo.findItem({ orgId: ctx.orgId, id: input.itemId });
  if (!item) throw new AppError("ITEM_NOT_FOUND", "货物不存在", 404);

  const result = await repo.applyStockOut({
    orgId: ctx.orgId,
    itemId: item.id,
    quantity: input.quantity,
    reason: input.reason ?? null,
    orderId: input.orderId ?? null,
    actorId: ctx.userId,
  });
  if (!result) {
    throw new AppError("INSUFFICIENT_STOCK", `库存不足：当前只有 ${item.quantity}${item.unit}`, 409);
  }
  return result;
}

// 调整：正数加、负数减，调整后不能为负
export async function stockAdjust(ctx: Ctx, input: StockAdjustInput) {
  assertCanManage(ctx);
  const item = await repo.findItem({ orgId: ctx.orgId, id: input.itemId });
  if (!item) throw new AppError("ITEM_NOT_FOUND", "货物不存在", 404);

  const result = await repo.applyStockAdjust({
    orgId: ctx.orgId,
    itemId: item.id,
    delta: input.quantity,
    reason: input.reason ?? null,
    actorId: ctx.userId,
  });
  if (!result) {
    throw new AppError("INSUFFICIENT_STOCK", `调整后库存不能小于 0（当前 ${item.quantity}${item.unit}）`, 409);
  }
  return result;
}
