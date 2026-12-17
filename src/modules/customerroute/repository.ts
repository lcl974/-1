import { db } from "@/lib/db";

// Repository：只跟数据库打交道，永远带 orgId。

export function listRoutes(orgId: string) {
  return db.customerRoute.findMany({
    where: { organizationId: orgId },
    orderBy: [{ createdAt: "desc" }],
    include: { customer: { select: { id: true, name: true } } },
  });
}

export function findRouteById(orgId: string, id: string) {
  return db.customerRoute.findFirst({ where: { id, organizationId: orgId } });
}

// 建单时按客户 + 起点/终点地址找命中的线路价：
// 用 startsWith / contains 都行——这里要求「地址包含关键词」，所以用 contains
export function findMatchingRoutes(params: {
  orgId: string;
  customerId: string;
  originAddress: string;
  destAddress: string;
}) {
  return db.customerRoute.findMany({
    where: { organizationId: params.orgId, customerId: params.customerId },
    orderBy: { createdAt: "asc" },
  });
}

export function insertRoute(data: {
  orgId: string;
  customerId: string;
  originKeyword: string;
  destKeyword: string;
  priceCents: number;
  note?: string;
}) {
  return db.customerRoute.create({
    data: {
      organizationId: data.orgId,
      customerId: data.customerId,
      originKeyword: data.originKeyword,
      destKeyword: data.destKeyword,
      priceCents: data.priceCents,
      note: data.note,
    },
  });
}

export function deleteRoute(orgId: string, id: string) {
  return db.customerRoute.deleteMany({ where: { id, organizationId: orgId } });
}
