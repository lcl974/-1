// 种子数据：给空数据库塞几条能看的示例数据
// 运行：npx prisma db seed
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const org = await prisma.organization.upsert({
    where: { slug: "demo-logistics" },
    update: {},
    create: {
      name: "示例物流有限公司",
      slug: "demo-logistics",
      users: {
        create: [
          { name: "安吉", email: "anji@demo.com", role: "owner" },
          { name: "张调度", email: "zhang@demo.com", role: "dispatcher" },
          { name: "李司机", email: "li@demo.com", role: "driver" },
        ],
      },
    },
  });

  console.log("已创建组织：" + org.name);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
