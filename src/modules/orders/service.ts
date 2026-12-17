import { Prisma } from "@prisma/client";
import type { Ctx } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import * as fleetService from "@/modules/fleet/service";
import * as repo from "./repository";
import * as pricingService from "@/modules/pricing/service";
import * as customerService from "@/modules/customer/service";
import * as openApi from "@/modules/openapi/service";
import * as notificationService from "@/modules/notification/service";
import * as customerRouteService from "@/modules/customerroute/service";
import {
  distanceBetweenCoords,
  recommendDrivers,
  type DriverCandidate,
  type DriverRecommendation,
} from "./recommend";
import type {
  CancelOrdersInput,
  CreateOrderInput,
  DispatchOrdersInput,
  ListOrdersQuery,
} from "./schema";
import {
  CANCELLABLE_STATUSES,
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

// 司机能自己点的状态按钮：开始运输 → 已装车 → 到达卸货点 → 确认送达。
// 派单由老板 / 调度在单独的「派单」页做；取消订单司机不能点。
const DRIVER_TARGETS: OrderStatus[] = ["in_transit", "loaded", "arriving", "delivered"];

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
// "派单"不在通用按钮里出现，它走「派单」页的批量派单（要选司机和车辆）。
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

// Webhook 负载里只放对外安全的字段（不放内部 id 之外的东西，不放司机隐私）
function webhookOrderPayload(o: {
  id: string;
  orderNo: string;
  status: string;
  customerName: string;
  cargoName: string;
  originAddress: string;
  destAddress: string;
  amountCents: number | null;
}) {
  return {
    id: o.id,
    orderNo: o.orderNo,
    status: o.status,
    customerName: o.customerName,
    cargoName: o.cargoName,
    originAddress: o.originAddress,
    destAddress: o.destAddress,
    amountCents: o.amountCents,
  };
}

export async function createOrder(ctx: Ctx, input: CreateOrderInput) {
  assertCanManage(ctx);

  // 要求送达时间：不能是已经过去的时间（给 1 分钟容错，避免填"现在"时差几秒被拒）
  if (input.dueAt) {
    const due = new Date(input.dueAt + ":00+08:00");
    if (Number.isNaN(due.getTime())) {
      throw new AppError("INVALID_DUE_AT", "要求送达时间不是合法时间", 400);
    }
    if (due.getTime() < Date.now() - 60_000) {
      throw new AppError("DUE_AT_IN_PAST", "要求送达时间不能早于现在", 400);
    }
  }

  // 客户档案：选了 customerId 用档案里的名字和电话；手填客户名则自动找 / 建档案
  const customer = await customerService.resolveCustomerForOrder(ctx, {
    customerId: input.customerId,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
  });

  const dateStr = toDateStr(new Date());
  let amountCents: number | undefined =
    input.amountYuan === undefined ? undefined : Math.round(input.amountYuan * 100);

  // 没填运费时自动估价（手填的运费优先，不会被覆盖）：
  // 1) 先看「客户线路价」：选了客户档案、且起点/终点地址包含该客户某条线路的关键词 → 用线路价
  // 2) 没有命中线路价 → 再按「计费规则」按重量 / 距离算推荐价
  // 3) 客户自带门户口令 → 订单挂到该客户，门户里能看到
  if (amountCents === undefined && customer.customerId) {
    try {
      const route = await customerRouteService.findMatchingRoute({
        orgId: ctx.orgId,
        customerId: customer.customerId,
        originAddress: input.originAddress,
        destAddress: input.destAddress,
      });
      if (route) amountCents = route.priceCents;
    } catch {
      // 线路价查不到不影响建单：继续按通用规则估价
    }
  }

  if (amountCents === undefined) {
    try {
      const distanceKm = distanceBetweenCoords(
        { lat: input.originLat ?? null, lng: input.originLng ?? null },
        { lat: input.destLat ?? null, lng: input.destLng ?? null },
      );
      const quote = await pricingService.quoteOrder(ctx, {
        cargoWeightKg: input.cargoWeightKg,
        distanceKm: distanceKm ?? undefined,
      });
      const recommended = quote.recommendedCents;
      if (typeof recommended === "number") {
        amountCents = recommended;
      }
    } catch {
      // 估价失败不影响建单：运费留空
    }
  }

  // 同时两个人下单可能算出同一个单号 → 数据库唯一约束会拦住（P2002）
  // 被拦了就重新数一遍再取号，最多试 3 次
  for (let attempt = 0; attempt < 3; attempt++) {
    const orderNo = await repo.nextOrderNoForDay({ orgId: ctx.orgId, dateStr });
    try {
      const created = await repo.createOrderWithActivity({
        orgId: ctx.orgId,
        orderNo,
        customerId: customer.customerId,
        customerName: customer.customerName,
        customerPhone: customer.customerPhone,
        cargoName: input.cargoName,
        cargoWeightKg: input.cargoWeightKg,
        originAddress: input.originAddress,
        destAddress: input.destAddress,
        amountCents,
        remark: input.remark,
        dueAt: input.dueAt ? new Date(input.dueAt + ":00+08:00") : undefined,
        priority: input.priority ?? "normal",
        originLat: input.originLat,
        originLng: input.originLng,
        destLat: input.destLat,
        destLng: input.destLng,
        actorId: ctx.userId,
      });
      // 通知 Webhook：建单成功就算发出了，不等它
      void openApi.emitEvent(ctx.orgId, "order.created", webhookOrderPayload(created));
      return created;
    } catch (error) {
      const isOrderNoConflict =
        error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
      if (!isOrderNoConflict) throw error;
    }
  }

  throw new AppError("ORDER_NO_CONFLICT", "订单号生成冲突，请再点一次创建", 409);
}

export async function listOrders(ctx: Ctx, query: ListOrdersQuery) {
  // 优先级筛选：all 不筛，其余按具体值筛
  const priority = query.priority === "all" ? undefined : query.priority;
  return repo.listOrders({
    orgId: ctx.orgId,
    driverId: scopedDriverId(ctx),
    status: query.status,
    q: query.q ?? "",
    customer: query.customer ?? "",
    priority,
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

// 派单页要展示的全部数据：待派单（待处理）订单、可改派（已派单）订单、本公司在用车辆和司机
// 列表分页 + 支持按关键词搜（页签数字仍是准确的全局统计）
// 给订单附上签收照片：司机送达时拍一张存证。
// 只有派给这个司机的单、或者老板/调度能传；照片 URL 由 Action 存好文件后传进来。
export async function attachProofPhoto(
  ctx: Ctx,
  input: { orderId: string; photoUrl: string },
) {
  const order = await repo.findOrderDetail({
    orgId: ctx.orgId,
    id: input.orderId,
    driverId: scopedDriverId(ctx),
  });
  if (!order) {
    throw new AppError("ORDER_NOT_FOUND", notFoundMessage(ctx), 404);
  }

  // 老板/调度可以传；司机只能传派给自己的单
  const canManage = canManageOrders(ctx.role);
  const isOwnerDriver = ctx.role === "driver" && order.driverId === ctx.userId;
  if (!canManage && !isOwnerDriver) {
    throw new AppError("FORBIDDEN", "只能给派给自己的订单上传照片", 403);
  }

  return repo.updateProofPhoto({
    orgId: ctx.orgId,
    orderId: order.id,
    photoUrl: input.photoUrl,
  });
}

// 标记收款 / 取消收款：只有老板和调度能改，和订单状态互相独立。
export async function setOrderPaid(ctx: Ctx, input: { orderId: string; paid: boolean }) {
  if (!canManageOrders(ctx.role)) {
    throw new AppError("FORBIDDEN", "只有老板或调度可以登记收款", 403);
  }
  const order = await repo.findOrderDetail({ orgId: ctx.orgId, id: input.orderId });
  if (!order) {
    throw new AppError("ORDER_NOT_FOUND", "订单不存在", 404);
  }
  const result = await repo.updatePaymentStatus({
    orgId: ctx.orgId,
    orderId: order.id,
    paid: input.paid,
  });
  if (result.count === 0) throw new AppError("ORDER_NOT_FOUND", "订单不存在", 404);
  return { paid: input.paid };
}

export async function getDispatchBoard(
  ctx: Ctx,
  params: { q?: string; page?: number } = {},
) {
  assertCanManage(ctx);

  const q = params.q?.trim() ?? "";
  const page = params.page && params.page > 0 ? params.page : 1;

  const [pending, assigned, assignable, groups] = await Promise.all([
    repo.listOrdersForDispatch({ orgId: ctx.orgId, status: "created", q, page }),
    repo.listOrdersForDispatch({ orgId: ctx.orgId, status: "assigned", q, page }),
    fleetService.listAssignable(ctx),
    repo.countOrdersByStatus({ orgId: ctx.orgId }),
  ]);

  const countOf = (status: OrderStatus) =>
    groups.find((g) => g.status === status)?._count._all ?? 0;

  // 推荐司机：司机最近位置 + 在途单数 + 最近车辆载重，先把候选拼出来（同一个订单算一次排序就够了）
  const [positions, activeByDriver, vehicleByDriver] = await Promise.all([
    fleetService.latestPositions(ctx).catch(() => []),
    repo.countActiveOrdersByDriver(ctx.orgId),
    repo.latestVehicleByDriver(ctx.orgId),
  ]);
  const posByDriver = new Map(positions.map((p) => [p.driverId, p]));

  const candidates: DriverCandidate[] = assignable.drivers.map((d) => {
    const pos = posByDriver.get(d.id);
    return {
      id: d.id,
      name: d.name,
      lat: pos?.latitude ?? null,
      lng: pos?.longitude ?? null,
      reportedAt: pos ? pos.createdAt.toISOString() : null,
      activeOrders: activeByDriver.get(d.id) ?? 0,
      vehicleCapacityKg: vehicleByDriver.get(d.id) ?? null,
    };
  });

  // 给这一页的待派单订单各算一份推荐（司机候选只拼一次）
  const recs = new Map<string, DriverRecommendation[]>();
  for (const o of pending.items) {
    recs.set(
      o.id,
      recommendDrivers(
        { originLat: o.originLat, originLng: o.originLng, cargoWeightKg: o.cargoWeightKg },
        candidates,
      ),
    );
  }

  return {
    pending: pending.items,
    assigned: assigned.items,
    pendingMeta: { total: pending.total, page, pageSize: pending.pageSize },
    assignedMeta: { total: assigned.total, page, pageSize: assigned.pageSize },
    drivers: assignable.drivers,
    vehicles: assignable.vehicles,
    // 页签上的数字用准确统计（列表是分页取数）
    counts: { pending: countOf("created"), reassign: countOf("assigned") },
    // 推荐司机数据：司机候选 + 每单的推荐排序
    candidates,
    recommendations: recs,
  };
}

// 批量派单 / 改派：
// - 一批只能全是「待处理」（首次派单）或全是「已派单」（改派），不能混
// - 多选订单都派给同一组司机 + 车辆
// - 要么整批成功，要么整批不动
export async function dispatchOrders(ctx: Ctx, input: DispatchOrdersInput) {
  assertCanManage(ctx);

  // 同一个订单被传了两次也只算一次
  const orderIds = [...new Set(input.orderIds)];
  if (orderIds.length === 0) {
    throw new AppError("NO_ORDERS_SELECTED", "请先勾选要派单的订单", 400);
  }

  // 勾选框是浏览器里的东西，可以伪造：Service 自己查一遍这些单在不在本公司
  const orders = await repo.findOrdersForDispatch({ orgId: ctx.orgId, ids: orderIds });
  if (orders.length !== orderIds.length) {
    throw new AppError(
      "ORDER_NOT_FOUND",
      "选中的订单里有不存在的、或者不属于你的公司，请刷新页面重选",
      404,
    );
  }

  // 选中的单只能是待处理（首次派单）或已派单（改派），而且一批里不能混两种
  const blocked = orders.find((o) => o.status !== "created" && o.status !== "assigned");
  if (blocked) {
    const label = isOrderStatus(blocked.status) ? STATUS_LABEL[blocked.status] : blocked.status;
    throw new AppError(
      "ASSIGN_NOT_ALLOWED",
      `选中的订单里有「${label}」状态的，只有待处理、已派单的订单可以派`,
      409,
    );
  }
  const statuses = new Set(orders.map((o) => o.status));
  if (statuses.size > 1) {
    throw new AppError("MIXED_STATUS", "一次不能混选「待处理」和「已派单」的订单，请分开派", 400);
  }
  const fromStatus = orders[0]!.status as "created" | "assigned";

  // 关键：司机和车辆必须是本公司的（由车队模块校验），不能改个 id 派给别家公司的人
  const [driver, vehicle] = await Promise.all([
    fleetService.getAssignableDriver(ctx, input.driverId),
    fleetService.getAssignableVehicle(ctx, input.vehicleId),
  ]);

  try {
    const result = await repo.dispatchOrdersBatch({
      orgId: ctx.orgId,
      orderIds,
      fromStatus,
      driverId: driver.id,
      vehicleId: vehicle.id,
      actorId: ctx.userId,
      summary: `${driver.name} · ${vehicle.plateNo}`,
    });

    // 站内通知：新司机收到「派了新单」；改派时原来的司机收到「被改派走了」
    const newDriverIds = [driver.id];
    const oldDriverIds = orders.map((o) => o.driverId).filter((id): id is string => !!id && id !== driver.id);
    await notificationService.notifyUsers(ctx.orgId, newDriverIds, {
      title:
        fromStatus === "assigned"
          ? "有订单改派给你"
          : "新订单派给你",
      body: orders.map((o) => o.orderNo).join("、"),
    });
    if (oldDriverIds.length > 0) {
      await notificationService.notifyUsers(ctx.orgId, oldDriverIds, {
        title: `你的 ${result.count} 单被改派给 ${driver.name}（${vehicle.plateNo}）`,
        body: orders.map((o) => o.orderNo).join("、"),
      });
    }

    return {
      count: result.count,
      driverName: driver.name,
      plateNo: vehicle.plateNo,
      reassign: fromStatus === "assigned",
    };
  } catch (error) {
    if (error instanceof repo.DispatchConflictError) {
      throw new AppError(
        "STATUS_CONFLICT",
        "有订单的状态刚刚被别人改过，请刷新页面重试（这一批都没有改动）",
        409,
      );
    }
    throw error;
  }
}

export async function changeOrderStatus(
  ctx: Ctx,
  input: { orderId: string; to: string; note?: string },
) {
  if (!isOrderStatus(input.to)) {
    throw new AppError("INVALID_STATUS", "未知的订单状态", 400);
  }

  // "已派单"必须走带司机和车辆的「派单」页，不能靠改状态绕过
  if (input.to === "assigned") {
    throw new AppError("ASSIGN_REQUIRED", "派单请去「派单」页，先选好司机和车辆", 400);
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

  void openApi.emitEvent(ctx.orgId, "order.status_changed", {
    ...webhookOrderPayload(updated),
    fromStatus: order.status,
    toStatus: input.to,
  });

  return updated;
}

// 批量取消：老板 / 调度多选若干单一起取消。
// - 待处理 / 已派单 / 运输中 都可以取消，一批里可以混着不同状态
// - 已送达 / 已取消 不能取消（状态机说了算，这里只按 CANCELLABLE_STATUSES 检查）
// - 要么整批成功，要么整批不动
export async function cancelOrders(ctx: Ctx, input: CancelOrdersInput) {
  assertCanManage(ctx);

  const orderIds = [...new Set(input.orderIds)];
  if (orderIds.length === 0) {
    throw new AppError("NO_ORDERS_SELECTED", "请先勾选要取消的订单", 400);
  }

  // 勾选框能伪造：Service 自己查一遍这些单在不在本公司
  const orders = await repo.findOrdersForCancel({ orgId: ctx.orgId, ids: orderIds });
  if (orders.length !== orderIds.length) {
    throw new AppError(
      "ORDER_NOT_FOUND",
      "选中的订单里有不存在的、或者不属于你的公司，请刷新页面重选",
      404,
    );
  }

  // 状态机规则：已送达 / 已取消 不能再取消
  const blocked = orders.find((o) => !CANCELLABLE_STATUSES.includes(o.status as OrderStatus));
  if (blocked) {
    const label = isOrderStatus(blocked.status) ? STATUS_LABEL[blocked.status] : blocked.status;
    throw new AppError(
      "CANCEL_NOT_ALLOWED",
      `选中的订单里有「${label}」状态的，只有待处理、已派单、运输中的订单可以取消`,
      409,
    );
  }

  try {
    const result = await repo.cancelOrdersBatch({
      orgId: ctx.orgId,
      orderIds,
      orders,
      cancellableStatuses: [...CANCELLABLE_STATUSES],
      actorId: ctx.userId,
      reason: input.reason,
    });
    // 站内通知：给调度们发一条「订单被取消」（操作人是调度的话也会收到，方便留痕）
    await notificationService.notifyRole(ctx.orgId, "dispatcher", {
      title: `订单被取消：${result.count} 单`,
      body: result.changed.map((o) => o.orderNo).join("、"),
      link: "/console/orders",
    });
    return { count: result.count };
  } catch (error) {
    if (error instanceof repo.CancelConflictError) {
      throw new AppError(
        "STATUS_CONFLICT",
        "有订单的状态刚刚被别人改过，请刷新页面重试（这一批都没有改动）",
        409,
      );
    }
    throw error;
  }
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

// 调度看板的数据：待派单数、在途车辆数、今日送达、有坐标的在途订单、司机最新位置
export async function getDashboardData(ctx: Ctx) {
  assertCanManage(ctx);

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [pendingCount, activeDrivers, deliveredToday, activeOrders, positions, overdueOrders] =
    await Promise.all([
      repo.countOrdersByStatus({ orgId: ctx.orgId }),
      repo.countActiveDrivers(ctx.orgId),
      repo.countDeliveredSince({ orgId: ctx.orgId, since: todayStart }),
      repo.listActiveOrdersWithCoords(ctx.orgId),
      fleetService.latestPositions(ctx),
      repo.listOverdueOrders(ctx.orgId, now),
    ]);

  // 超时提醒：看板打开时顺手给调度和老板发站内消息（同一单只发一次）
  if (overdueOrders.length > 0) {
    await remindOverdue(ctx.orgId, overdueOrders);
  }

  const pending = pendingCount.find((g) => g.status === "created")?._count._all ?? 0;

  // 每个司机只留最新一条位置
  const seen = new Set<string>();
  const latestPositions = positions.filter((p) => {
    if (seen.has(p.driverId)) return false;
    seen.add(p.driverId);
    return true;
  });

  return {
    pending,
    activeDrivers,
    deliveredToday,
    activeOrders,
    positions: latestPositions,
    overdue: overdueOrders.map((o) => ({
      id: o.id,
      orderNo: o.orderNo,
      status: o.status,
      customerName: o.customerName,
      dueAt: o.dueAt,
      driverName: o.driver?.name ?? null,
    })),
  };
}

// 超时提醒：给调度、老板各发一条「订单超时：<单号>」，正文「要求 HH:mm 送达，现在还没到」。
// 同一单对同一个人只发一次（靠 hasOverdueReminder 按 orderNo 判重）。
async function remindOverdue(
  orgId: string,
  overdue: { id: string; orderNo: string; dueAt: Date | null; status: string }[],
) {
  try {
    const targets = [
      ...(await notificationService.usersByRole(orgId, "dispatcher")),
      ...(await notificationService.usersByRole(orgId, "owner")),
    ];
    for (const o of overdue) {
      const title = `订单超时：${o.orderNo}`;
      const body = `要求 ${formatBeijing(o.dueAt)} 送达，现在还没到`;
      for (const userId of targets) {
        const already = await repo.hasOverdueReminder(orgId, userId, o.orderNo);
        if (already) continue;
        await notificationService.notifyUsers(orgId, [userId], {
          title,
          body,
          link: `/console/orders/${o.id}?orderNo=${o.orderNo}`,
        });
      }
    }
  } catch (error) {
    console.error("[orders] 超时提醒失败", error);
  }
}

function formatBeijing(d: Date | null): string {
  if (!d) return "";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Shanghai",
  }).format(d);
}
