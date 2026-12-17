import type { Ctx } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import * as repo from "./repository";
import * as notificationService from "@/modules/notification/service";
import type { CreateAnnouncementInput } from "./schema";

// 公告：老板 / 调度能发能删；所有角色都能看、能标已读
export function canManageAnnouncements(role: string): boolean {
  return role === "owner" || role === "dispatcher";
}

export async function listAnnouncements(ctx: Ctx) {
  const rows = await repo.listAnnouncements(ctx.orgId, ctx.userId);
  return rows.map((a) => ({
    id: a.id,
    title: a.title,
    body: a.body,
    pinned: a.pinned,
    authorName: a.author?.name ?? "系统",
    createdAt: a.createdAt,
    readCount: a._count.reads,
    isRead: a.reads.length > 0,
  }));
}

export function countUnread(ctx: Ctx) {
  return repo.countUnreadAnnouncements(ctx.orgId, ctx.userId);
}

export async function createAnnouncement(ctx: Ctx, input: CreateAnnouncementInput) {
  if (!canManageAnnouncements(ctx.role)) {
    throw new AppError("FORBIDDEN", "当前身份不能发布公告", 403);
  }
  const created = await repo.insertAnnouncement({
    orgId: ctx.orgId,
    title: input.title,
    body: input.body,
    pinned: input.pinned,
    authorId: ctx.userId,
  });

  // 站内消息：给同公司其他人各发一条「新公告：<标题>」，点开直接去公告页
  // （失败不影响发布：通知是附属品）
  try {
    const others = await repo.listOrgUserIds(ctx.orgId, ctx.userId);
    await notificationService.notifyUsers(
      ctx.orgId,
      others.map((u) => u.id),
      {
        title: `新公告：${created.title}`,
        body: created.body.length > 80 ? created.body.slice(0, 80) + "…" : created.body,
        link: "/console/announcements",
      },
    );
  } catch (error) {
    console.error("[announcement] 发通知失败", error);
  }

  // 发布人自己算已读
  await repo.markRead(ctx.orgId, created.id, ctx.userId);
  return created;
}

export async function markAnnouncementRead(ctx: Ctx, id: string) {
  const found = await repo.findAnnouncementById(ctx.orgId, id);
  if (!found) throw new AppError("ANNOUNCEMENT_NOT_FOUND", "公告不存在，或者不属于你的公司", 404);
  return repo.markRead(ctx.orgId, id, ctx.userId);
}

export function markAllAnnouncementsRead(ctx: Ctx) {
  return repo.markAllRead(ctx.orgId, ctx.userId);
}

export async function deleteAnnouncement(ctx: Ctx, id: string) {
  if (!canManageAnnouncements(ctx.role)) {
    throw new AppError("FORBIDDEN", "当前身份不能删除公告", 403);
  }
  const result = await repo.deleteAnnouncement(ctx.orgId, id);
  if (result.count === 0) throw new AppError("ANNOUNCEMENT_NOT_FOUND", "公告不存在", 404);
  return result;
}
