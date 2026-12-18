"use server";

import { revalidatePath } from "next/cache";
import { ctxFromUser } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/modules/iam/current-user";
import {
  addMemberSchema,
  createBranchSchema,
  removeMemberSchema,
  updateMemberRoleSchema,
} from "./schema";
import * as service from "./service";

export type GroupActionState = { error: string } | { ok: string } | null;

const roleLabel: Record<string, string> = {
  owner: "老板",
  dispatcher: "调度",
  driver: "司机",
};

function messageOf(error: unknown): string {
  if (error instanceof AppError) return error.message;
  console.error("[group] 未预期的错误", error);
  return "系统繁忙，请稍后再试";
}

function refreshGroupPages() {
  // 机构变了，左侧栏的切换下拉和概览都要跟着变
  revalidatePath("/console", "layout");
  revalidatePath("/console/group");
}

export async function createBranchAction(
  _prev: GroupActionState,
  formData: FormData,
): Promise<GroupActionState> {
  const user = await requireUser();
  const parsed = createBranchSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    const org = await service.createBranch(ctxFromUser(user), parsed.data);
    refreshGroupPages();
    return { ok: `已创建机构「${org.name}」，在左下角切换机构就能进入` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function addMemberAction(
  _prev: GroupActionState,
  formData: FormData,
): Promise<GroupActionState> {
  const user = await requireUser();
  const parsed = addMemberSchema.safeParse({
    organizationId: formData.get("organizationId"),
    email: formData.get("email"),
    role: formData.get("role"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    const result = await service.addMember(ctxFromUser(user), parsed.data);
    refreshGroupPages();
    return { ok: `已把 ${result.userName} 加进「${result.orgName}」` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function updateMemberRoleAction(
  _prev: GroupActionState,
  formData: FormData,
): Promise<GroupActionState> {
  const user = await requireUser();
  const parsed = updateMemberRoleSchema.safeParse({
    membershipId: formData.get("membershipId"),
    role: formData.get("role"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    const result = await service.updateMemberRole(ctxFromUser(user), parsed.data);
    refreshGroupPages();
    return {
      ok: `已把 ${result.userName} 在「${result.orgName}」的角色改成 ${roleLabel[result.role] ?? result.role}`,
    };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function removeMemberAction(
  _prev: GroupActionState,
  formData: FormData,
): Promise<GroupActionState> {
  const user = await requireUser();
  const parsed = removeMemberSchema.safeParse({
    membershipId: formData.get("membershipId"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    const result = await service.removeMember(ctxFromUser(user), parsed.data);
    refreshGroupPages();
    return { ok: `已把 ${result.userName} 从「${result.orgName}」移除` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}
