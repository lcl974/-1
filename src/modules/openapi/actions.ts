"use server";

import { revalidatePath } from "next/cache";
import { ctxFromUser } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/modules/iam/current-user";
import { createApiKeySchema, createWebhookSchema } from "./schema";
import * as service from "./service";

export type OpenApiActionState =
  | { error: string }
  | { ok: string }
  | null;

// 新建 API Key 要显示一次原文：单独返回给客户端
export type CreateKeyResult = { error: string } | { key: string; name: string } | null;

function messageOf(error: unknown): string {
  if (error instanceof AppError) return error.message;
  console.error("[openapi] 未预期的错误", error);
  return "系统繁忙，请稍后再试";
}

export async function createApiKeyAction(
  _prev: CreateKeyResult,
  formData: FormData,
): Promise<CreateKeyResult> {
  const user = await requireUser();
  const parsed = createApiKeySchema.safeParse({
    name: formData.get("name"),
    scopes: formData.getAll("scopes"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    const created = await service.createApiKey(ctxFromUser(user), parsed.data);
    revalidatePath("/console/developers");
    return { key: created.raw, name: created.name };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function toggleApiKeyAction(
  _prev: OpenApiActionState,
  formData: FormData,
): Promise<OpenApiActionState> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const isActive = formData.get("isActive") === "true";
  try {
    await service.setApiKeyActive(ctxFromUser(user), { id, isActive });
    revalidatePath("/console/developers");
    return { ok: isActive ? "已启用" : "已停用" };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function createWebhookAction(
  _prev: OpenApiActionState,
  formData: FormData,
): Promise<OpenApiActionState> {
  const user = await requireUser();
  const parsed = createWebhookSchema.safeParse({
    url: formData.get("url"),
    events: formData.getAll("events"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    const hook = await service.createWebhook(ctxFromUser(user), parsed.data);
    revalidatePath("/console/developers");
    return { ok: `已添加 Webhook（签名密钥：${hook.secret}）` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function toggleWebhookAction(
  _prev: OpenApiActionState,
  formData: FormData,
): Promise<OpenApiActionState> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const isActive = formData.get("isActive") === "true";
  try {
    await service.setWebhookActive(ctxFromUser(user), { id, isActive });
    revalidatePath("/console/developers");
    return { ok: isActive ? "已启用" : "已停用" };
  } catch (error) {
    return { error: messageOf(error) };
  }
}
