"use server";

import { revalidatePath } from "next/cache";
import { ctxFromUser } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/modules/iam/current-user";
import { createDriverSchema, createVehicleSchema } from "./schema";
import * as service from "./service";

export type FleetActionState = { error: string } | { ok: string } | null;

function messageOf(error: unknown): string {
  if (error instanceof AppError) return error.message;
  console.error("[fleet] 未预期的错误", error);
  return "系统繁忙，请稍后再试";
}

export async function createVehicleAction(
  _prev: FleetActionState,
  formData: FormData,
): Promise<FleetActionState> {
  const user = await requireUser();

  const parsed = createVehicleSchema.safeParse({
    plateNo: formData.get("plateNo"),
    vehicleType: formData.get("vehicleType"),
    capacityKg: formData.get("capacityKg"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }

  try {
    const vehicle = await service.createVehicle(ctxFromUser(user), parsed.data);
    revalidatePath("/console/fleet");
    revalidatePath("/console");
    return { ok: `已添加车辆 ${vehicle.plateNo}` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function createDriverAction(
  _prev: FleetActionState,
  formData: FormData,
): Promise<FleetActionState> {
  const user = await requireUser();

  const parsed = createDriverSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }

  try {
    const driver = await service.createDriver(ctxFromUser(user), parsed.data);
    revalidatePath("/console/fleet");
    revalidatePath("/console");
    return { ok: `司机账号已创建：${driver.email}，把邮箱和初始密码告诉对方即可登录` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

// 司机端上报位置：浏览器 Geolocation 拿到坐标后调这个
export async function reportPositionAction(
  _prev: FleetActionState,
  formData: FormData,
): Promise<FleetActionState> {
  const user = await requireUser();

  const lat = Number(formData.get("latitude"));
  const lng = Number(formData.get("longitude"));
  const accRaw = formData.get("accuracy");
  const accuracy = accRaw == null || accRaw === "" ? undefined : Number(accRaw);
  const orderId = formData.get("orderId");
  const orderIdStr = typeof orderId === "string" && orderId.trim() !== "" ? orderId.trim() : null;

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { error: "位置坐标不合法" };
  }

  try {
    await service.reportPosition(ctxFromUser(user), {
      latitude: lat,
      longitude: lng,
      accuracy: Number.isFinite(accuracy) ? accuracy : undefined,
      orderId: orderIdStr,
    });
    return { ok: "位置已记录" };
  } catch (error) {
    return { error: messageOf(error) };
  }
}
