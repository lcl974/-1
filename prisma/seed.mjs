// 种子数据：给空数据库塞几条能看的示例数据
// 运行：npx prisma db seed（重复运行不会重复创建）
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

  const owner = await prisma.user.findUnique({ where: { email: "anji@demo.com" } });
  const dispatcher = await prisma.user.findUnique({ where: { email: "zhang@demo.com" } });

  // 时间基准：让动态时间线看起来像真的一样有先后
  const now = Date.now();
  const MIN = 60 * 1000;
  const HOUR = 60 * MIN;

  const demoOrders = [
    {
      orderNo: "YC-20261217-0001",
      status: "created",
      customerName: "城东便利店",
      customerPhone: "13800001111",
      cargoName: "瓶装饮料 20 箱",
      cargoWeightKg: 240,
      originAddress: "安吉县递铺街道仓库 A 区",
      destAddress: "安吉县昌硕街道城东便利店",
      amountCents: 18000,
      remark: "上午 10 点前送到，卸货在门口",
      timeline: [
        {
          type: "created",
          toStatus: "created",
          actorId: owner.id,
          at: new Date(now - 20 * MIN),
        },
      ],
    },
    {
      orderNo: "YC-20261217-0002",
      status: "in_transit",
      customerName: "老张水果店",
      customerPhone: "13900002222",
      cargoName: "当季水果 15 箱",
      cargoWeightKg: 180,
      originAddress: "安吉县农副产品批发市场",
      destAddress: "安吉县孝丰镇老张水果店",
      amountCents: 26000,
      remark: null,
      timeline: [
        {
          type: "created",
          toStatus: "created",
          actorId: owner.id,
          at: new Date(now - 5 * HOUR),
        },
        {
          type: "status_changed",
          fromStatus: "created",
          toStatus: "in_transit",
          actorId: dispatcher.id,
          note: "已装车出发",
          at: new Date(now - 3 * HOUR),
        },
      ],
    },
    {
      orderNo: "YC-20261217-0003",
      status: "delivered",
      customerName: "顺发五金建材",
      customerPhone: "13700003333",
      cargoName: "五金配件 8 箱",
      cargoWeightKg: 320,
      originAddress: "安吉县经济开发区物流园 3 号库",
      destAddress: "安吉县梅溪镇顺发五金",
      amountCents: 42000,
      remark: "货到付款已结清",
      timeline: [
        {
          type: "created",
          toStatus: "created",
          actorId: owner.id,
          at: new Date(now - 26 * HOUR),
        },
        {
          type: "status_changed",
          fromStatus: "created",
          toStatus: "in_transit",
          actorId: dispatcher.id,
          note: "已装车出发",
          at: new Date(now - 22 * HOUR),
        },
        {
          type: "status_changed",
          fromStatus: "in_transit",
          toStatus: "delivered",
          actorId: dispatcher.id,
          note: "客户已签收",
          at: new Date(now - 18 * HOUR),
        },
      ],
    },
  ];

  for (const { timeline, ...orderData } of demoOrders) {
    const order = await prisma.order.upsert({
      where: {
        organizationId_orderNo: { organizationId: org.id, orderNo: orderData.orderNo },
      },
      update: {}, // 已经有了就不动，保留你在页面/Studio 里改过的状态
      create: {
        ...orderData,
        organizationId: org.id,
        createdById: owner.id,
        createdAt: timeline[0].at,
      },
    });

    const activityCount = await prisma.orderActivity.count({ where: { orderId: order.id } });
    if (activityCount === 0) {
      for (const step of timeline) {
        await prisma.orderActivity.create({
          data: {
            organizationId: org.id,
            orderId: order.id,
            type: step.type,
            fromStatus: step.fromStatus ?? null,
            toStatus: step.toStatus ?? null,
            note: step.note ?? null,
            actorId: step.actorId,
            createdAt: step.at,
          },
        });
      }
    }
  }

  console.log("示例账号已就绪（密码都是 demo1234）：");
  for (const p of people) console.log(" -", p.email, "→", p.role);
  console.log("示例订单已就绪：" + demoOrders.length + " 单");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
