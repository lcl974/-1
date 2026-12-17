"use server";

import { revalidatePath } from "next/cache";
import { ctxFromUser } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/modules/iam/current-user";
import { quoteOrderSchema, createPricingRuleSchema } from "./schema";
import * as service from "./service";

export type PricingActionState = { error: string } | { ok: string } | null;

function messageOf(error: unknown): string {
  if (error instanceof AppError) return error.message;
  console.error("[pricing] 未预期的错误", error);
  return "系统繁忙，请稍后再试";
}

export async function createPricingRuleAction(
  _prev: PricingActionState,
  formData: FormData,
): Promise<PricingActionState> {
  const user = await requireUser();
  const parsed = createPricingRuleSchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type") ?? "weight",
    baseFeeYuan: formData.get("baseFeeYuan"),
    unitRateYuan: formData.get("unitRateYuan"),
    freeKg: formData.get("freeKg"),
    note: formData.get("note"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    const rule = await service.createPricingRule(ctxFromUser(user), parsed.data);
    revalidatePath("/console/pricing");
    return { ok: `已添加规则「${rule.name}」` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function togglePricingRuleAction(
  _prev: PricingActionState,
  formData: FormData,
): Promise<PricingActionState> {
  const user = await requireUser();
  const id = formData.get("id");
  const next = formData.get("isActive") === "true";
  if (typeof id !== "string" || id.trim() === "") {
    return { error: "缺少规则编号" };
  }
  try {
    await service.togglePricingRule(ctxFromUser(user), { id, isActive: next });
    revalidatePath("/console/pricing");
    return { ok: next ? "规则已启用" : "规则已停用" };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function quoteOrderAction(
  _prev: PricingActionState,
  formData: FormData,
): Promise<PricingActionState> {
  const user = await requireUser();
  const parsed = quoteOrderSchema.safeParse({
    cargoWeightKg: formData.get("cargoWeightKg"),
    distanceKm: formData.get("distanceKm"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    const result = await service.quoteOrder(ctxFromUser(user), parsed.data);
    if (result.quotes.length === 0) return { ok: "没有可用的计费规则（或缺少距离 / 重量），算不出价" };
    const lines = result.quotes
      .map((q) => `${q.ruleName} → ¥${(q.totalCents / 100).toFixed(2)}`)
      .join("；");
    return { ok: `${lines}。推荐价 ¥${((result.recommendedCents ?? 0) / 100).toFixed(2)}` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}
