"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "./password";
import { loginSchema, registerSchema } from "./schema";
import { createSession, destroySession } from "./session";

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

  // 事务：组织建失败，用户也不会建出来；要么都成，要么都不成
  const user = await db.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: { name: parsed.data.orgName, slug },
    });
    return tx.user.create({
      data: {
        organizationId: org.id,
        name: parsed.data.name,
        email,
        passwordHash: hashPassword(parsed.data.password),
        role: "owner",
      },
    });
  });

  await createSession(user.id);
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
  });

  // 邮箱不存在 / 没设密码 / 密码错：返回同一句话。
  // 不给别人"这个邮箱注册过没有"的线索。
  if (!user?.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return { error: "邮箱或密码不正确" };
  }

  await createSession(user.id);
  // 司机登录直接进司机端（手机优先）；老板 / 调度进控制台
  redirect(user.role === "driver" ? "/driver" : "/console");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}
