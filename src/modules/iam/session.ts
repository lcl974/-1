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

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await db.session.create({
    data: { tokenHash: hashToken(token), userId, expiresAt },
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
    include: { user: { include: { organization: true } } },
  });

  if (!session) return null;

  if (session.expiresAt < new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  return session.user; // 带上 organization，页面直接用
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;

  if (token) {
    await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  store.delete(COOKIE_NAME);
}
