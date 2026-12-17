import type { Ctx } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import { priceWithRule, quoteAll, type PricingInput, type PricingRule } from "./engine";
import * as repo from "./repository";
import type { CreatePricingRuleInput, QuoteOrderInput } from "./schema";

// Service：计价规则的业务规则。
// 谁能管规则：老板 / 调度（和仓储同一道门）。

export function canManagePricing(role: string): boolean {
  return role === "owner" || role === "dispatcher";
}

function assertCanManage(ctx: Ctx) {
  if (!canManagePricing(ctx.role)) {
    throw new AppError("FORBIDDEN", "当前身份不能管理计价规则", 403);
  }
}

export async function listPricingRules(ctx: Ctx): Promise<PricingRule[]> {
  const rows = await repo.listRules(ctx.orgId);
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    type: r.type,
    baseFeeCents: r.baseFeeCents,
    unitRateCents: r.unitRateCents,
    freeKg: r.freeKg,
    note: r.note,
    isActive: r.isActive,
  }));
}

// 把表单里的「元」转成「分」再入库
export async function createPricingRule(ctx: Ctx, input: CreatePricingRuleInput) {
  assertCanManage(ctx);
  const existing = await repo.findRuleByName({ orgId: ctx.orgId, name: input.name });
  if (existing) throw new AppError("RULE_EXISTS", "已经有同名规则了", 409);

  const baseFeeCents = Math.round((input.baseFeeYuan ?? 0) * 100);
  const unitRateCents = Math.round((input.unitRateYuan ?? 0) * 100);

  return repo.insertRule({
    orgId: ctx.orgId,
    name: input.name,
    type: input.type,
    baseFeeCents,
    unitRateCents,
    freeKg: input.freeKg ?? null,
    note: input.note ?? null,
  });
}

export async function togglePricingRule(ctx: Ctx, input: { id: string; isActive: boolean }) {
  assertCanManage(ctx);
  const result = await repo.setRuleActive({
    orgId: ctx.orgId,
    id: input.id,
    isActive: input.isActive,
  });
  if (result.count === 0) throw new AppError("RULE_NOT_FOUND", "规则不存在", 404);
  return result;
}

// 给一个订单估价：按所有启用的规则算一遍
export async function quoteOrder(ctx: Ctx, input: QuoteOrderInput) {
  const rules = await listPricingRules(ctx);
  const quoteInput: PricingInput = {
    cargoWeightKg: input.cargoWeightKg ?? null,
    distanceKm: input.distanceKm ?? null,
  };
  const { quotes, recommendedCents } = quoteAll(rules, quoteInput);
  return { quotes, recommendedCents };
}

// 单条规则算价的快捷入口（别的模块要用时）
export function priceOne(rule: PricingRule, input: PricingInput) {
  return priceWithRule(rule, input);
}

// 对账单：按客户汇总某时间段，返回每个客户的单数 / 总额 / 已收 / 未收
export async function getStatement(
  ctx: Ctx,
  range: { fromYmd?: string; toYmd?: string },
) {
  if (!canManagePricing(ctx.role)) {
    throw new AppError("FORBIDDEN", "当前身份不能看对账单", 403);
  }
  // 日期字符串转成北京时间当天 0 点；结束日期取「次日 0 点」，用 < 比较正好含当天整天
  const from = range.fromYmd ? parseYmd(range.fromYmd) : undefined;
  const to = range.toYmd ? nextDayStartYmd(range.toYmd) : undefined;

  const rows = await repo.summarizeByCustomer({ orgId: ctx.orgId, from, to });
  const total = rows.reduce(
    (acc, r) => ({
      orderCount: acc.orderCount + r.orderCount,
      totalCents: acc.totalCents + r.totalCents,
      paidCents: acc.paidCents + r.paidCents,
    }),
    { orderCount: 0, totalCents: 0, paidCents: 0 },
  );
  return {
    rows: rows.map((r) => ({ ...r, unpaidCents: r.totalCents - r.paidCents })),
    total: { ...total, unpaidCents: total.totalCents - total.paidCents },
  };
}

function parseYmd(ymd: string): Date | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return undefined;
  // 北京时间某天 0 点 = UTC 前一天 16:00
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), -8));
  return Number.isNaN(d.getTime()) ? undefined : d;
}

// 结束日期当天的次日 0 点（北京时间）：summarizeByCustomer 用 createdAt < to
function nextDayStartYmd(ymd: string): Date | undefined {
  const d = parseYmd(ymd);
  if (!d) return undefined;
  return new Date(d.getTime() + 24 * 3600 * 1000);
}

// 司机钱包：司机看自己，老板/调度看全部
export async function getDriverPayouts(ctx: Ctx) {
  const driverId = ctx.role === "driver" ? ctx.userId : undefined;
  if (ctx.role === "driver") {
    // 司机能看自己的账单
  } else if (!canManagePricing(ctx.role)) {
    throw new AppError("FORBIDDEN", "当前身份不能查看司机账单", 403);
  }
  const [payouts, summary] = await Promise.all([
    repo.listDriverPayouts({ orgId: ctx.orgId, driverId }),
    repo.summarizePayoutsByDriver({ orgId: ctx.orgId, driverId }),
  ]);
  const total = summary.reduce(
    (acc, s) => ({
      count: acc.count + s._count._all,
      freightCents: acc.freightCents + (s._sum.freightCents ?? 0),
      platformFeeCents: acc.platformFeeCents + (s._sum.platformFeeCents ?? 0),
      driverCents: acc.driverCents + (s._sum.driverCents ?? 0),
    }),
    { count: 0, freightCents: 0, platformFeeCents: 0, driverCents: 0 },
  );
  return { payouts, summary, total, scopedToMe: ctx.role === "driver" };
}
