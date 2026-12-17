"use server";

import { revalidatePath } from "next/cache";
import { ctxFromUser } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/modules/iam/current-user";
import { createContactSchema, createCustomerSchema } from "./schema";
import * as service from "./service";

export type CustomerActionState = { error: string } | { ok: string } | null;

function messageOf(error: unknown): string {
  if (error instanceof AppError) return error.message;
  console.error("[customer] 未预期的错误", error);
  return "系统繁忙，请稍后再试";
}

export async function createCustomerAction(
  _prev: CustomerActionState,
  formData: FormData,
): Promise<CustomerActionState> {
  const user = await requireUser();
  const parsed = createCustomerSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone"),
    address: formData.get("address"),
    note: formData.get("note"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    const c = await service.createCustomer(ctxFromUser(user), parsed.data);
    revalidatePath("/console/customers");
    return { ok: `已添加客户「${c.name}」` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function createContactAction(
  _prev: CustomerActionState,
  formData: FormData,
): Promise<CustomerActionState> {
  const user = await requireUser();
  const parsed = createContactSchema.safeParse({
    customerId: formData.get("customerId"),
    name: formData.get("name"),
    phone: formData.get("phone"),
    title: formData.get("title"),
    isPrimary: formData.get("isPrimary"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    const contact = await service.addContact(ctxFromUser(user), parsed.data);
    revalidatePath("/console/customers");
    return { ok: `已添加联系人「${contact.name}」` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function togglePortalAction(
  _prev: CustomerActionState,
  formData: FormData,
): Promise<CustomerActionState> {
  const user = await requireUser();
  const customerId = String(formData.get("customerId") ?? "");
  const enabled = formData.get("enabled") === "true";
  if (!customerId) return { error: "缺少客户编号" };
  try {
    await service.setPortalAccess(ctxFromUser(user), { customerId, enabled });
    revalidatePath("/console/customers");
    return { ok: enabled ? "已开通客户下单门户" : "已关闭客户下单门户" };
  } catch (error) {
    return { error: messageOf(error) };
  }
}
