import type { Ctx } from "@/lib/ctx";
import * as repo from "./repository";

// 站内通知：只读自己的；发送由订单业务调用。

export function listMyNotifications(ctx: Ctx) {
  return repo.listNotifications(ctx.orgId, ctx.userId);
}

export function countMyUnread(ctx: Ctx) {
  return repo.countUnread(ctx.orgId, ctx.userId);
}

export function markNotificationRead(ctx: Ctx, id: string) {
  return repo.markRead(ctx.orgId, ctx.userId, id);
}

export function markAllNotificationsRead(ctx: Ctx) {
  return repo.markAllRead(ctx.orgId, ctx.userId);
}

// 给一批人发同一条通知（失败不抛出：通知是附属品，不能把主业务搞挂）
export async function notifyUsers(
  orgId: string,
  userIds: string[],
  message: { title: string; body?: string; link?: string },
) {
  const unique = [...new Set(userIds)].filter(Boolean);
  if (unique.length === 0) return;
  try {
    await repo.insertNotifications(
      unique.map((userId) => ({ orgId, userId, ...message })),
    );
  } catch (error) {
    console.error("[notification] 发送失败", error);
  }
}

// 某个角色的所有用户 id（订单模块发超时提醒用）
export async function usersByRole(orgId: string, role: string): Promise<string[]> {
  const users = await repo.listUsersByRole(orgId, role);
  return users.map((u) => u.id);
}

// 给某个角色的所有人发
export async function notifyRole(
  orgId: string,
  role: string,
  message: { title: string; body?: string; link?: string },
) {
  try {
    const users = await repo.listUsersByRole(orgId, role);
    await notifyUsers(orgId, users.map((u) => u.id), message);
  } catch (error) {
    console.error("[notification] 发送失败", error);
  }
}
