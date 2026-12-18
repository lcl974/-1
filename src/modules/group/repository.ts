import { db } from "@/lib/db";

// Repository：集团 / 机构 / 成员关系的数据库读写。
// 只有"集团管理"才走这里；日常业务仍然只认 organizationId。

export function findOrganizationWithGroup(orgId: string) {
  return db.organization.findUnique({
    where: { id: orgId },
    include: { group: true },
  });
}

export function findGroupOverview(groupId: string) {
  return db.group.findUnique({
    where: { id: groupId },
    include: {
      organizations: {
        orderBy: { createdAt: "asc" },
        include: {
          _count: { select: { memberships: true, orders: true, vehicles: true } },
          memberships: {
            orderBy: { createdAt: "asc" },
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      },
    },
  });
}

export function findOrgInGroup(groupId: string, orgId: string) {
  return db.organization.findFirst({ where: { id: orgId, groupId } });
}

export function findOrgByNameInGroup(groupId: string, name: string) {
  return db.organization.findFirst({ where: { groupId, name } });
}

export async function insertBranch(data: {
  groupId: string;
  name: string;
  slug: string;
  ownerUserId: string;
}) {
  return db.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: { name: data.name, slug: data.slug, groupId: data.groupId },
    });
    // 建机构的人自动成为这个新机构的老板，否则他切过去什么也管不了
    await tx.membership.create({
      data: { userId: data.ownerUserId, organizationId: org.id, role: "owner" },
    });
    return org;
  });
}

export function findUserByEmail(email: string) {
  return db.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true },
  });
}

export function findMembership(userId: string, organizationId: string) {
  return db.membership.findUnique({
    where: { userId_organizationId: { userId, organizationId } },
  });
}

export function findMembershipInGroup(membershipId: string, groupId: string) {
  return db.membership.findFirst({
    where: { id: membershipId, organization: { groupId } },
    include: {
      user: { select: { id: true, name: true, email: true } },
      organization: { select: { id: true, name: true } },
    },
  });
}

export function countOwners(organizationId: string) {
  return db.membership.count({ where: { organizationId, role: "owner" } });
}

export function insertMembership(data: {
  userId: string;
  organizationId: string;
  role: string;
}) {
  return db.membership.create({ data });
}

export async function updateMembershipRole(membershipId: string, role: string) {
  return db.$transaction(async (tx) => {
    const current = await tx.membership.findUnique({ where: { id: membershipId } });
    if (!current) return null;
    const updated = await tx.membership.update({
      where: { id: membershipId },
      data: { role },
    });
    // 如果这正好是对方的"主机构"，顺手把 User 上的默认角色也同步，避免登录默认值不一致
    await tx.user.updateMany({
      where: { id: current.userId, organizationId: current.organizationId },
      data: { role },
    });
    return updated;
  });
}

export async function removeMembership(membershipId: string) {
  return db.$transaction(async (tx) => {
    const current = await tx.membership.findUnique({
      where: { id: membershipId },
      include: { user: { select: { id: true, organizationId: true } } },
    });
    if (!current) return null;

    await tx.membership.delete({ where: { id: membershipId } });

    // 如果移除的是对方的"主机构"，把主机构换成他剩下的第一个机构；一个都不剩就保持原样（登录会被拦）
    if (current.user.organizationId === current.organizationId) {
      const next = await tx.membership.findFirst({
        where: { userId: current.userId },
        orderBy: { createdAt: "asc" },
      });
      if (next) {
        await tx.user.update({
          where: { id: current.userId },
          data: { organizationId: next.organizationId, role: next.role },
        });
      }
    }
    return current;
  });
}
