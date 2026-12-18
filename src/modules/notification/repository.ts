import { db } from "@/lib/db";

export function listNotifications(orgId: string, userId: string, take = 50) {
  return db.notification.findMany({
    where: { organizationId: orgId, userId },
    orderBy: { createdAt: "desc" },
    take,
  });
}

export function countUnread(orgId: string, userId: string) {
  return db.notification.count({
    where: { organizationId: orgId, userId, readAt: null },
  });
}

export function insertNotifications(
  rows: { orgId: string; userId: string; title: string; body?: string; link?: string }[],
) {
  if (rows.length === 0) return Promise.resolve({ count: 0 });
  return db.notification.createMany({
    data: rows.map((r) => ({
      organizationId: r.orgId,
      userId: r.userId,
      title: r.title,
      body: r.body,
      link: r.link,
    })),
  });
}

export function markRead(orgId: string, userId: string, id: string) {
  return db.notification.updateMany({
    where: { id, organizationId: orgId, userId },
    data: { readAt: new Date() },
  });
}

export function markAllRead(orgId: string, userId: string) {
  return db.notification.updateMany({
    where: { organizationId: orgId, userId, readAt: null },
    data: { readAt: new Date() },
  });
}

// 同一家机构里某个角色的所有成员（通知调度 / 老板们用）
export function listUsersByRole(orgId: string, role: string) {
  return db.user.findMany({
    where: { memberships: { some: { organizationId: orgId, role } } },
    select: { id: true },
  });
}
