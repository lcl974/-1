import { db } from "@/lib/db";

// 开放能力的 Repository：只碰数据库

export function listApiKeys(orgId: string) {
  return db.apiKey.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      prefix: true,
      scopes: true,
      isActive: true,
      lastUsedAt: true,
      createdAt: true,
    },
  });
}

export function insertApiKey(data: {
  orgId: string;
  name: string;
  keyHash: string;
  prefix: string;
  scopes: string;
}) {
  return db.apiKey.create({
    data: {
      organizationId: data.orgId,
      name: data.name,
      keyHash: data.keyHash,
      prefix: data.prefix,
      scopes: data.scopes,
    },
  });
}

export function setApiKeyActive(orgId: string, id: string, isActive: boolean) {
  return db.apiKey.updateMany({ where: { id, organizationId: orgId }, data: { isActive } });
}

export function findApiKeyByHash(keyHash: string) {
  return db.apiKey.findUnique({
    where: { keyHash },
    include: { organization: { select: { id: true, name: true } } },
  });
}

export function listOrdersForApi(params: {
  orgId: string;
  status?: string;
  limit: number;
}) {
  return db.order.findMany({
    where: {
      organizationId: params.orgId,
      ...(params.status ? { status: params.status } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: params.limit,
    select: {
      id: true,
      orderNo: true,
      status: true,
      paymentStatus: true,
      customerName: true,
      customerPhone: true,
      cargoName: true,
      cargoWeightKg: true,
      originAddress: true,
      destAddress: true,
      amountCents: true,
      remark: true,
      createdAt: true,
      assignedAt: true,
      deliveredAt: true,
      driver: { select: { id: true, name: true } },
      vehicle: { select: { id: true, plateNo: true } },
    },
  });
}

export function touchApiKey(id: string, at: Date) {
  return db.apiKey.update({ where: { id }, data: { lastUsedAt: at } });
}

// 公司里的老板（API Key 调接口时以他的身份记操作人）；没有老板就退而取任意一个非司机账号
export async function findOrgOwnerId(orgId: string) {
  const owner = await db.user.findFirst({
    where: { memberships: { some: { organizationId: orgId, role: "owner" } } },
    select: { id: true },
  });
  if (owner) return owner;
  return db.user.findFirst({
    where: {
      memberships: { some: { organizationId: orgId, role: { not: "driver" } } },
    },
    select: { id: true },
  });
}

export function listWebhooks(orgId: string) {
  return db.webhook.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: "desc" },
    include: {
      deliveries: { orderBy: { createdAt: "desc" }, take: 5 },
    },
  });
}

export function insertWebhook(data: {
  orgId: string;
  url: string;
  secret: string;
  events: string;
}) {
  return db.webhook.create({
    data: {
      organizationId: data.orgId,
      url: data.url,
      secret: data.secret,
      events: data.events,
    },
  });
}

export function setWebhookActive(orgId: string, id: string, isActive: boolean) {
  return db.webhook.updateMany({ where: { id, organizationId: orgId }, data: { isActive } });
}

export function listActiveWebhooksByOrg(orgId: string) {
  return db.webhook.findMany({ where: { organizationId: orgId, isActive: true } });
}

export function insertDelivery(data: {
  webhookId: string;
  event: string;
  payload: string;
  statusCode: number | null;
  error: string | null;
  ok: boolean;
}) {
  return db.webhookDelivery.create({ data });
}
