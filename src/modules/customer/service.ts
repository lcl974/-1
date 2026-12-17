import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { Ctx } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import * as repo from "./repository";
import type { CreateContactInput, CreateCustomerInput } from "./schema";

// 客户主数据：老板 / 调度能管
export function canManageCustomers(role: string): boolean {
  return role === "owner" || role === "dispatcher";
}

function assertCanManage(ctx: Ctx) {
  if (!canManageCustomers(ctx.role)) {
    throw new AppError("FORBIDDEN", "当前身份只能查看客户，不能新增或修改", 403);
  }
}

export function listCustomers(ctx: Ctx) {
  return repo.listCustomers(ctx.orgId);
}

export function listCustomersForSelect(ctx: Ctx) {
  return repo.listCustomersForSelect(ctx.orgId);
}

// 别的模块（如线路价）要用客户档案时走这里，保证带了 orgId 过滤
export function findCustomerById(ctx: Ctx, id: string) {
  return repo.findCustomerById(ctx.orgId, id);
}

export async function createCustomer(ctx: Ctx, input: CreateCustomerInput) {
  assertCanManage(ctx);
  const exists = await repo.findCustomerByName(ctx.orgId, input.name);
  if (exists) {
    throw new AppError("CUSTOMER_EXISTS", `已经有叫「${input.name}」的客户了`, 409);
  }
  return repo.insertCustomer({
    orgId: ctx.orgId,
    name: input.name,
    phone: input.phone,
    address: input.address,
    note: input.note,
  });
}

export async function addContact(ctx: Ctx, input: CreateContactInput) {
  assertCanManage(ctx);
  const customer = await repo.findCustomerById(ctx.orgId, input.customerId);
  if (!customer) {
    throw new AppError("CUSTOMER_NOT_FOUND", "客户不存在，或者不属于你的公司", 404);
  }
  return repo.insertContact({
    orgId: ctx.orgId,
    customerId: customer.id,
    name: input.name,
    phone: input.phone,
    title: input.title,
    isPrimary: input.isPrimary,
  });
}

// 开通 / 关闭客户下单门户：生成一串随机令牌放进分享链接，客户打开链接看到自己的订单
export async function setPortalAccess(ctx: Ctx, input: { customerId: string; enabled: boolean }) {
  assertCanManage(ctx);
  const customer = await repo.findCustomerById(ctx.orgId, input.customerId);
  if (!customer) {
    throw new AppError("CUSTOMER_NOT_FOUND", "客户不存在，或者不属于你的公司", 404);
  }
  const token = input.enabled ? randomBytes(18).toString("base64url") : null;
  const result = await repo.setPortalToken(ctx.orgId, customer.id, token);
  if (result.count === 0) throw new AppError("CUSTOMER_NOT_FOUND", "客户不存在", 404);
  return { portalToken: token };
}

// 客户下单门户：凭令牌找客户（不需要登录）
export async function getPortalByToken(token: string) {
  if (!token || token.length > 100) return null;
  const customer = await repo.findCustomerByPortalToken(token);
  if (!customer) return null;
  const orders = await repo.findPortalOrders(customer.id, customer.organizationId);
  return { customer, orders };
}

// 建单时解析客户：优先 customerId（必须是本公司的），否则按 customerName 自动找 / 建客户档案
export async function resolveCustomerForOrder(
  ctx: Ctx,
  input: { customerId?: string; customerName: string; customerPhone?: string },
): Promise<{ customerId?: string; customerName: string; customerPhone?: string }> {
  if (input.customerId) {
    const byId = await repo.findCustomerById(ctx.orgId, input.customerId);
    if (!byId) {
      throw new AppError("CUSTOMER_NOT_FOUND", "所选客户不存在，或者不属于你的公司", 404);
    }
    return {
      customerId: byId.id,
      customerName: byId.name,
      customerPhone: input.customerPhone ?? byId.phone ?? undefined,
    };
  }

  // 手填客户名：有同名档案就挂上去，没有就新建（只有老板 / 调度能走这里）
  if (!canManageCustomers(ctx.role)) return input;

  let customer = await repo.findCustomerByName(ctx.orgId, input.customerName);
  if (!customer) {
    try {
      customer = await repo.insertCustomer({
        orgId: ctx.orgId,
        name: input.customerName,
        phone: input.customerPhone,
      });
    } catch (error) {
      const conflict = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
      customer = conflict ? await repo.findCustomerByName(ctx.orgId, input.customerName) : null;
      if (!customer) throw error;
    }
  }
  return {
    customerId: customer.id,
    customerName: customer.name,
    customerPhone: input.customerPhone ?? customer.phone ?? undefined,
  };
}
