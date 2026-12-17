"use server";

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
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
    customerId: formData.get("customerId"),
    customerName: formData.get("customerName"),
    customerPhone: formData.get("customerPhone"),
    cargoName: formData.get("cargoName"),
    cargoWeightKg: formData.get("cargoWeightKg"),
    originAddress: formData.get("originAddress"),
    destAddress: formData.get("destAddress"),
    amountYuan: formData.get("amountYuan"),
    remark: formData.get("remark"),
    priority: formData.get("priority"),
    dueAt: formData.get("dueAt"),
    originLat: formData.get("originLat"),
    originLng: formData.get("originLng"),
    destLat: formData.get("destLat"),
    destLng: formData.get("destLng"),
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
    // 断网 / 服务连不上时，给司机一句人话 + 提示重试
    const offline =
      error instanceof TypeError ||
      (error instanceof Error && /fetch failed|network/i.test(error.message));
    if (offline) {
      return { error: "网络连接失败，状态没有改。请恢复网络后再点一次。" };
    }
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
    reason: formData.get("reason"),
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

// ===== 签收照片 =====
// 只接受真图片：按 MIME 类型白名单 + 大小上限 5MB；文件名随机（不让用户控制路径）
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

export type PhotoActionState = { error: string } | { ok: string } | null;

export async function uploadProofPhotoAction(
  _prev: PhotoActionState,
  formData: FormData,
): Promise<PhotoActionState> {
  const user = await requireUser();

  const orderId = formData.get("orderId");
  const file = formData.get("photo");
  if (typeof orderId !== "string" || orderId.trim() === "") {
    return { error: "缺少订单编号" };
  }
  if (!(file instanceof File) || file.size === 0) {
    return { error: "请先选择一张照片" };
  }
  const ext = PHOTO_EXT[file.type];
  if (!ext) {
    return { error: "只支持 JPG / PNG / WebP 图片" };
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return { error: "照片太大了，请压缩到 5MB 以内" };
  }

  // 文件名随机，扩展名由 MIME 类型决定（不用用户给的文件名）
  const fileName = `${orderId}-${randomUUID()}${ext}`;
  const uploadDir = path.join(process.cwd(), "public", "uploads");

  try {
    await mkdir(uploadDir, { recursive: true });
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(uploadDir, fileName), buffer);
  } catch (error) {
    console.error("[orders] 保存照片失败", error);
    return { error: "保存照片失败，请再试一次" };
  }

  try {
    await service.attachProofPhoto(ctxFromUser(user), {
      orderId,
      photoUrl: `/uploads/${fileName}`,
    });
  } catch (error) {
    return { error: messageOf(error) };
  }

  revalidatePath(`/console/orders/${orderId}`);
  revalidatePath("/driver");
  return { ok: "照片已保存" };
}

// 登记收款 / 取消收款（账务状态，和订单状态分开）
export type PaymentActionState = { error: string } | { ok: string } | null;

export async function setOrderPaidAction(
  _prev: PaymentActionState,
  formData: FormData,
): Promise<PaymentActionState> {
  const user = await requireUser();
  const orderId = formData.get("orderId");
  const paid = formData.get("paid") === "true";
  if (typeof orderId !== "string" || orderId.trim() === "") {
    return { error: "缺少订单编号" };
  }
  try {
    await service.setOrderPaid(ctxFromUser(user), { orderId, paid });
    revalidatePath(`/console/orders/${orderId}`);
    return { ok: paid ? "已登记收款" : "已取消收款标记" };
  } catch (error) {
    return { error: messageOf(error) };
  }
}
