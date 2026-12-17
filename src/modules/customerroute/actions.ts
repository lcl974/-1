"use server";

import { revalidatePath } from "next/cache";
import { ctxFromUser } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/modules/iam/current-user";
import { createCustomerRouteSchema } from "./schema";
import * as service from "./service";

export type RouteActionState = { error: string } | { ok: string } | null;

function messageOf(error: unknown): string {
  if (error instanceof AppError) return error.message;
  console.error("[customerroute] 未预期的错误", error);
  return "系统繁忙，请稍后再试";
}

export async function createRouteAction(
  _prev: RouteActionState,
  formData: FormData,
): Promise<RouteActionState> {
  const user = await requireUser();
  const parsed = createCustomerRouteSchema.safeParse({
    customerId: formData.get("customerId"),
    originKeyword: formData.get("originKeyword"),
    destKeyword: formData.get("destKeyword"),
    priceYuan: formData.get("priceYuan"),
    note: formData.get("note"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    await service.createRoute(ctxFromUser(user), parsed.data);
    revalidatePath("/console/pricing/routes");
    return { ok: "已添加线路价" };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function deleteRouteAction(
  _prev: RouteActionState,
  formData: FormData,
): Promise<RouteActionState> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "缺少线路价编号" };
  try {
    await service.deleteRoute(ctxFromUser(user), id);
    revalidatePath("/console/pricing/routes");
    return { ok: "已删除线路价" };
  } catch (error) {
    return { error: messageOf(error) };
  }
}
