// 种子数据：给空数据库塞几条能看的示例数据
// 运行：npx prisma db seed
// 说明：示例车辆、示例订单（YC-...-0001 ~ 0006）每次运行都会恢复成下面的演示状态；
//       你自己新建的订单（0007 起）和注册的账号不会被删除。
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
  // 集团：示例物流集团下面挂两家机构（总公司 + 安吉分公司），用来演示「集团 + 多机构切换」
  const group = await prisma.group.upsert({
    where: { slug: "demo-group" },
    update: { name: "示例物流集团" },
    create: { name: "示例物流集团", slug: "demo-group" },
  });

  const org = await prisma.organization.upsert({
    where: { slug: "demo-logistics" },
    update: { name: "示例物流有限公司", groupId: group.id },
    create: { name: "示例物流有限公司", slug: "demo-logistics", groupId: group.id },
  });

  const people = [
    { name: "安吉", email: "anji@demo.com", role: "owner" },
    { name: "张调度", email: "zhang@demo.com", role: "dispatcher" },
    { name: "李司机", email: "li@demo.com", role: "driver" },
  ];

  for (const p of people) {
    const passwordHash = hashPassword(DEMO_PASSWORD);
    const saved = await prisma.user.upsert({
      where: { email: p.email },
      update: { name: p.name, organizationId: org.id, role: p.role, passwordHash },
      create: { ...p, organizationId: org.id, passwordHash },
    });
    // 权限来源是 Membership：在示例物流有限公司里，他们分别是老板 / 调度 / 司机
    await prisma.membership.upsert({
      where: { userId_organizationId: { userId: saved.id, organizationId: org.id } },
      update: { role: p.role },
      create: { userId: saved.id, organizationId: org.id, role: p.role },
    });
  }

  const owner = await prisma.user.findUnique({ where: { email: "anji@demo.com" } });
  const dispatcher = await prisma.user.findUnique({ where: { email: "zhang@demo.com" } });
  const driverLi = await prisma.user.findUnique({ where: { email: "li@demo.com" } });

  // 第二家机构：挂在同一集团下，数据与总公司完全隔离，用来演示切换机构
  const branch = await prisma.organization.upsert({
    where: { slug: "demo-logistics-anji" },
    update: { name: "示例物流·安吉分公司", groupId: group.id },
    create: { name: "示例物流·安吉分公司", slug: "demo-logistics-anji", groupId: group.id },
  });

  // 安吉在总公司是老板、在分公司是调度：同一个账号在不同机构角色不同
  await prisma.membership.upsert({
    where: { userId_organizationId: { userId: owner.id, organizationId: branch.id } },
    update: { role: "dispatcher" },
    create: { userId: owner.id, organizationId: branch.id, role: "dispatcher" },
  });

  // 分公司自己的司机：王师傅（密码也是 demo1234）
  const branchDriver = await prisma.user.upsert({
    where: { email: "wang@demo.com" },
    update: {
      name: "王师傅",
      organizationId: branch.id,
      role: "driver",
      passwordHash: hashPassword(DEMO_PASSWORD),
    },
    create: {
      name: "王师傅",
      email: "wang@demo.com",
      passwordHash: hashPassword(DEMO_PASSWORD),
      organizationId: branch.id,
      role: "driver",
    },
  });
  await prisma.membership.upsert({
    where: { userId_organizationId: { userId: branchDriver.id, organizationId: branch.id } },
    update: { role: "driver" },
    create: { userId: branchDriver.id, organizationId: branch.id, role: "driver" },
  });

  // 示例车辆（同一家公司里车牌号唯一）
  const vehicleSpecs = [
    { plateNo: "浙E8K521", vehicleType: "厢式货车", capacityKg: 2000 },
    { plateNo: "浙E6T902", vehicleType: "面包车", capacityKg: 800 },
  ];
  const vehicleByPlate = {};
  for (const v of vehicleSpecs) {
    vehicleByPlate[v.plateNo] = await prisma.vehicle.upsert({
      where: {
        organizationId_plateNo: { organizationId: org.id, plateNo: v.plateNo },
      },
      update: { vehicleType: v.vehicleType, capacityKg: v.capacityKg, isActive: true },
      create: { ...v, organizationId: org.id },
    });
  }
  const truck = vehicleByPlate["浙E8K521"];
  const van = vehicleByPlate["浙E6T902"];

  // 时间基准：让动态时间线看起来像真的一样有先后
  const now = Date.now();
  const MIN = 60 * 1000;
  const HOUR = 60 * MIN;

  // 6 条示例订单覆盖 5 种状态，其中待处理有 2 单，方便在「派单」页多选演示：
  // 0001 待处理（未派单）· 0002 已派单（李司机）· 0003 运输中（李司机）
  // 0004 已送达（李司机）· 0005 已取消（未派单，所以司机看不到）· 0006 待处理（第二单）
  const demoOrders = [
    {
      orderNo: "YC-20261217-0001",
      originLat: 30.638,
      originLng: 119.680,
      destLat: 30.642,
      destLng: 119.692,
      status: "created",
      customerName: "城东便利店",
      customerPhone: "13800001111",
      cargoName: "瓶装饮料 20 箱",
      cargoWeightKg: 240,
      originAddress: "安吉县递铺街道仓库 A 区",
      destAddress: "安吉县昌硕街道城东便利店",
      amountCents: 18000,
      remark: "上午 10 点前送到，卸货在门口",
      driverId: null,
      vehicleId: null,
      timeline: [
        {
          type: "created",
          toStatus: "created",
          actorId: owner.id,
          at: new Date(now - 30 * MIN),
        },
      ],
    },
    {
      orderNo: "YC-20261217-0002",
      priority: "urgent",
      originLat: 30.63,
      originLng: 119.685,
      destLat: 30.558,
      destLng: 119.552,
      status: "assigned",
      customerName: "老张水果店",
      customerPhone: "13900002222",
      cargoName: "当季水果 15 箱",
      cargoWeightKg: 180,
      originAddress: "安吉县农副产品批发市场",
      destAddress: "安吉县孝丰镇老张水果店",
      amountCents: 26000,
      remark: "明早 7 点前到市场装货",
      driverId: driverLi.id,
      vehicleId: truck.id,
      timeline: [
        {
          type: "created",
          toStatus: "created",
          actorId: owner.id,
          at: new Date(now - 2 * HOUR),
        },
        {
          type: "assigned",
          fromStatus: "created",
          toStatus: "assigned",
          actorId: dispatcher.id,
          note: "李司机 · 浙E8K521",
          at: new Date(now - 90 * MIN),
        },
      ],
    },
    {
      orderNo: "YC-20261217-0003",
      originLat: 30.615,
      originLng: 119.672,
      destLat: 30.592,
      destLng: 119.785,
      status: "in_transit",
      customerName: "顺发五金建材",
      customerPhone: "13700003333",
      cargoName: "五金配件 8 箱",
      cargoWeightKg: 320,
      originAddress: "安吉县经济开发区物流园 3 号库",
      destAddress: "安吉县梅溪镇顺发五金",
      amountCents: 42000,
      remark: "货到付款已结清",
      driverId: driverLi.id,
      vehicleId: van.id,
      timeline: [
        {
          type: "created",
          toStatus: "created",
          actorId: owner.id,
          at: new Date(now - 6 * HOUR),
        },
        {
          type: "assigned",
          fromStatus: "created",
          toStatus: "assigned",
          actorId: dispatcher.id,
          note: "李司机 · 浙E6T902",
          at: new Date(now - 5 * HOUR),
        },
        {
          type: "status_changed",
          fromStatus: "assigned",
          toStatus: "in_transit",
          actorId: driverLi.id,
          note: "已装车出发",
          at: new Date(now - 4 * HOUR),
        },
      ],
    },
    {
      orderNo: "YC-20261217-0004",
      originLat: 30.52,
      originLng: 119.61,
      destLat: 30.632,
      destLng: 119.688,
      status: "delivered",
      customerName: "安吉白茶合作社",
      customerPhone: "13600004444",
      cargoName: "茶叶礼盒 30 箱",
      cargoWeightKg: 150,
      originAddress: "安吉县溪龙乡白茶市场",
      destAddress: "安吉县昌硕街道特产门店",
      amountCents: 36000,
      remark: "轻拿轻放，不能挤压",
      driverId: driverLi.id,
      vehicleId: truck.id,
      timeline: [
        {
          type: "created",
          toStatus: "created",
          actorId: owner.id,
          at: new Date(now - 28 * HOUR),
        },
        {
          type: "assigned",
          fromStatus: "created",
          toStatus: "assigned",
          actorId: dispatcher.id,
          note: "李司机 · 浙E8K521",
          at: new Date(now - 26 * HOUR),
        },
        {
          type: "status_changed",
          fromStatus: "assigned",
          toStatus: "in_transit",
          actorId: driverLi.id,
          note: "已装车出发",
          at: new Date(now - 25 * HOUR),
        },
        {
          type: "status_changed",
          fromStatus: "in_transit",
          toStatus: "delivered",
          actorId: driverLi.id,
          note: "客户已签收",
          at: new Date(now - 21 * HOUR),
        },
      ],
    },
    {
      orderNo: "YC-20261217-0005",
      status: "cancelled",
      customerName: "城北装修队",
      customerPhone: "13500005555",
      cargoName: "瓷砖 40 箱",
      cargoWeightKg: 800,
      originAddress: "安吉县建材市场 B 区",
      destAddress: "安吉县递铺街道城北工地",
      amountCents: 30000,
      remark: "工地临时改期，先取消",
      driverId: null,
      vehicleId: null,
      timeline: [
        {
          type: "created",
          toStatus: "created",
          actorId: owner.id,
          at: new Date(now - 8 * HOUR),
        },
        {
          type: "status_changed",
          fromStatus: "created",
          toStatus: "cancelled",
          actorId: dispatcher.id,
          note: "工地临时改期",
          at: new Date(now - 7 * HOUR),
        },
      ],
    },
    {
      orderNo: "YC-20261217-0006",
      originLat: 30.64,
      originLng: 119.69,
      destLat: 30.558,
      destLng: 119.552,
      status: "created",
      customerName: "老街粮油店",
      customerPhone: "13400006666",
      cargoName: "大米 10 袋",
      cargoWeightKg: 250,
      originAddress: "安吉县递铺街道粮油批发部",
      destAddress: "安吉县孝丰镇老街粮油店",
      amountCents: 22000,
      remark: "下午 3 点前送到，可以拼车",
      driverId: null,
      vehicleId: null,
      timeline: [
        {
          type: "created",
          toStatus: "created",
          actorId: owner.id,
          at: new Date(now - 20 * MIN),
        },
      ],
    },
  ];

  for (const { timeline, ...orderData } of demoOrders) {
    const assignedStep = timeline.find((s) => s.type === "assigned");
    const deliveredStep = timeline.find((s) => s.toStatus === "delivered");
    const data = {
      ...orderData,
      // 要求送达时间（演示超时）：0003 运输中且要求 2 小时前送达 → 看板会标超时并提醒；0002 要求明天送达
      ...(orderData.orderNo === "YC-20261217-0003" ? { dueAt: new Date(now - 2 * HOUR) } : {}),
      ...(orderData.orderNo === "YC-20261217-0002" ? { dueAt: new Date(now + 24 * HOUR) } : {}),
      createdAt: timeline[0].at,
      assignedAt: assignedStep ? assignedStep.at : null,
      deliveredAt: deliveredStep ? deliveredStep.at : null,
      createdById: owner.id,
    };

    const order = await prisma.order.upsert({
      where: {
        organizationId_orderNo: { organizationId: org.id, orderNo: orderData.orderNo },
      },
      update: data, // 每次重新 seed 都把 6 条示例订单恢复成演示状态
      create: {
        ...data,
        orderNo: orderData.orderNo,
        organizationId: org.id,
      },
    });

    // 示例订单的动态按时间线重建，保证和上面的状态对得上
    await prisma.orderActivity.deleteMany({
      where: { organizationId: org.id, orderId: order.id },
    });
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

  // ===== 安吉分公司的示例数据（与总公司完全隔离，用来演示切换机构） =====
  const branchTruck = await prisma.vehicle.upsert({
    where: { organizationId_plateNo: { organizationId: branch.id, plateNo: "浙E9A001" } },
    update: { vehicleType: "厢式货车", capacityKg: 4500, isActive: true },
    create: {
      organizationId: branch.id,
      plateNo: "浙E9A001",
      vehicleType: "厢式货车",
      capacityKg: 4500,
    },
  });
  const branchOrders = [
    {
      orderNo: "YC-20261218-1001",
      priority: "urgent",
      status: "created",
      customerName: "竹乡竹制品厂",
      customerPhone: "13300001001",
      cargoName: "竹制家具 12 件",
      cargoWeightKg: 600,
      originAddress: "安吉县天荒坪镇竹制品厂",
      destAddress: "安吉县递铺街道家具城",
      amountCents: 45000,
      remark: "分公司示例单：待派单",
      driverId: null,
      vehicleId: null,
      timeline: [
        {
          type: "created",
          toStatus: "created",
          actorId: owner.id,
          at: new Date(now - 40 * MIN),
        },
      ],
    },
    {
      orderNo: "YC-20261218-1002",
      status: "assigned",
      customerName: "山川乡茶叶合作社",
      customerPhone: "13300001002",
      cargoName: "冬茶礼盒 20 箱",
      cargoWeightKg: 180,
      originAddress: "安吉县山川乡茶叶合作社",
      destAddress: "安吉县昌硕街道茶城",
      amountCents: 24000,
      remark: "分公司示例单：已派给王师傅",
      driverId: branchDriver.id,
      vehicleId: branchTruck.id,
      timeline: [
        {
          type: "created",
          toStatus: "created",
          actorId: owner.id,
          at: new Date(now - 3 * HOUR),
        },
        {
          type: "assigned",
          fromStatus: "created",
          toStatus: "assigned",
          actorId: owner.id,
          note: "王师傅 · 浙E9A001",
          at: new Date(now - 2 * HOUR),
        },
      ],
    },
  ];
  for (const { timeline, ...orderData } of branchOrders) {
    const assignedStep = timeline.find((s) => s.type === "assigned");
    const data = {
      ...orderData,
      createdAt: timeline[0].at,
      assignedAt: assignedStep ? assignedStep.at : null,
      createdById: owner.id,
    };
    const order = await prisma.order.upsert({
      where: {
        organizationId_orderNo: { organizationId: branch.id, orderNo: orderData.orderNo },
      },
      update: data,
      create: { ...data, orderNo: orderData.orderNo, organizationId: branch.id },
    });
    await prisma.orderActivity.deleteMany({
      where: { organizationId: branch.id, orderId: order.id },
    });
    for (const step of timeline) {
      await prisma.orderActivity.create({
        data: {
          organizationId: branch.id,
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

  // 仓储演示数据（阶段 5）：一个仓库 + 两种货物 + 几条流水；每次 seed 恢复成演示状态
  const demoWarehouse = await prisma.warehouse.upsert({
    where: { organizationId_name: { organizationId: org.id, name: "安吉中心仓" } },
    update: { address: "安吉县经济开发区物流园 3 号库", isActive: true },
    create: {
      organizationId: org.id,
      name: "安吉中心仓",
      address: "安吉县经济开发区物流园 3 号库",
    },
  });
  const demoItems = [
    { sku: "YL-001", name: "瓶装饮料", unit: "箱", quantity: 60 },
    { sku: "WJ-002", name: "五金配件", unit: "箱", quantity: 20 },
  ];
  for (const it of demoItems) {
    await prisma.inventoryItem.upsert({
      where: {
        organizationId_warehouseId_sku: {
          organizationId: org.id,
          warehouseId: demoWarehouse.id,
          sku: it.sku,
        },
      },
      update: { name: it.name, unit: it.unit, quantity: it.quantity },
      create: {
        organizationId: org.id,
        warehouseId: demoWarehouse.id,
        sku: it.sku,
        name: it.name,
        unit: it.unit,
        quantity: it.quantity,
      },
    });
  }
  // 流水：只有一条「采购入库」示例，避免每次 seed 重复堆流水；已有同原因的就跳过
  const demoItem = await prisma.inventoryItem.findFirst({
    where: { organizationId: org.id, warehouseId: demoWarehouse.id, sku: "YL-001" },
  });
  if (demoItem) {
    const hasIn = await prisma.stockMovement.findFirst({
      where: { organizationId: org.id, itemId: demoItem.id, reason: "采购到货" },
    });
    if (!hasIn) {
      await prisma.stockMovement.create({
        data: {
          organizationId: org.id,
          itemId: demoItem.id,
          warehouseId: demoWarehouse.id,
          type: "in",
          quantity: 60,
          reason: "采购到货",
          actorId: owner.id,
        },
      });
    }
  }

  // 计费规则（阶段 6）：按重量 / 按距离 / 固定价各一条，建单不填运费时用来估价
  const demoRules = [
    { name: "按重量·小件", type: "weight", baseFeeCents: 3000, unitRateCents: 50, freeKg: 50 },
    { name: "按距离·同城", type: "distance", baseFeeCents: 2000, unitRateCents: 300, freeKg: null },
    { name: "固定价·急送", type: "flat", baseFeeCents: 12000, unitRateCents: 0, freeKg: null },
  ];
  for (const r of demoRules) {
    await prisma.pricingRule.upsert({
      where: { organizationId_name: { organizationId: org.id, name: r.name } },
      update: { type: r.type, baseFeeCents: r.baseFeeCents, unitRateCents: r.unitRateCents, freeKg: r.freeKg, isActive: true },
      create: { organizationId: org.id, ...r },
    });
  }

  console.log("示例账号已就绪（密码都是 demo1234）：");
  for (const p of people) console.log(" -", p.email, "→", p.role);
  console.log(" - wang@demo.com → 安吉分公司司机（王师傅）");
  console.log(
    "示例集团已就绪：示例物流集团（2 家机构）· 安吉在总公司是老板、在安吉分公司是调度，可在左下角切换机构",
  );
  console.log("分公司示例数据：1 辆车（浙E9A001）+ 2 单（待派单 1、已派单 1）");
  console.log("示例车辆已就绪：" + vehicleSpecs.length + " 辆");
  console.log(
    "示例订单已就绪（含门户演示单）：" +
      demoOrders.length +
      " 单（待处理 2 单，已派单/运输中/已送达/已取消各 1 单）",
  );
  console.log("示例仓库已就绪：1 个仓库 · " + demoItems.length + " 种货物");
  // 阶段 7：给已有订单自动建客户档案并挂上，同时加一个带联系人和门户令牌的示例客户
  for (const name of demoOrders.map((o) => o.customerName)) {
    const customer = await prisma.customer.upsert({
      where: { organizationId_name: { organizationId: org.id, name } },
      update: {},
      create: { organizationId: org.id, name },
    });
    await prisma.order.updateMany({
      where: { organizationId: org.id, customerName: name, customerId: null },
      data: { customerId: customer.id },
    });
  }
  const portalCustomer = await prisma.customer.upsert({
    where: { organizationId_name: { organizationId: org.id, name: "安吉商贸集团" } },
    update: { phone: "13500001111", address: "安吉县递铺街道 88 号", portalToken: "demo-portal-token-0001" },
    create: { organizationId: org.id, name: "安吉商贸集团", phone: "13500001111", address: "安吉县递铺街道 88 号", portalToken: "demo-portal-token-0001" },
  });
  // 给「安吉商贸集团」造一单已送达的演示订单，客户门户打开就有东西看
  const portalOrderNo = "YC-20261217-0007";
  const portalOrder = await prisma.order.findFirst({ where: { organizationId: org.id, orderNo: portalOrderNo } });
  if (!portalOrder) {
    const deliveredAt = new Date("2026-12-16T08:30:00+08:00");
    const po = await prisma.order.create({
      data: {
        organizationId: org.id,
        orderNo: portalOrderNo,
        status: "delivered",
        customerId: portalCustomer.id,
        customerName: portalCustomer.name,
        customerPhone: portalCustomer.phone,
        cargoName: "箱装饮料 30 箱",
        cargoWeightKg: 300,
        originAddress: "安吉中心仓",
        destAddress: "安吉县递铺街道 88 号",
        amountCents: 18000,
        driverId: driverLi.id,
        vehicleId: truck.id,
        assignedAt: deliveredAt,
        deliveredAt,
      },
    });
    await prisma.orderActivity.createMany({
      data: [
        { organizationId: org.id, orderId: po.id, type: "created", toStatus: "created", createdAt: new Date("2026-12-16T09:00:00+08:00") },
        { organizationId: org.id, orderId: po.id, type: "status_changed", fromStatus: "created", toStatus: "assigned", createdAt: new Date("2026-12-16T09:10:00+08:00") },
        { organizationId: org.id, orderId: po.id, type: "status_changed", fromStatus: "assigned", toStatus: "in_transit", createdAt: new Date("2026-12-16T09:20:00+08:00") },
        { organizationId: org.id, orderId: po.id, type: "status_changed", fromStatus: "in_transit", toStatus: "delivered", createdAt: deliveredAt, note: "客户已签收" },
      ],
    });
  }
  const primaryContact = await prisma.contact.findFirst({
    where: { organizationId: org.id, customerId: portalCustomer.id, name: "王经理" },
  });
  if (!primaryContact) {
    await prisma.contact.create({
      data: { organizationId: org.id, customerId: portalCustomer.id, name: "王经理", phone: "13900002222", title: "仓库主管", isPrimary: true },
    });
  }
  console.log("示例计费规则已就绪：" + demoRules.length + " 条");
  // 对标 IDTMS：公告（公告页 + 站内消息）
  const noticeTitle = "欢迎使用运策：公告功能已上线";
  const existingNotice = await prisma.announcement.findFirst({
    where: { organizationId: org.id, title: noticeTitle },
  });
  if (!existingNotice) {
    await prisma.announcement.create({
      data: {
        organizationId: org.id,
        title: noticeTitle,
        body:
          "以后公司的重要通知（送货时效调整、节假日安排、新规则）都会发在这里。\n" +
          "发布公告后，全公司每个人都会在「消息」里收到一条提醒，点开就能看。",
        pinned: true,
        authorId: owner.id,
      },
    });
  }
  console.log("示例公告已就绪：1 条（置顶）");

  // 对标 IDTMS：客户线路价（给「安吉商贸集团」两条示例线路）
  const routeCustomer = portalCustomer;
  const demoRoutes = [
    { originKeyword: "安吉", destKeyword: "杭州", priceCents: 22000, note: "县城到杭州城区，含卸货" },
    { originKeyword: "安吉", destKeyword: "上海", priceCents: 38000, note: "县城到上海，走高速" },
  ];
  for (const r of demoRoutes) {
    await prisma.customerRoute.upsert({
      where: {
        organizationId_customerId_originKeyword_destKeyword: {
          organizationId: org.id,
          customerId: routeCustomer.id,
          originKeyword: r.originKeyword,
          destKeyword: r.destKeyword,
        },
      },
      update: { priceCents: r.priceCents, note: r.note },
      create: { organizationId: org.id, customerId: routeCustomer.id, ...r },
    });
  }
  console.log("示例客户线路价已就绪：" + demoRoutes.length + " 条（安吉商贸集团）");

  console.log("示例客户已就绪：" + demoOrders.length + " 家 + 安吉商贸集团（已开通下单门户）");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
