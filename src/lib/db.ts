import { PrismaClient } from "@prisma/client";

// 开发环境热更新时会反复执行模块，避免创建一堆数据库连接
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
