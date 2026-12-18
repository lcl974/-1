import { db } from "@/lib/db";

// Repository：只跟数据库打交道，永远带 orgId。

// 公告列表：置顶的排前面，其余按发布时间从新到旧；附带发布人、已读数和「我读没读」
export function listAnnouncements(orgId: string, userId: string, take = 50) {
  return db.announcement.findMany({
    where: { organizationId: orgId },
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
    take,
    include: {
      author: { select: { name: true } },
      _count: { select: { reads: true } },
      reads: { where: { userId }, select: { id: true } },
    },
  });
}

// 我还没读的公告数（公告页和侧边栏角标用）
export function countUnreadAnnouncements(orgId: string, userId: string) {
  return db.announcement.count({
    where: { organizationId: orgId, reads: { none: { userId } } },
  });
}

export function insertAnnouncement(data: {
  orgId: string;
  title: string;
  body: string;
  pinned: boolean;
  authorId: string;
}) {
  return db.announcement.create({
    data: {
      organizationId: data.orgId,
      title: data.title,
      body: data.body,
      pinned: data.pinned,
      authorId: data.authorId,
    },
  });
}

// 记住「我读过这条」：unique(announcementId, userId)，重复点不会报错
export function markRead(orgId: string, announcementId: string, userId: string) {
  return db.announcementRead.upsert({
    where: { announcementId_userId: { announcementId, userId } },
    update: {},
    create: { organizationId: orgId, announcementId, userId },
  });
}

export function markAllRead(orgId: string, userId: string) {
  return db.$transaction(async (tx) => {
    const all = await tx.announcement.findMany({
      where: { organizationId: orgId },
      select: { id: true },
    });
    if (all.length === 0) return { count: 0 };
    // 逐条 upsert：SQLite 的 createMany 不支持 skipDuplicates 参数
    for (const a of all) {
      await tx.announcementRead.upsert({
        where: { announcementId_userId: { announcementId: a.id, userId } },
        update: {},
        create: { organizationId: orgId, announcementId: a.id, userId },
      });
    }
    return { count: all.length };
  });
}

export function findAnnouncementById(orgId: string, id: string) {
  return db.announcement.findFirst({ where: { id, organizationId: orgId } });
}

export function deleteAnnouncement(orgId: string, id: string) {
  return db.announcement.deleteMany({ where: { id, organizationId: orgId } });
}

// 同机构里的成员名单（发布公告后批量提醒用）
export function listOrgUserIds(orgId: string, excludeUserId: string) {
  return db.user.findMany({
    where: {
      id: { not: excludeUserId },
      memberships: { some: { organizationId: orgId } },
    },
    select: { id: true },
  });
}
