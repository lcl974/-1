"use server";

import { revalidatePath } from "next/cache";
import { ctxFromUser } from "@/lib/ctx";
import { requireUser } from "@/modules/iam/current-user";
import * as service from "./service";

// 点「标为已读」/「全部已读」之后重新渲染页面
export async function markReadAction(_prev: unknown, formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (id) await service.markNotificationRead(ctxFromUser(user), id);
  revalidatePath("/console/notifications");
  return null;
}

export async function markAllReadAction() {
  const user = await requireUser();
  await service.markAllNotificationsRead(ctxFromUser(user));
  revalidatePath("/console/notifications");
}
