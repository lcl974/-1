// 种子数据：给空数据库塞几条能看的示例数据
// 运行：npx prisma db seed
import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "demo1234";

// 和 src/modules/iam/password.ts 用的是同一种算法
function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

async function main() {
  const org = await prisma.organization.upsert({
    where: { slug: "demo-logistics" },
    update: {},
    create: { name: "示例物流有限公司", slug: "demo-logistics" },
  });

  const people = [
    { name: "安吉", email: "anji@demo.com", role: "owner" },
    { name: "张调度", email: "zhang@demo.com", role: "dispatcher" },
    { name: "李司机", email: "li@demo.com", role: "driver" },
  ];

  for (const p of people) {
    const passwordHash = hashPassword(DEMO_PASSWORD);
    await prisma.user.upsert({
      where: { email: p.email },
      update: { name: p.name, organizationId: org.id, role: p.role, passwordHash },
      create: { ...p, organizationId: org.id, passwordHash },
    });
  }

  console.log("示例账号已就绪（密码都是 demo1234）：");
  for (const p of people) console.log(" -", p.email, "→", p.role);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
