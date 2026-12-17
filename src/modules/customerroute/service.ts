import { Prisma } from "@prisma/client";
import type { Ctx } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import * as repo from "./repository";
import * as customerService from "@/modules/customer/service";
import type { CreateCustomerRouteInput } from "./schema";

// 客户线路价（对标 IDTMS 的线路价格）：老板 / 调度能管
export function canManageRoutes(role: string): boolean {
  return role === "owner" || role === "dispatcher";
}

export function listRoutes(ctx: Ctx) {
  return repo.listRoutes(ctx.orgId);
}

export async function createRoute(ctx: Ctx, input: CreateCustomerRouteInput) {
  if (!canManageRoutes(ctx.role)) {
    throw new AppError("FORBIDDEN", "当前身份不能管理线路价", 403);
  }
  // 客户必须是本公司的（用客户模块的查询，避免跨公司挂靠）
  const customer = await customerService.findCustomerById(ctx, input.customerId);
  if (!customer) {
    throw new AppError("CUSTOMER_NOT_FOUND", "客户不存在，或者不属于你的公司", 404);
  }

  try {
    return await repo.insertRoute({
      orgId: ctx.orgId,
      customerId: customer.id,
      originKeyword: input.originKeyword,
      destKeyword: input.destKeyword,
      priceCents: Math.round((input.priceYuan ?? 0) * 100),
      note: input.note,
    });
  } catch (error) {
    const conflict =
      error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
    if (conflict) {
      throw new AppError(
        "ROUTE_EXISTS",
        `「${input.originKeyword} → ${input.destKeyword}」的线路价已经有了，换个关键词或用其他写法`,
        409,
      );
    }
    throw error;
  }
}

export async function deleteRoute(ctx: Ctx, id: string) {
  if (!canManageRoutes(ctx.role)) {
    throw new AppError("FORBIDDEN", "当前身份不能管理线路价", 403);
  }
  const result = await repo.deleteRoute(ctx.orgId, id);
  if (result.count === 0) throw new AppError("ROUTE_NOT_FOUND", "线路价不存在", 404);
  return result;
}

// 建单时按「客户 + 起点/终点地址包含关键词」找命中的线路价：
// 多条命中时取关键词最长（最具体）的那条，一样长取最早建的。
export async function findMatchingRoute(params: {
  orgId: string;
  customerId: string;
  originAddress: string;
  destAddress: string;
}): Promise<{ id: string; originKeyword: string; destKeyword: string; priceCents: number } | null> {
  const routes = await repo.findMatchingRoutes({
    orgId: params.orgId,
    customerId: params.customerId,
    originAddress: params.originAddress,
    destAddress: params.destAddress,
  });
  const hit = routes
    .filter(
      (r) =>
        params.originAddress.includes(r.originKeyword) &&
        params.destAddress.includes(r.destKeyword),
    )
    .sort(
      (a, b) =>
        b.originKeyword.length + b.destKeyword.length -
        (a.originKeyword.length + a.destKeyword.length),
    )[0];
  return hit
    ? {
        id: hit.id,
        originKeyword: hit.originKeyword,
        destKeyword: hit.destKeyword,
        priceCents: hit.priceCents,
      }
    : null;
}
