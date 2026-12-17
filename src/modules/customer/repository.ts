import { db } from "@/lib/db";

// Repository 层：只跟数据库打交道，每个函数都要带 orgId。

export function listCustomers(orgId: string) {
  return db.customer.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: "desc" },
    include: {
      contacts: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
      _count: { select: { orders: true } },
    },
  });
}

export function listCustomersForSelect(orgId: string) {
  return db.customer.findMany({
    where: { organizationId: orgId },
    orderBy: { name: "asc" },
    select: { id: true, name: true, phone: true },
  });
}

export function findCustomerById(orgId: string, id: string) {
  return db.customer.findFirst({ where: { id, organizationId: orgId } });
}

export function findCustomerByName(orgId: string, name: string) {
  return db.customer.findFirst({ where: { organizationId: orgId, name } });
}

export function findCustomerByPortalToken(token: string) {
  return db.customer.findUnique({ where: { portalToken: token } });
}

export function insertCustomer(data: {
  orgId: string;
  name: string;
  phone?: string;
  address?: string;
  note?: string;
}) {
  return db.customer.create({
    data: {
      organizationId: data.orgId,
      name: data.name,
      phone: data.phone,
      address: data.address,
      note: data.note,
    },
  });
}

export function insertContact(data: {
  orgId: string;
  customerId: string;
  name: string;
  phone: string;
  title?: string;
  isPrimary: boolean;
}) {
  return db.$transaction(async (tx) => {
    // 设为主联系人时，先把同一客户下的其他主联系人取消
    if (data.isPrimary) {
      await tx.contact.updateMany({
        where: { organizationId: data.orgId, customerId: data.customerId },
        data: { isPrimary: false },
      });
    }
    return tx.contact.create({
      data: {
        organizationId: data.orgId,
        customerId: data.customerId,
        name: data.name,
        phone: data.phone,
        title: data.title,
        isPrimary: data.isPrimary,
      },
    });
  });
}

export function setPortalToken(orgId: string, customerId: string, portalToken: string | null) {
  return db.customer.updateMany({
    where: { id: customerId, organizationId: orgId },
    data: { portalToken },
  });
}

// 客户门户：按令牌查客户 + 它自己的订单（按创建时间倒序）
export function findPortalOrders(customerId: string, orgId: string) {
  return db.order.findMany({
    where: { organizationId: orgId, customerId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      orderNo: true,
      status: true,
      cargoName: true,
      originAddress: true,
      destAddress: true,
      amountCents: true,
      createdAt: true,
      deliveredAt: true,
    },
  });
}
