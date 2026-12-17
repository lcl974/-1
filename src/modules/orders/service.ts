import { Prisma } from "@prisma/client";
import type { Ctx } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import * as repo from "./repository";
import type { CreateOrderInput, ListOrdersQuery } from "./schema";
import {
  canTransition,
  isOrderStatus,
  STATUS_LABEL,
  type OrderStatus,
} from "./state-machine";

// Service 层：业务规则都在这里。
// 第一个参数永远是 ctx —— 没有 ctx 连一条数据都查不到。

// 谁能改订单：老板、调度。司机目前只读。
export function canManageOrders(role: string): boolean {
  return role === "owner" || role === "dispatcher";
}

function assertCanManage(ctx: Ctx) {
  if (!canManageOrders(ctx.role)) {
    throw new AppError("FORBIDDEN", "当前身份只能查看订单，不能新建或修改", 403);
  }
}

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

export async function createOrder(ctx: Ctx, input: CreateOrderInput) {
  assertCanManage(ctx);

  const dateStr = toDateStr(new Date());
  const amountCents =
    input.amountYuan === undefined ? undefined : Math.round(input.amountYuan * 100);

  // 同时两个人下单可能算出同一个单号 → 数据库唯一约束会拦住（P2002）
  // 被拦了就重新数一遍再取号，最多试 3 次
  for (let attempt = 0; attempt < 3; attempt++) {
    const orderNo = await repo.nextOrderNoForDay({ orgId: ctx.orgId, dateStr });
    try {
      return await repo.createOrderWithActivity({
        orgId: ctx.orgId,
        orderNo,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        cargoName: input.cargoName,
        cargoWeightKg: input.cargoWeightKg,
        originAddress: input.originAddress,
        destAddress: input.destAddress,
        amountCents,
        remark: input.remark,
        actorId: ctx.userId,
      });
    } catch (error) {
      const isOrderNoConflict =
        error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
      if (!isOrderNoConflict) throw error;
    }
  }

  throw new AppError("ORDER_NO_CONFLICT", "订单号生成冲突，请再点一次创建", 409);
}

export async function listOrders(ctx: Ctx, query: ListOrdersQuery) {
  return repo.listOrders({ orgId: ctx.orgId, status: query.status, page: query.page });
}

export async function getOrderDetail(ctx: Ctx, id: string) {
  const order = await repo.findOrderDetail({ orgId: ctx.orgId, id });
  if (!order) {
    throw new AppError("ORDER_NOT_FOUND", "订单不存在，或者不属于你的公司", 404);
  }
  return order;
}

export async function changeOrderStatus(
  ctx: Ctx,
  input: { orderId: string; to: string; note?: string },
) {
  assertCanManage(ctx);

  if (!isOrderStatus(input.to)) {
    throw new AppError("INVALID_STATUS", "未知的订单状态", 400);
  }

  const order = await repo.findOrderDetail({ orgId: ctx.orgId, id: input.orderId });
  if (!order) {
    throw new AppError("ORDER_NOT_FOUND", "订单不存在，或者不属于你的公司", 404);
  }

  // 状态机的最终校验：按钮能伪造，这里不能省
  if (!canTransition(order.status, input.to)) {
    const fromLabel = isOrderStatus(order.status) ? STATUS_LABEL[order.status] : order.status;
    throw new AppError(
      "INVALID_TRANSITION",
      `「${fromLabel}」不能直接变成「${STATUS_LABEL[input.to]}」`,
      409,
    );
  }

  const updated = await repo.applyStatusChange({
    orgId: ctx.orgId,
    orderId: order.id,
    fromStatus: order.status,
    toStatus: input.to,
    actorId: ctx.userId,
    note: input.note,
  });

  if (!updated) {
    throw new AppError("STATUS_CONFLICT", "订单状态刚刚被别人改过，请刷新后再试", 409);
  }

  return updated;
}

export async function getOrderStats(ctx: Ctx) {
  const rows = await repo.countOrdersByStatus(ctx.orgId);
  const counts: Record<OrderStatus, number> = {
    created: 0,
    in_transit: 0,
    delivered: 0,
    cancelled: 0,
  };
  let total = 0;

  for (const row of rows) {
    if (isOrderStatus(row.status)) counts[row.status] = row._count._all;
    total += row._count._all;
  }

  return { total, counts };
}
