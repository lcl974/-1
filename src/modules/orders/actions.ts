"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/modules/iam/current-user";
import {
  assignOrderSchema,
  changeStatusSchema,
  createOrderSchema,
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

export async function assignOrderAction(
  _prev: OrderActionState,
  formData: FormData,
): Promise<OrderActionState> {
  const user = await requireUser();

  const parsed = assignOrderSchema.safeParse({
    orderId: formData.get("orderId"),
    driverId: formData.get("driverId"),
    vehicleId: formData.get("vehicleId"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请选择司机和车辆" };
  }

  try {
    await service.assignOrder(ctxFromUser(user), parsed.data);
  } catch (error) {
    return { error: messageOf(error) };
  }

  revalidatePath(`/console/orders/${parsed.data.orderId}`);
  revalidatePath("/console/orders");
  revalidatePath("/console");

  return null;
}
