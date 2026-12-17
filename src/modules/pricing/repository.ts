import { db } from "@/lib/db";

// Repository：计价规则的数据库读写，全部带 organizationId。

export async function listRules(orgId: string) {
  return db.pricingRule.findMany({
    where: { organizationId: orgId },
    orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
  });
}

export async function findRuleByName(params: { orgId: string; name: string }) {
  return db.pricingRule.findFirst({
    where: { organizationId: params.orgId, name: params.name },
  });
}

export async function insertRule(data: {
  orgId: string;
  name: string;
  type: string;
  baseFeeCents: number;
  unitRateCents: number;
  freeKg?: number | null;
  note?: string | null;
}) {
  return db.pricingRule.create({
    data: {
      organizationId: data.orgId,
      name: data.name,
      type: data.type,
      baseFeeCents: data.baseFeeCents,
      unitRateCents: data.unitRateCents,
      freeKg: data.freeKg ?? null,
      note: data.note ?? null,
    },
  });
}

export async function setRuleActive(params: { orgId: string; id: string; isActive: boolean }) {
  return db.pricingRule.updateMany({
    where: { id: params.id, organizationId: params.orgId },
    data: { isActive: params.isActive },
  });
}

// 对账单：按客户汇总某个时间段内（按订单创建时间）的运费与收款情况。
// groupBy 先按客户聚合金额单数，再把「已收款」单独算出来合并。
export async function summarizeByCustomer(params: { orgId: string; from?: Date; to?: Date }) {
  const where = {
    organizationId: params.orgId,
    ...(params.from || params.to
      ? {
          createdAt: {
            ...(params.from ? { gte: params.from } : {}),
            ...(params.to ? { lt: params.to } : {}),
          },
        }
      : {}),
    status: { not: "cancelled" }, // 取消的订单不计入对账
  };

  const [byCustomer, paid] = await Promise.all([
    db.order.groupBy({
      by: ["customerName"],
      where,
      _count: { _all: true },
      _sum: { amountCents: true },
      orderBy: { customerName: "asc" },
    }),
    db.order.groupBy({
      by: ["customerName"],
      where: { ...where, paymentStatus: "paid" },
      _sum: { amountCents: true },
    }),
  ]);

  const paidMap = new Map(paid.map((p) => [p.customerName, p._sum.amountCents ?? 0]));
  return byCustomer.map((c) => ({
    customerName: c.customerName,
    orderCount: c._count._all,
    totalCents: c._sum.amountCents ?? 0,
    paidCents: paidMap.get(c.customerName) ?? 0,
  }));
}

// ===== 司机钱包流水（阶段 6）=====
// 谁的钱包：老板 / 调度看全员；司机只看自己（driverId 由 Service 按身份传）
export async function listDriverPayouts(params: { orgId: string; driverId?: string }) {
  return db.driverPayout.findMany({
    where: {
      organizationId: params.orgId,
      ...(params.driverId ? { driverId: params.driverId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      driver: { select: { id: true, name: true } },
      order: { select: { orderNo: true, customerName: true, cargoName: true } },
    },
  });
}

// 按司机汇总：拉了多少钱 / 公司抽了多少
export async function summarizePayoutsByDriver(params: { orgId: string; driverId?: string }) {
  const rows = await db.driverPayout.groupBy({
    by: ["driverId"],
    where: {
      organizationId: params.orgId,
      ...(params.driverId ? { driverId: params.driverId } : {}),
    },
    _count: { _all: true },
    _sum: { driverCents: true, platformFeeCents: true, freightCents: true },
  });
  return rows;
}
