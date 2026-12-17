import { Prisma } from "@prisma/client";
import type { Ctx } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import * as fleetService from "@/modules/fleet/service";
import * as repo from "./repository";
import type { AssignOrderInput, CreateOrderInput, ListOrdersQuery } from "./schema";
import {
  canTransition,
  isOrderStatus,
  nextStatuses,
  ORDER_STATUSES,
  STATUS_LABEL,
  type OrderStatus,
} from "./state-machine";

// Service 层：业务规则都在这里。
// 第一个参数永远是 ctx —— 没有 ctx 连一条数据都查不到。

// 谁能建单、派单、取消订单：老板、调度。
export function canManageOrders(role: string): boolean {
  return role === "owner" || role === "dispatcher";
}

// 司机能自己点的状态按钮：只有"开始运输"和"确认送达"。
// 派单由调度在专门的派单表单里做；取消订单司机不能点。
const DRIVER_TARGETS: OrderStatus[] = ["in_transit", "delivered"];

function assertCanManage(ctx: Ctx) {
  if (!canManageOrders(ctx.role)) {
    throw new AppError("FORBIDDEN", "当前身份只能查看订单，不能新建、派单或取消", 403);
  }
}

// 数据范围：老板/调度看全公司，司机只看派给自己的。
// 这个值只由登录身份决定，用户改不了。
function scopedDriverId(ctx: Ctx): string | undefined {
  return ctx.role === "driver" ? ctx.userId : undefined;
}

// 对外：订单查不到时给用户看的话。司机和调度用同一句，不泄露"这个单存在"
function notFoundMessage(ctx: Ctx): string {
  return ctx.role === "driver"
    ? "订单不存在，或者没有派给你"
    : "订单不存在，或者不属于你的公司";
}

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

// 页面和 Service 共用：某个身份现在能点哪些状态按钮。
// "派单"不在通用按钮里出现，它走专门的派单表单（要选司机和车辆）。
export function getStatusActionTargets(
  ctx: Ctx,
  order: { status: string; driverId: string | null },
): OrderStatus[] {
  const valid = nextStatuses(order.status).filter((to) => to !== "assigned");

  if (canManageOrders(ctx.role)) return valid;

  if (ctx.role === "driver" && order.driverId === ctx.userId) {
    return valid.filter((to) => DRIVER_TARGETS.includes(to));
  }

  return [];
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
  return repo.listOrders({
    orgId: ctx.orgId,
    driverId: scopedDriverId(ctx),
    status: query.status,
    page: query.page,
  });
}

export async function getOrderDetail(ctx: Ctx, id: string) {
  const order = await repo.findOrderDetail({
    orgId: ctx.orgId,
    id,
    driverId: scopedDriverId(ctx),
  });
  if (!order) {
    throw new AppError("ORDER_NOT_FOUND", notFoundMessage(ctx), 404);
  }
  return order;
}

// 派单 / 重新派单：只有老板、调度能做；订单必须在"待处理"或"已派单"
export async function assignOrder(ctx: Ctx, input: AssignOrderInput) {
  assertCanManage(ctx);

  const order = await repo.findOrderDetail({ orgId: ctx.orgId, id: input.orderId });
  if (!order) {
    throw new AppError("ORDER_NOT_FOUND", "订单不存在，或者不属于你的公司", 404);
  }

  if (order.status !== "created" && order.status !== "assigned") {
    const label = isOrderStatus(order.status) ? STATUS_LABEL[order.status] : order.status;
    throw new AppError(
      "ASSIGN_NOT_ALLOWED",
      `「${label}」的订单不能再派单（只有待处理、已派单的订单可以派）`,
      409,
    );
  }

  // 关键：司机和车辆必须是本公司的（由车队模块校验），不能改个 id 派给别家公司的人
  const [driver, vehicle] = await Promise.all([
    fleetService.getAssignableDriver(ctx, input.driverId),
    fleetService.getAssignableVehicle(ctx, input.vehicleId),
  ]);

  const updated = await repo.assignOrder({
    orgId: ctx.orgId,
    orderId: order.id,
    fromStatus: order.status,
    driverId: driver.id,
    vehicleId: vehicle.id,
    actorId: ctx.userId,
    summary: `${driver.name} · ${vehicle.plateNo}`,
  });

  if (!updated) {
    throw new AppError("STATUS_CONFLICT", "订单状态刚刚被别人改过，请刷新后再试", 409);
  }

  return updated;
}

export async function changeOrderStatus(
  ctx: Ctx,
  input: { orderId: string; to: string; note?: string },
) {
  if (!isOrderStatus(input.to)) {
    throw new AppError("INVALID_STATUS", "未知的订单状态", 400);
  }

  // "已派单"必须走带司机和车辆的派单表单，不能靠改状态绕过
  if (input.to === "assigned") {
    throw new AppError("ASSIGN_REQUIRED", "派单请用「派单」表单，先选好司机和车辆", 400);
  }

  const order = await repo.findOrderDetail({
    orgId: ctx.orgId,
    id: input.orderId,
    driverId: scopedDriverId(ctx),
  });
  if (!order) {
    throw new AppError("ORDER_NOT_FOUND", notFoundMessage(ctx), 404);
  }

  const canManage = canManageOrders(ctx.role);
  const isOwnerDriver = ctx.role === "driver" && order.driverId === ctx.userId;
  if (!canManage && !isOwnerDriver) {
    throw new AppError("FORBIDDEN", "当前身份只能查看订单，不能修改", 403);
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

  // 司机只能"开始运输 / 确认送达"，不能取消订单
  if (!canManage && !DRIVER_TARGETS.includes(input.to)) {
    throw new AppError("FORBIDDEN", "司机只能操作「开始运输」和「确认送达」，不能取消订单", 403);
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
  const rows = await repo.countOrdersByStatus({
    orgId: ctx.orgId,
    driverId: scopedDriverId(ctx),
  });
  const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<
    OrderStatus,
    number
  >;
  let total = 0;

  for (const row of rows) {
    if (isOrderStatus(row.status)) counts[row.status] = row._count._all;
    total += row._count._all;
  }

  return { total, counts };
}
