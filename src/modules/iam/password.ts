import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

// 密码绝不明文存数据库。
// 做法：每个密码配一把随机"盐"，用 scrypt 单向算出一个指纹存起来。
// 单向 = 能从密码算出指纹，不能从指纹反推密码。

const KEY_LENGTH = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, KEY_LENGTH).toString("hex");
  // 格式：算法$盐$指纹 —— 以后换算法也认得出来
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;

  const candidate = scryptSync(password, salt, KEY_LENGTH);
  const expected = Buffer.from(hash, "hex");
  if (candidate.length !== expected.length) return false;

  // timingSafeEqual：比较耗时固定，防止别人通过响应时间一点点猜出指纹
  return timingSafeEqual(candidate, expected);
}
