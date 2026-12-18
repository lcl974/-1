import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { Ctx } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import * as repo from "./repository";
import type {
  AddMemberInput,
  CreateBranchInput,
  RemoveMemberInput,
  UpdateMemberRoleInput,
} from "./schema";

// Service：集团 / 机构 / 成员的业务规则。
// 只有"当前机构里的老板"能管理集团；所有目标机构都必须属于当前集团。

export function canManageGroup(role: string): boolean {
  return role === "owner";
}

async function getGroupForOwner(ctx: Ctx) {
  if (!canManageGroup(ctx.role)) {
    throw new AppError("FORBIDDEN", "只有老板可以管理集团和机构", 403);
  }
  const org = await repo.findOrganizationWithGroup(ctx.orgId);
  if (!org?.group) {
    throw new AppError("GROUP_NOT_FOUND", "当前机构还没有加入集团", 404);
  }
  return { org, group: org.group };
}

export async function getGroupOverview(ctx: Ctx) {
  const { group } = await getGroupForOwner(ctx);
  const data = await repo.findGroupOverview(group.id);
  if (!data) throw new AppError("GROUP_NOT_FOUND", "集团不存在", 404);
  return { group: data, currentOrgId: ctx.orgId };
}

export async function createBranch(ctx: Ctx, input: CreateBranchInput) {
  const { group } = await getGroupForOwner(ctx);

  const exists = await repo.findOrgByNameInGroup(group.id, input.name);
  if (exists) {
    throw new AppError("BRANCH_EXISTS", "集团里已经有同名机构了", 409);
  }

  try {
    return await repo.insertBranch({
      groupId: group.id,
      name: input.name,
      slug: "org-" + randomBytes(4).toString("hex"),
      ownerUserId: ctx.userId,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError("BRANCH_EXISTS", "机构标识重复了，请再点一次", 409);
    }
    throw error;
  }
}

export async function addMember(ctx: Ctx, input: AddMemberInput) {
  const { group } = await getGroupForOwner(ctx);

  const org = await repo.findOrgInGroup(group.id, input.organizationId);
  if (!org) {
    throw new AppError("ORG_NOT_IN_GROUP", "只能把成员加到本集团的机构里", 400);
  }

  const user = await repo.findUserByEmail(input.email);
  if (!user) {
    throw new AppError(
      "USER_NOT_FOUND",
      "这个邮箱还没有注册，请对方先用这个邮箱注册账号，再把他加进机构",
      404,
    );
  }

  const existing = await repo.findMembership(user.id, org.id);
  if (existing) {
    throw new AppError("MEMBER_EXISTS", "这个人已经在这个机构里了", 409);
  }

  await repo.insertMembership({
    userId: user.id,
    organizationId: org.id,
    role: input.role,
  });

  return { userName: user.name, orgName: org.name, role: input.role };
}

export async function updateMemberRole(ctx: Ctx, input: UpdateMemberRoleInput) {
  const { group } = await getGroupForOwner(ctx);

  const membership = await repo.findMembershipInGroup(input.membershipId, group.id);
  if (!membership) {
    throw new AppError("MEMBER_NOT_FOUND", "成员不存在，或者不在本集团里", 404);
  }
  if (membership.userId === ctx.userId) {
    throw new AppError("CANNOT_CHANGE_SELF", "不能修改自己的角色，请让另一位老板操作", 403);
  }
  if (membership.role === "owner" && input.role !== "owner") {
    const owners = await repo.countOwners(membership.organizationId);
    if (owners <= 1) {
      throw new AppError("LAST_OWNER", "每个机构至少要保留一名老板", 409);
    }
  }

  const updated = await repo.updateMembershipRole(membership.id, input.role);
  if (!updated) throw new AppError("MEMBER_NOT_FOUND", "成员不存在", 404);
  return { userName: membership.user.name, orgName: membership.organization.name, role: input.role };
}

export async function removeMember(ctx: Ctx, input: RemoveMemberInput) {
  const { group } = await getGroupForOwner(ctx);

  const membership = await repo.findMembershipInGroup(input.membershipId, group.id);
  if (!membership) {
    throw new AppError("MEMBER_NOT_FOUND", "成员不存在，或者不在本集团里", 404);
  }
  if (membership.userId === ctx.userId) {
    throw new AppError("CANNOT_REMOVE_SELF", "不能移除自己", 403);
  }
  if (membership.role === "owner") {
    const owners = await repo.countOwners(membership.organizationId);
    if (owners <= 1) {
      throw new AppError("LAST_OWNER", "每个机构至少要保留一名老板", 409);
    }
  }

  const removed = await repo.removeMembership(membership.id);
  if (!removed) throw new AppError("MEMBER_NOT_FOUND", "成员不存在", 404);
  return { userName: membership.user.name, orgName: membership.organization.name };
}
