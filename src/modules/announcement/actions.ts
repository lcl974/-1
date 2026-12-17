"use server";

import { revalidatePath } from "next/cache";
import { ctxFromUser } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/modules/iam/current-user";
import { createAnnouncementSchema } from "./schema";
import * as service from "./service";

export type AnnouncementActionState = { error: string } | { ok: string } | null;

function messageOf(error: unknown): string {
  if (error instanceof AppError) return error.message;
  console.error("[announcement] 未预期的错误", error);
  return "系统繁忙，请稍后再试";
}

export async function createAnnouncementAction(
  _prev: AnnouncementActionState,
  formData: FormData,
): Promise<AnnouncementActionState> {
  const user = await requireUser();
  const parsed = createAnnouncementSchema.safeParse({
    title: formData.get("title"),
    body: formData.get("body"),
    pinned: formData.get("pinned"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }
  try {
    const a = await service.createAnnouncement(ctxFromUser(user), parsed.data);
    revalidatePath("/console/announcements");
    return { ok: `已发布公告「${a.title}」` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function markAnnouncementReadAction(
  _prev: AnnouncementActionState,
  formData: FormData,
): Promise<AnnouncementActionState> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "缺少公告编号" };
  try {
    await service.markAnnouncementRead(ctxFromUser(user), id);
    revalidatePath("/console/announcements");
    return null;
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function markAllAnnouncementsReadAction(): Promise<AnnouncementActionState> {
  const user = await requireUser();
  try {
    await service.markAllAnnouncementsRead(ctxFromUser(user));
    revalidatePath("/console/announcements");
    return { ok: "已全部标为已读" };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function deleteAnnouncementAction(
  _prev: AnnouncementActionState,
  formData: FormData,
): Promise<AnnouncementActionState> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "缺少公告编号" };
  try {
    await service.deleteAnnouncement(ctxFromUser(user), id);
    revalidatePath("/console/announcements");
    return { ok: "已删除公告" };
  } catch (error) {
    return { error: messageOf(error) };
  }
}
