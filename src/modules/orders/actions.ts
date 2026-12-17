"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/modules/iam/current-user";
import {
  cancelOrdersSchema,
  changeStatusSchema,
  createOrderSchema,
  dispatchOrdersSchema,
} from "./schema";
import * as service from "./service";

// Action 层：页面表单调用的"服务器函数"。
// 只做四件事：认人（requireUser）→ 校验输入（Zod）→ 调 Service → 把结果还给页面。
// 业务规则一行都不写在这里。

export type OrderActionState = { error: string } | null;

// 给用户看的话：AppError 是"规则不允许"，原样显示；
// 其他错误是程序 bug 或数据库故障，记日志，只告诉用户"系统繁忙"。
function messageOf(error: unknown): string {
  if (error instanceof AppError) return error.message;
  console.error("[orders] 未预期的错误", error);
  return "系统繁忙，请稍后再试";
}

export async function createOrderAction(
  _prev: OrderActionState,
  formData: FormData,
): Promise<OrderActionState> {
  const user = await requireUser();

  const parsed = createOrderSchema.safeParse({
    customerName: formData.get("customerName"),
    customerPhone: formData.get("customerPhone"),
    cargoName: formData.get("cargoName"),
    cargoWeightKg: formData.get("cargoWeightKg"),
    originAddress: formData.get("originAddress"),
    destAddress: formData.get("destAddress"),
    amountYuan: formData.get("amountYuan"),
    remark: formData.get("remark"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }

  let orderId: string;
  try {
    const order = await service.createOrder(ctxFromUser(user), parsed.data);
    orderId = order.id;
  } catch (error) {
    return { error: messageOf(error) };
  }

  // 让列表页和概览页下次打开时重新查数据
  revalidatePath("/console/orders");
  revalidatePath("/console");

  // redirect 要放在 try 外面：它靠"抛一个特殊信号"来跳转，放里面会被 catch 吃掉
  redirect(`/console/orders/${orderId}`);
}

export async function changeStatusAction(
  _prev: OrderActionState,
  formData: FormData,
): Promise<OrderActionState> {
  const user = await requireUser();

  const parsed = changeStatusSchema.safeParse({
    orderId: formData.get("orderId"),
    to: formData.get("to"),
    note: formData.get("note"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "参数不对" };
  }

  try {
    await service.changeOrderStatus(ctxFromUser(user), parsed.data);
  } catch (error) {
    return { error: messageOf(error) };
  }

  revalidatePath(`/console/orders/${parsed.data.orderId}`);
  revalidatePath("/console/orders");
  revalidatePath("/console");

  return null; // 成功：清掉之前的错误提示
}

// 批量取消（订单列表页）：返回 { error } 或 { ok: "已取消 N 单" }
export type CancelActionState = { error: string } | { ok: string } | null;

export async function cancelOrdersAction(
  _prev: CancelActionState,
  formData: FormData,
): Promise<CancelActionState> {
  const user = await requireUser();

  const parsed = cancelOrdersSchema.safeParse({
    orderIds: formData.getAll("orderIds"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查勾选的订单" };
  }

  let result: Awaited<ReturnType<typeof service.cancelOrders>>;
  try {
    result = await service.cancelOrders(ctxFromUser(user), parsed.data);
  } catch (error) {
    return { error: messageOf(error) };
  }

  revalidatePath("/console/orders");
  revalidatePath("/console/dispatch");
  revalidatePath("/console");
  for (const id of new Set(parsed.data.orderIds)) {
    revalidatePath(`/console/orders/${id}`);
  }

  return { ok: `已取消 ${result.count} 单` };
}

// 派单页用的返回状态：失败给 { error }，成功给 { ok: "已派单 2 单给 …" }
export type DispatchActionState = { error: string } | { ok: string } | null;

// 批量派单 / 改派：勾选的每张单都是一个 name="orderIds" 的复选框 → formData.getAll 拿到数组
export async function dispatchOrdersAction(
  _prev: DispatchActionState,
  formData: FormData,
): Promise<DispatchActionState> {
  const user = await requireUser();

  const parsed = dispatchOrdersSchema.safeParse({
    orderIds: formData.getAll("orderIds"),
    driverId: formData.get("driverId"),
    vehicleId: formData.get("vehicleId"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查勾选的订单和司机车辆" };
  }

  let result: Awaited<ReturnType<typeof service.dispatchOrders>>;
  try {
    result = await service.dispatchOrders(ctxFromUser(user), parsed.data);
  } catch (error) {
    return { error: messageOf(error) };
  }

  // 派单页、订单列表、概览、以及每一张被派出的订单详情，都让它们下次打开时重新查数据
  revalidatePath("/console/dispatch");
  revalidatePath("/console/orders");
  revalidatePath("/console");
  for (const id of new Set(parsed.data.orderIds)) {
    revalidatePath(`/console/orders/${id}`);
  }

  const verb = result.reassign ? "已改派" : "已派单";
  return { ok: `${verb} ${result.count} 单给 ${result.driverName} · ${result.plateNo}` };
}
