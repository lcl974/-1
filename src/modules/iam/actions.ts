"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "./password";
import { loginSchema, registerSchema } from "./schema";
import {
  createSession,
  destroySession,
  setActiveOrganization,
} from "./session";
import { requireUser } from "./current-user";

export type AuthState = { error: string } | null;

// 注册 = 开一家新公司 + 创建老板账号，一次事务完成
export async function registerAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = registerSchema.safeParse({
    orgName: formData.get("orgName"),
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return { error: "这个邮箱已经注册过了，直接登录吧" };

  const slug = "org-" + randomBytes(4).toString("hex");
  const groupSlug = "group-" + randomBytes(4).toString("hex");

  // 事务：集团 / 机构 / 用户 / 成员关系要么都成，要么都不成
  const user = await db.$transaction(async (tx) => {
    const group = await tx.group.create({
      data: { name: parsed.data.orgName, slug: groupSlug },
    });
    const org = await tx.organization.create({
      data: { name: parsed.data.orgName, slug, groupId: group.id },
    });
    const created = await tx.user.create({
      data: {
        organizationId: org.id,
        name: parsed.data.name,
        email,
        passwordHash: hashPassword(parsed.data.password),
        role: "owner",
      },
    });
    // 权限来源是 Membership：注册的人在他自己的机构里是老板
    await tx.membership.create({
      data: { userId: created.id, organizationId: org.id, role: "owner" },
    });
    return created;
  });

  await createSession(user.id, user.organizationId);
  redirect("/console");
}

export async function loginAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请检查填写内容" };
  }

  const user = await db.user.findUnique({
    where: { email: parsed.data.email.toLowerCase() },
    include: {
      memberships: { include: { organization: true }, orderBy: { createdAt: "asc" } },
    },
  });

  // 邮箱不存在 / 没设密码 / 密码错：返回同一句话。
  // 不给别人"这个邮箱注册过没有"的线索。
  if (!user?.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return { error: "邮箱或密码不正确" };
  }

  if (user.memberships.length === 0) {
    return { error: "这个账号还没有加入任何机构，请联系公司老板把你加进机构" };
  }

  // 默认进主机构；主机构不在成员关系里就进第一个加入的机构
  const home =
    user.memberships.find((m) => m.organizationId === user.organizationId) ??
    user.memberships[0];

  await createSession(user.id, home.organizationId);
  // 司机登录直接进司机端（手机优先）；老板 / 调度进控制台
  redirect(home.role === "driver" ? "/driver" : "/console");
}

// 切换当前机构：表单只传 organizationId，必须命中自己的 Membership 才生效
export async function switchOrganizationAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const organizationId = String(formData.get("organizationId") ?? "");
  const target = user.memberships.find((m) => m.organizationId === organizationId);

  if (!target) {
    // 伪造 / 已经不在这个机构：忽略，回到当前身份对应的首页
    redirect(user.role === "driver" ? "/driver" : "/console");
  }

  await setActiveOrganization(user.sessionId, target.organizationId);
  // 当前机构变了：左侧栏（机构名、角色、菜单）和所有页面缓存都要失效，否则布局还是旧机构
  revalidatePath("/", "layout");
  redirect(target.role === "driver" ? "/driver" : "/console");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}
