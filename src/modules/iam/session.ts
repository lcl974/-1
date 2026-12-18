import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

// 登录状态怎么记住？
// 1. 登录成功 → 生成一串随机 token，放进浏览器 Cookie
// 2. 数据库只存 token 的 SHA-256 哈希（类似密码，不存原文）
// 3. 以后每次请求，浏览器自动带上 Cookie → 我们拿它去数据库对 → 对上了就是你

const COOKIE_NAME = "yunce_session";
const SESSION_DAYS = 30;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  userId: string,
  activeOrganizationId: string | null = null,
): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await db.session.create({
    data: { tokenHash: hashToken(token), userId, activeOrganizationId, expiresAt },
  });

  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true, // 页面里的 JS 读不到它，防止 XSS 偷走
    sameSite: "lax", // 别的网站发起的请求带不上它，防 CSRF
    secure: process.env.NODE_ENV === "production", // 上线后只走 HTTPS
    expires: expiresAt,
    path: "/",
  });
}

export async function getSessionUser() {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        include: {
          organization: { include: { group: true } },
          memberships: {
            include: { organization: { include: { group: true } } },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt < new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  // 权限的唯一来源是 Membership：一个人可以在多个机构里各有各的角色。
  // 被从所有机构移除后，旧 Cookie 也不能再进系统。
  const memberships = session.user.memberships;
  if (memberships.length === 0) return null;

  const active =
    memberships.find((m) => m.organizationId === session.activeOrganizationId) ??
    memberships.find((m) => m.organizationId === session.user.organizationId) ??
    memberships[0];

  // 把"当前机构 / 当前角色"覆盖到返回对象上：
  // 页面照旧读 user.organizationId / user.role / user.organization，拿到的已经是当前机构
  return {
    ...session.user,
    organizationId: active.organizationId,
    role: active.role,
    organization: active.organization,
    sessionId: session.id,
    homeOrganizationId: session.user.organizationId,
    memberships,
  };
}

// 切换当前机构：只改这次登录的 Session，不动账号、不重新登录
export async function setActiveOrganization(
  sessionId: string,
  organizationId: string,
): Promise<void> {
  await db.session.update({
    where: { id: sessionId },
    data: { activeOrganizationId: organizationId },
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;

  if (token) {
    await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  store.delete(COOKIE_NAME);
}
