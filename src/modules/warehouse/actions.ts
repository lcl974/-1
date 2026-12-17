"use server";

import { revalidatePath } from "next/cache";
import { ctxFromUser } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/modules/iam/current-user";
import {
  createItemSchema,
  createWarehouseSchema,
  stockAdjustSchema,
  stockInSchema,
  stockOutSchema,
} from "./schema";
import * as service from "./service";

export type WarehouseActionState = { error: string } | { ok: string } | null;

function messageOf(error: unknown): string {
  if (error instanceof AppError) return error.message;
  console.error("[warehouse] 未预期的错误", error);
  return "系统繁忙，请稍后再试";
}

export async function createWarehouseAction(
  _prev: WarehouseActionState,
  formData: FormData,
): Promise<WarehouseActionState> {
  const user = await requireUser();
  const parsed = createWarehouseSchema.safeParse({
    name: formData.get("name"),
    address: formData.get("address"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    const w = await service.createWarehouse(ctxFromUser(user), parsed.data);
    revalidatePath("/console/warehouse");
    return { ok: `已添加仓库「${w.name}」` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function createItemAction(
  _prev: WarehouseActionState,
  formData: FormData,
): Promise<WarehouseActionState> {
  const user = await requireUser();
  const parsed = createItemSchema.safeParse({
    warehouseId: formData.get("warehouseId"),
    sku: formData.get("sku"),
    name: formData.get("name"),
    unit: formData.get("unit"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    const item = await service.createItem(ctxFromUser(user), parsed.data);
    revalidatePath("/console/warehouse");
    return { ok: `已添加货物 ${item.sku} ${item.name}` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function stockInAction(
  _prev: WarehouseActionState,
  formData: FormData,
): Promise<WarehouseActionState> {
  const user = await requireUser();
  const parsed = stockInSchema.safeParse({
    itemId: formData.get("itemId"),
    quantity: formData.get("quantity"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    await service.stockIn(ctxFromUser(user), parsed.data);
    revalidatePath("/console/warehouse");
    return { ok: `已入库 ${parsed.data.quantity}` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function stockOutAction(
  _prev: WarehouseActionState,
  formData: FormData,
): Promise<WarehouseActionState> {
  const user = await requireUser();
  const parsed = stockOutSchema.safeParse({
    itemId: formData.get("itemId"),
    quantity: formData.get("quantity"),
    orderId: formData.get("orderId"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    await service.stockOut(ctxFromUser(user), parsed.data);
    revalidatePath("/console/warehouse");
    return { ok: `已出库 ${parsed.data.quantity}` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function stockAdjustAction(
  _prev: WarehouseActionState,
  formData: FormData,
): Promise<WarehouseActionState> {
  const user = await requireUser();
  const parsed = stockAdjustSchema.safeParse({
    itemId: formData.get("itemId"),
    quantity: formData.get("quantity"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    await service.stockAdjust(ctxFromUser(user), parsed.data);
    revalidatePath("/console/warehouse");
    return { ok: "库存已调整" };
  } catch (error) {
    return { error: messageOf(error) };
  }
}
